using AmagosoDL.Api.Common;
using AmagosoDL.Api.Data;
using AmagosoDL.Api.Domain;
using AmagosoDL.Api.DTOs;
using AmagosoDL.Api.Integrations;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace AmagosoDL.Api.Services;

/// <summary>
/// Library invitations (members and primary administrators). Membership is a separate, consented
/// relationship: an invitation becomes a membership only when the invited Amagoso account accepts it.
/// Nobody's account is created, changed or deleted by inviting or removing them.
/// </summary>
public interface IInvitationService
{
    Task<InvitationDto> InviteAsync(Guid libraryId, string email, string role, Guid invitedBy, CancellationToken ct = default);
    Task<InvitationDto> ResendAsync(Guid libraryId, Guid invitationId, CancellationToken ct = default);
    Task<IReadOnlyList<MyInvitationDto>> ForUserAsync(Guid userId, CancellationToken ct = default);
    Task AcceptAsync(Guid userId, Guid invitationId, CancellationToken ct = default);
    Task DeclineAsync(Guid userId, Guid invitationId, CancellationToken ct = default);
    /// <summary>Active members plus pending invitations count against the plan's member limit.</summary>
    Task EnsureSeatAvailableAsync(Guid libraryId, CancellationToken ct = default);
}

public class InvitationService(AppDbContext db, ISupabaseAuthAdmin authAdmin, IOptions<SupabaseOptions> supabase, IAuditService audit,
    INotificationService notifications, TimeProvider clock, ILogger<InvitationService> logger) : IInvitationService
{
    public const string MemberRoleName = "library_user";
    public const string AdminRoleName = "library_admin";
    private static readonly TimeSpan Validity = TimeSpan.FromDays(14);

    public async Task<InvitationDto> InviteAsync(Guid libraryId, string email, string role, Guid invitedBy, CancellationToken ct = default)
    {
        if (role is not (MemberRoleName or AdminRoleName)) throw new ValidationException("Invalid invitation role.");
        email = email.Trim().ToLowerInvariant();
        var library = await db.Libraries.AsNoTracking().FirstOrDefaultAsync(l => l.Id == libraryId, ct) ?? throw new NotFoundException("Library not found.");
        if (library.Status is LibraryStatus.Rejected or LibraryStatus.Suspended) throw new ValidationException($"This library is {library.Status.ToString().ToLowerInvariant()}.");

        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Email.ToLower() == email, ct);
        if (user is not null)
        {
            if (user.Role.IsEmployee()) throw new ValidationException("Amagoso employees cannot be library members.");
            if (user.Status != UserStatus.Active) throw new ValidationException("This Amagoso account is not active.");
            var existing = await db.LibraryMembers.AsNoTracking().FirstOrDefaultAsync(m => m.LibraryId == libraryId && m.UserId == user.Id, ct);
            if (existing is { Status: UserStatus.Active } && (role == MemberRoleName || existing.Role == MemberRole.LibraryAdmin))
                throw new ConflictException("This person is already an active member of the library.");
        }
        if (role == MemberRoleName) await EnsureSeatAvailableAsync(libraryId, ct);

        var now = clock.GetUtcNow().UtcDateTime;
        foreach (var old in await db.LibraryInvitations.Where(i => i.LibraryId == libraryId && i.Email == email && i.Status == "pending").ToListAsync(ct))
            old.Status = "revoked";
        var inv = new LibraryInvitation { LibraryId = libraryId, Email = email, Role = role, InvitedBy = invitedBy, Status = "pending",
            ExpiresAt = now.Add(Validity), LastSentAt = now, SendCount = 1 };
        db.LibraryInvitations.Add(inv);
        await db.SaveChangesAsync(ct);

        await DeliverAsync(inv, library.Name, user, ct);
        await audit.LogAsync(role == AdminRoleName ? "library.admin_invited" : "library.member_invited", "library_invitation", inv.Id.ToString(), email, libraryId, ct);
        return ToDto(inv, now);
    }

    public async Task<InvitationDto> ResendAsync(Guid libraryId, Guid invitationId, CancellationToken ct = default)
    {
        var inv = await db.LibraryInvitations.FirstOrDefaultAsync(i => i.Id == invitationId && i.LibraryId == libraryId, ct) ?? throw new NotFoundException("Invitation not found.");
        if (inv.Status != "pending") throw new ValidationException("Only pending invitations can be resent.");
        var now = clock.GetUtcNow().UtcDateTime;
        if (now - inv.LastSentAt < TimeSpan.FromMinutes(10)) throw new ValidationException("This invitation was sent a moment ago. Please wait before resending.");
        if (inv.SendCount >= 5) throw new ValidationException("This invitation has been resent the maximum number of times. Cancel it and invite again if needed.");
        inv.SendCount++;
        inv.LastSentAt = now;
        inv.ExpiresAt = now.Add(Validity);
        await db.SaveChangesAsync(ct);
        var library = await db.Libraries.AsNoTracking().FirstAsync(l => l.Id == libraryId, ct);
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Email.ToLower() == inv.Email, ct);
        await DeliverAsync(inv, library.Name, user, ct);
        await audit.LogAsync("library.invitation_resent", "library_invitation", inv.Id.ToString(), inv.Email, libraryId, ct);
        return ToDto(inv, now);
    }

    public async Task<IReadOnlyList<MyInvitationDto>> ForUserAsync(Guid userId, CancellationToken ct = default)
    {
        var email = await db.Users.AsNoTracking().Where(u => u.Id == userId).Select(u => u.Email.ToLower()).FirstOrDefaultAsync(ct);
        if (email is null) return [];
        var now = clock.GetUtcNow().UtcDateTime;
        return await db.LibraryInvitations.AsNoTracking()
            .Where(i => i.Email == email && i.Status == "pending" && i.ExpiresAt > now)
            .OrderByDescending(i => i.CreatedAt) // order on the column before projecting (PostgreSQL can't order by a DTO member)
            .Join(db.Libraries, i => i.LibraryId, l => l.Id, (i, l) => new MyInvitationDto(i.Id, l.Id, l.Name, i.Role, i.ExpiresAt, i.CreatedAt))
            .ToListAsync(ct);
    }

    public async Task AcceptAsync(Guid userId, Guid invitationId, CancellationToken ct = default)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct) ?? throw new NotFoundException("Account not found.");
        var inv = await FindOwnAsync(user, invitationId, ct);
        if (user.Role.IsEmployee()) throw new ValidationException("Amagoso employees cannot be library members.");
        var library = await db.Libraries.FirstAsync(l => l.Id == inv.LibraryId, ct);
        if (library.Status is LibraryStatus.Rejected or LibraryStatus.Suspended) throw new ValidationException("This library is not accepting members.");
        var isAdmin = inv.Role == AdminRoleName;

        var membership = await db.LibraryMembers.FirstOrDefaultAsync(m => m.LibraryId == inv.LibraryId && m.UserId == userId, ct);
        if (!isAdmin && membership is not { Status: UserStatus.Active }) await EnsureSeatAvailableAsync(inv.LibraryId, ct, excludeInvitation: inv.Id);
        if (membership is null)
        {
            membership = new LibraryMember { LibraryId = inv.LibraryId, UserId = userId };
            db.LibraryMembers.Add(membership);
        }
        membership.Status = UserStatus.Active;
        if (isAdmin)
        {
            membership.Role = MemberRole.LibraryAdmin;
            // The trusted onboarding invitation (issued by Amagoso) is what grants the role.
            if (user.Role is UserRole.IndividualUser or UserRole.LibraryUser) user.Role = UserRole.LibraryAdmin;
        }
        inv.Status = "accepted";
        inv.AcceptedAt = clock.GetUtcNow().UtcDateTime;
        await db.SaveChangesAsync(ct);
        await audit.LogAsync(isAdmin ? "library.admin_joined" : "library.member_joined", "library_member", membership.Id.ToString(), user.Email, inv.LibraryId, ct);
        await notifications.NotifyAsync(userId, $"Welcome to {library.Name}",
            isAdmin ? "You can now manage your library on Amagoso Books." : "Your library membership is active.",
            isAdmin ? "/dashboard/library-admin" : "/dashboard/reader", ct);
    }

    public async Task DeclineAsync(Guid userId, Guid invitationId, CancellationToken ct = default)
    {
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, ct) ?? throw new NotFoundException("Account not found.");
        var inv = await FindOwnAsync(user, invitationId, ct);
        inv.Status = "revoked";
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("library.invitation_declined", "library_invitation", inv.Id.ToString(), user.Email, inv.LibraryId, ct);
    }

    public Task EnsureSeatAvailableAsync(Guid libraryId, CancellationToken ct = default) => EnsureSeatAvailableAsync(libraryId, ct, null);

    private async Task EnsureSeatAvailableAsync(Guid libraryId, CancellationToken ct, Guid? excludeInvitation)
    {
        var today = clock.GetUtcNow().UtcDateTime.Date;
        var sub = await db.Subscriptions.AsNoTracking()
            .Where(s => s.LibraryId == libraryId && (s.Status == SubscriptionStatus.Active || s.Status == SubscriptionStatus.Trial) && (s.EndDate == null || s.EndDate >= today))
            .OrderByDescending(s => s.EndDate).Select(s => new { s.Plan.MaxUsers }).FirstOrDefaultAsync(ct)
            ?? throw new ValidationException("The library needs an active subscription before members can join.");
        if (sub.MaxUsers is not { } max) return;
        var now = clock.GetUtcNow().UtcDateTime;
        var used = await db.LibraryMembers.CountAsync(m => m.LibraryId == libraryId && m.Status == UserStatus.Active && m.Role == MemberRole.LibraryUser, ct)
                   + await db.LibraryInvitations.CountAsync(i => i.LibraryId == libraryId && i.Status == "pending" && i.Role == MemberRoleName
                                                                 && i.ExpiresAt > now && i.Id != excludeInvitation, ct);
        if (used >= max) throw new ValidationException($"The plan allows {max} members (including pending invitations). Suspend a member, cancel an invitation or upgrade the plan.");
    }

    private async Task<LibraryInvitation> FindOwnAsync(AppUser user, Guid invitationId, CancellationToken ct)
    {
        var inv = await db.LibraryInvitations.FirstOrDefaultAsync(i => i.Id == invitationId, ct);
        // Same response for "not yours" and "missing": never confirm other people's invitations exist.
        if (inv is null || !string.Equals(inv.Email, user.Email, StringComparison.OrdinalIgnoreCase)) throw new NotFoundException("Invitation not found.");
        if (inv.Status != "pending" || inv.ExpiresAt <= clock.GetUtcNow().UtcDateTime) throw new ValidationException("This invitation is no longer valid.");
        return inv;
    }

    private async Task DeliverAsync(LibraryInvitation inv, string libraryName, AppUser? user, CancellationToken ct)
    {
        var what = inv.Role == AdminRoleName ? $"administer {libraryName}" : $"join {libraryName}";
        if (user is not null)
        {
            await notifications.NotifyAsync(user.Id, $"Invitation to {what}", "Open your dashboard to accept or decline.", "/dashboard/invitations", ct);
            return;
        }
        // No account yet: Supabase sends the sign-up e-mail when the server holds the secret key.
        // Otherwise the invitation waits; it appears as soon as they register with this e-mail.
        if (!supabase.Value.AuthAdminConfigured) return;
        try { await authAdmin.InviteUserAsync(inv.Email, new Dictionary<string, string?>(), ct); }
        catch (ServiceUnavailableException ex) { logger.LogWarning(ex, "Invitation e-mail to {Email} could not be sent", inv.Email); }
    }

    public static InvitationDto ToDto(LibraryInvitation i, DateTime now) =>
        new(i.Id, i.Email, i.Role, i.Status == "pending" && i.ExpiresAt < now ? "expired" : i.Status, i.ExpiresAt, i.CreatedAt, i.SendCount, i.LastSentAt);
}
