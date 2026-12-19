using AmagosoDL.Api.Common;
using AmagosoDL.Api.Data;
using AmagosoDL.Api.Domain;
using AmagosoDL.Api.DTOs;
using AmagosoDL.Api.Integrations;
using Microsoft.EntityFrameworkCore;

namespace AmagosoDL.Api.Services;

/// <summary>
/// Operations for a library administrator. Every method takes the library id resolved
/// server-side from the caller's admin membership (IAppUserContext), never from the request.
/// </summary>
public interface ILibraryAdminService
{
    Task<LibraryOverviewDto> OverviewAsync(Guid libraryId, CancellationToken ct = default);
    Task<LibraryProfileDto> GetProfileAsync(Guid libraryId, CancellationToken ct = default);
    Task<LibraryProfileDto> UpdateProfileAsync(Guid libraryId, UpdateLibraryRequest request, CancellationToken ct = default);
    Task<PagedResult<MemberDto>> MembersAsync(Guid libraryId, string? search, string? status, int page, int pageSize, CancellationToken ct = default);
    Task<MemberDto> InviteAsync(Guid libraryId, Guid invitedBy, InviteMemberRequest request, CancellationToken ct = default);
    Task<IReadOnlyList<InvitationDto>> InvitationsAsync(Guid libraryId, CancellationToken ct = default);
    Task RevokeInvitationAsync(Guid libraryId, Guid invitationId, CancellationToken ct = default);
    Task SetMemberStatusAsync(Guid libraryId, Guid actorId, Guid membershipId, string status, CancellationToken ct = default);
    Task RemoveMemberAsync(Guid libraryId, Guid actorId, Guid membershipId, CancellationToken ct = default);
    Task<LibrarySubscriptionOverviewDto> SubscriptionAsync(Guid libraryId, CancellationToken ct = default);
    Task<PagedResult<ActivityDto>> ActivityAsync(Guid libraryId, int page, int pageSize, CancellationToken ct = default);
    Task<LibraryReportDto> ReportAsync(Guid libraryId, CancellationToken ct = default);
}

public class LibraryAdminService(AppDbContext db, ISupabaseAuthAdmin authAdmin, IAuditService audit, INotificationService notifications, TimeProvider clock)
    : ILibraryAdminService
{
    public async Task<LibraryOverviewDto> OverviewAsync(Guid libraryId, CancellationToken ct = default)
    {
        var profile = await GetProfileAsync(libraryId, ct);
        var sub = await CurrentSubscriptionAsync(libraryId, ct);
        var report = await ReportAsync(libraryId, ct);
        var pending = await db.LibraryInvitations.CountAsync(i => i.LibraryId == libraryId && i.Status == "pending", ct);
        return new LibraryOverviewDto(profile, sub, report, pending);
    }

    public async Task<LibraryProfileDto> GetProfileAsync(Guid libraryId, CancellationToken ct = default)
    {
        var l = await db.Libraries.AsNoTracking().FirstOrDefaultAsync(x => x.Id == libraryId, ct) ?? throw new NotFoundException("Library not found.");
        return ToProfile(l);
    }

    public async Task<LibraryProfileDto> UpdateProfileAsync(Guid libraryId, UpdateLibraryRequest r, CancellationToken ct = default)
    {
        var l = await db.Libraries.FirstOrDefaultAsync(x => x.Id == libraryId, ct) ?? throw new NotFoundException("Library not found.");
        // Library admins may edit contact details only; status is controlled by Amagoso staff.
        l.Name = r.Name.Trim();
        l.Email = Clean(r.Email);
        l.Phone = Clean(r.Phone);
        l.Province = Clean(r.Province);
        l.City = Clean(r.City);
        l.Address = Clean(r.Address);
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("library.profile_updated", "library", libraryId.ToString(), l.Name, libraryId, ct);
        return ToProfile(l);
    }

    public async Task<PagedResult<MemberDto>> MembersAsync(Guid libraryId, string? search, string? status, int page, int pageSize, CancellationToken ct = default)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 200);
        var q = db.LibraryMembers.AsNoTracking().Where(m => m.LibraryId == libraryId);
        if (!string.IsNullOrWhiteSpace(status) && Enum.TryParse<UserStatus>(status, true, out var st)) q = q.Where(m => m.Status == st);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            q = q.Where(m => m.User.Email.ToLower().Contains(term)
                             || (m.User.FirstName != null && m.User.FirstName.ToLower().Contains(term))
                             || (m.User.LastName != null && m.User.LastName.ToLower().Contains(term)));
        }
        var total = await q.CountAsync(ct);
        var rows = await q.OrderBy(m => m.User.FirstName).ThenBy(m => m.User.Email)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(m => new
            {
                m.Id, m.UserId, m.User.FirstName, m.User.LastName, m.User.Email, m.Role, m.Status, m.CreatedAt,
                LastRead = db.ReadingHistory.Where(h => h.UserId == m.UserId).Max(h => (DateTime?)h.StartedAt),
            })
            .ToListAsync(ct);
        var items = rows.Select(m => new MemberDto(m.Id, m.UserId, Name(m.FirstName, m.LastName, m.Email), m.Email,
            m.Role.ToString(), m.Status.ToString().ToLowerInvariant(), m.CreatedAt, m.LastRead)).ToList();
        return new PagedResult<MemberDto>(items, total, page, pageSize);
    }

    public async Task<MemberDto> InviteAsync(Guid libraryId, Guid invitedBy, InviteMemberRequest r, CancellationToken ct = default)
    {
        var email = r.Email.Trim().ToLowerInvariant();
        var library = await db.Libraries.AsNoTracking().FirstAsync(l => l.Id == libraryId, ct);
        if (library.Status != LibraryStatus.Active) throw new ValidationException("Your library must be active before inviting members.");

        var sub = await CurrentSubscriptionAsync(libraryId, ct) ?? throw new ValidationException("Your library needs an active subscription before inviting members.");
        var activeMembers = await db.LibraryMembers.CountAsync(m => m.LibraryId == libraryId && m.Status == UserStatus.Active, ct);
        if (sub.MaxUsers is { } max && activeMembers >= max)
            throw new ValidationException($"Your plan allows {max} active members. Deactivate a member or upgrade your plan.");

        var user = await db.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == email, ct);
        var isNewAccount = user is null;
        if (user is null)
        {
            var authId = await authAdmin.InviteUserAsync(email, new Dictionary<string, string?>
            {
                ["first_name"] = r.FirstName?.Trim(),
                ["last_name"] = r.LastName?.Trim(),
            }, ct);
            // A database trigger may already have created the profile; otherwise create a reader profile.
            user = await db.Users.FirstOrDefaultAsync(u => u.Id == authId, ct);
            if (user is null)
            {
                user = new AppUser { Id = authId, Email = email, FirstName = r.FirstName?.Trim(), LastName = r.LastName?.Trim(), Role = UserRole.IndividualUser, Status = UserStatus.Active };
                db.Users.Add(user);
            }
        }
        else if (user.Role.IsStaff())
        {
            throw new ValidationException("Amagoso staff accounts cannot be added as library members.");
        }

        var membership = await db.LibraryMembers.FirstOrDefaultAsync(m => m.LibraryId == libraryId && m.UserId == user.Id, ct);
        if (membership is { Status: UserStatus.Active }) throw new ConflictException("This person is already an active member.");
        if (membership is null)
        {
            membership = new LibraryMember { LibraryId = libraryId, UserId = user.Id, Role = MemberRole.LibraryUser, Status = UserStatus.Active };
            db.LibraryMembers.Add(membership);
        }
        else
        {
            membership.Status = UserStatus.Active;
        }

        foreach (var old in await db.LibraryInvitations.Where(i => i.LibraryId == libraryId && i.Email == email && i.Status == "pending").ToListAsync(ct))
            old.Status = "revoked";
        db.LibraryInvitations.Add(new LibraryInvitation
        {
            LibraryId = libraryId, Email = email, InvitedBy = invitedBy,
            Status = isNewAccount ? "pending" : "accepted",
            AcceptedAt = isNewAccount ? null : clock.GetUtcNow().UtcDateTime,
            ExpiresAt = clock.GetUtcNow().UtcDateTime.AddDays(14),
        });

        await db.SaveChangesAsync(ct);
        await audit.LogAsync("library.member_invited", "library_member", membership.Id.ToString(), email, libraryId, ct);
        if (!isNewAccount) await notifications.NotifyAsync(user.Id, $"You now have access through {library.Name}", "You can read every book in the Amagoso catalogue.", "/browse", ct);

        return new MemberDto(membership.Id, user.Id, user.FullName, user.Email, membership.Role.ToString(), "active", membership.CreatedAt, null);
    }

    public async Task<IReadOnlyList<InvitationDto>> InvitationsAsync(Guid libraryId, CancellationToken ct = default)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        return await db.LibraryInvitations.AsNoTracking().Where(i => i.LibraryId == libraryId)
            .OrderByDescending(i => i.CreatedAt).Take(200)
            .Select(i => new InvitationDto(i.Id, i.Email, i.Status == "pending" && i.ExpiresAt < now ? "expired" : i.Status, i.ExpiresAt, i.CreatedAt))
            .ToListAsync(ct);
    }

    public async Task RevokeInvitationAsync(Guid libraryId, Guid invitationId, CancellationToken ct = default)
    {
        var inv = await db.LibraryInvitations.FirstOrDefaultAsync(i => i.Id == invitationId && i.LibraryId == libraryId, ct)
            ?? throw new NotFoundException("Invitation not found.");
        if (inv.Status != "pending") throw new ValidationException("Only pending invitations can be revoked.");
        inv.Status = "revoked";
        // A revoked invitation also suspends the membership created with it, if the person never signed in.
        var membership = await db.LibraryMembers.FirstOrDefaultAsync(m => m.LibraryId == libraryId && m.User.Email.ToLower() == inv.Email, ct);
        if (membership is not null) membership.Status = UserStatus.Inactive;
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("library.invitation_revoked", "library_invitation", invitationId.ToString(), inv.Email, libraryId, ct);
    }

    public async Task SetMemberStatusAsync(Guid libraryId, Guid actorId, Guid membershipId, string status, CancellationToken ct = default)
    {
        if (!Enum.TryParse<UserStatus>(status, true, out var target) || target == UserStatus.Pending) throw new ValidationException("Invalid status.");
        var m = await db.LibraryMembers.FirstOrDefaultAsync(x => x.Id == membershipId && x.LibraryId == libraryId, ct) ?? throw new NotFoundException("Member not found.");
        if (m.UserId == actorId) throw new ValidationException("You cannot change your own membership.");
        if (m.Role == MemberRole.LibraryAdmin) throw new ForbiddenException("Library administrators are managed by Amagoso staff.");

        if (target == UserStatus.Active && m.Status != UserStatus.Active)
        {
            var sub = await CurrentSubscriptionAsync(libraryId, ct);
            var active = await db.LibraryMembers.CountAsync(x => x.LibraryId == libraryId && x.Status == UserStatus.Active, ct);
            if (sub?.MaxUsers is { } max && active >= max) throw new ValidationException($"Your plan allows {max} active members.");
        }
        m.Status = target;
        await db.SaveChangesAsync(ct);
        await audit.LogAsync($"library.member_{status}", "library_member", membershipId.ToString(), null, libraryId, ct);
    }

    public async Task RemoveMemberAsync(Guid libraryId, Guid actorId, Guid membershipId, CancellationToken ct = default)
    {
        var m = await db.LibraryMembers.FirstOrDefaultAsync(x => x.Id == membershipId && x.LibraryId == libraryId, ct) ?? throw new NotFoundException("Member not found.");
        if (m.UserId == actorId) throw new ValidationException("You cannot remove yourself.");
        if (m.Role == MemberRole.LibraryAdmin) throw new ForbiddenException("Library administrators are managed by Amagoso staff.");
        // Removes the membership only; the person's account, purchases and history are kept.
        db.LibraryMembers.Remove(m);
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("library.member_removed", "library_member", membershipId.ToString(), m.UserId.ToString(), libraryId, ct);
    }

    public async Task<LibrarySubscriptionOverviewDto> SubscriptionAsync(Guid libraryId, CancellationToken ct = default)
    {
        var current = await CurrentSubscriptionAsync(libraryId, ct);
        var members = await db.LibraryMembers.CountAsync(m => m.LibraryId == libraryId && m.Status == UserStatus.Active, ct);
        var payments = await db.Payments.AsNoTracking().Where(p => p.LibraryId == libraryId && p.Purpose == PaymentPurposes.LibrarySubscription)
            .OrderByDescending(p => p.CreatedAt).Take(50)
            .Select(p => new PurchaseDto(p.Id, p.Reference ?? "", null, null, p.Amount, p.Currency, p.Status.ToString().ToLower(), p.CreatedAt, p.PaidAt))
            .ToListAsync(ct);
        var plans = (await db.Plans.AsNoTracking().Where(p => p.IsActive && p.Type == PlanType.Library).OrderBy(p => p.Price).ToListAsync(ct))
            .Select(CatalogueService.ToPlanDto).ToList();
        return new LibrarySubscriptionOverviewDto(current, members, current?.MaxUsers, payments, plans);
    }

    public async Task<PagedResult<ActivityDto>> ActivityAsync(Guid libraryId, int page, int pageSize, CancellationToken ct = default)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 200);
        var memberIds = db.LibraryMembers.Where(m => m.LibraryId == libraryId).Select(m => m.UserId);
        var q = db.ReadingHistory.AsNoTracking().Where(h => memberIds.Contains(h.UserId));
        var total = await q.CountAsync(ct);
        var rows = await q.OrderByDescending(h => h.StartedAt).Skip((page - 1) * pageSize).Take(pageSize)
            .Select(h => new
            {
                h.UserId, h.BookId, Title = h.Book.Title, h.StartedAt, h.DurationSeconds, h.Completed,
                User = db.Users.Where(u => u.Id == h.UserId).Select(u => new { u.FirstName, u.LastName, u.Email }).First(),
            })
            .ToListAsync(ct);
        return new PagedResult<ActivityDto>(rows.Select(r => new ActivityDto(r.UserId, Name(r.User.FirstName, r.User.LastName, r.User.Email),
            r.BookId, r.Title, r.StartedAt, r.DurationSeconds, r.Completed)).ToList(), total, page, pageSize);
    }

    public async Task<LibraryReportDto> ReportAsync(Guid libraryId, CancellationToken ct = default)
    {
        var since = clock.GetUtcNow().UtcDateTime.AddDays(-30);
        var memberIds = db.LibraryMembers.Where(m => m.LibraryId == libraryId).Select(m => m.UserId);
        var sessions = db.ReadingHistory.AsNoTracking().Where(h => memberIds.Contains(h.UserId) && h.StartedAt >= since);

        var active = await db.LibraryMembers.CountAsync(m => m.LibraryId == libraryId && m.Status == UserStatus.Active, ct);
        var total = await db.LibraryMembers.CountAsync(m => m.LibraryId == libraryId, ct);
        var count = await sessions.CountAsync(ct);
        var seconds = await sessions.SumAsync(h => (long?)h.DurationSeconds, ct) ?? 0;
        var readers = await sessions.Select(h => h.UserId).Distinct().CountAsync(ct);
        var top = await sessions.GroupBy(h => new { h.BookId, h.Book.Title })
            .Select(g => new TopBookDto(g.Key.BookId, g.Key.Title, g.Count()))
            .OrderByDescending(t => t.Sessions).Take(5).ToListAsync(ct);
        return new LibraryReportDto(active, total, count, (int)(seconds / 60), readers, top);
    }

    private async Task<SubscriptionDto?> CurrentSubscriptionAsync(Guid libraryId, CancellationToken ct)
    {
        var today = clock.GetUtcNow().UtcDateTime.Date;
        return await db.Subscriptions.AsNoTracking()
            .Where(s => s.LibraryId == libraryId && s.Status == SubscriptionStatus.Active && (s.EndDate == null || s.EndDate >= today))
            .OrderByDescending(s => s.EndDate)
            .Select(s => new SubscriptionDto(s.Id, s.Plan.Name, s.Status.ToString().ToLower(), s.StartDate, s.EndDate, s.Plan.MaxUsers,
                s.Plan.Price, s.Plan.Currency, s.Plan.BillingInterval.ToString().ToLower()))
            .FirstOrDefaultAsync(ct);
    }

    public static LibraryProfileDto ToProfile(Library l) =>
        new(l.Id, l.Name, l.Email, l.Phone, l.Province, l.City, l.Address, l.Status.ToString().ToLowerInvariant(), l.CreatedAt);

    private static string Name(string? first, string? last, string email) =>
        string.Join(' ', new[] { first, last }.Where(s => !string.IsNullOrWhiteSpace(s))) is { Length: > 0 } n ? n : email.Split('@')[0];

    private static string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
}
