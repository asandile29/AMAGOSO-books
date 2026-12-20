using System.Linq.Expressions;
using System.Security.Cryptography;
using AmagosoDL.Api.Auth;
using AmagosoDL.Api.Common;
using AmagosoDL.Api.Data;
using AmagosoDL.Api.Domain;
using AmagosoDL.Api.DTOs;
using Microsoft.EntityFrameworkCore;

namespace AmagosoDL.Api.Services;

/// <summary>
/// Support desk. Requesters see only their own tickets (library administrators also see their
/// library's); employees see the teams their permissions cover (support.manage: operations, billing,
/// technical and general; support.content: content); super administrators see everything.
/// Internal notes are never shown to requesters.
/// </summary>
public interface ISupportService
{
    Task<TicketDto> SubmitContactAsync(Guid? userId, ContactRequest request, CancellationToken ct = default);
    Task<TicketDto> CreateAsync(IAppUserContext user, CreateTicketRequest request, CancellationToken ct = default);
    Task<PagedResult<TicketDto>> MineAsync(IAppUserContext user, int page, int pageSize, CancellationToken ct = default);
    Task<PagedResult<TicketDto>> QueueAsync(IAppUserContext user, TicketQuery query, CancellationToken ct = default);
    Task<TicketDetailDto> GetAsync(IAppUserContext user, Guid ticketId, CancellationToken ct = default);
    Task<TicketDetailDto> AddMessageAsync(IAppUserContext user, Guid ticketId, AddTicketMessageRequest request, CancellationToken ct = default);
    Task<TicketDetailDto> UpdateAsync(IAppUserContext user, Guid ticketId, UpdateTicketRequest request, CancellationToken ct = default);
    Task<IReadOnlyList<AssigneeDto>> AssigneesAsync(string team, CancellationToken ct = default);
}

public class SupportService(AppDbContext db, IAuditService audit, INotificationService notifications, TimeProvider clock) : ISupportService
{
    public static readonly Expression<Func<SupportTicket, TicketDto>> ToTicketDto = t => new TicketDto(
        t.Id, t.TicketNumber, t.Subject, t.Category ?? "general", t.Priority.ToString().ToLower(),
        t.Status == SupportStatus.Open ? "OPEN" : t.Status == SupportStatus.InProgress ? "IN_PROGRESS"
            : t.Status == SupportStatus.WaitingForCustomer ? "WAITING_FOR_LIBRARY" : t.Status == SupportStatus.Resolved ? "RESOLVED" : "CLOSED",
        t.Team, t.Escalated, t.Source,
        t.User != null ? ((t.User.FirstName ?? "") + " " + (t.User.LastName ?? "")).Trim() : (t.ContactName ?? "Visitor"),
        t.User != null ? t.User.Email : t.ContactEmail,
        t.LibraryId, t.Library != null ? t.Library.Name : null, t.AssignedTo, null,
        t.Messages.Count(m => !m.IsInternal), t.CreatedAt, t.UpdatedAt, t.ResolvedAt, t.ClosedAt);

    private static readonly IReadOnlyList<string> OperationsTeams = [SupportTeams.General, SupportTeams.LibraryOperations, SupportTeams.Billing, SupportTeams.Technical];
    private static readonly IReadOnlyList<string> ContentTeams = [SupportTeams.Content];

    public async Task<TicketDto> SubmitContactAsync(Guid? userId, ContactRequest r, CancellationToken ct = default)
    {
        if (!string.IsNullOrWhiteSpace(r.Website)) throw new ValidationException("Your message could not be sent.");
        var email = r.Email.Trim().ToLowerInvariant();
        var since = clock.GetUtcNow().UtcDateTime.AddHours(-1);
        if (await db.SupportTickets.CountAsync(t => t.ContactEmail == email && t.CreatedAt >= since, ct) >= 5)
            throw new ValidationException("We have received several messages from you in the last hour. Our team will respond soon.");
        var category = r.Category ?? "general";
        var ticket = new SupportTicket
        {
            TicketNumber = NewTicketNumber(), UserId = userId, Subject = r.Subject.Trim(), Description = r.Message.Trim(), Category = category,
            Team = TeamFor(category), ContactName = r.Name.Trim(), ContactEmail = email, Source = "contact_form",
        };
        db.SupportTickets.Add(ticket);
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("support.enquiry_received", "support_ticket", ticket.Id.ToString(), $"{ticket.TicketNumber} {ticket.Subject}", ct: ct, actorOverride: userId);
        return await LoadAsync(ticket.Id, ct);
    }

    public async Task<TicketDto> CreateAsync(IAppUserContext user, CreateTicketRequest r, CancellationToken ct = default)
    {
        var me = await user.GetUserAsync(ct);
        var libraryId = await user.GetAdministeredLibraryIdAsync(ct)
                        ?? await db.LibraryMembers.AsNoTracking().Where(m => m.UserId == me.Id && m.Status == UserStatus.Active)
                            .Select(m => (Guid?)m.LibraryId).FirstOrDefaultAsync(ct);
        var ticket = new SupportTicket
        {
            TicketNumber = NewTicketNumber(), UserId = me.Id, LibraryId = libraryId, Subject = r.Subject.Trim(), Description = r.Description.Trim(),
            Category = r.Category, Team = TeamFor(r.Category), Source = "portal",
            Priority = Enum.TryParse<SupportPriority>(r.Priority, true, out var p) ? p : SupportPriority.Medium,
        };
        db.SupportTickets.Add(ticket);
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("support.ticket_created", "support_ticket", ticket.Id.ToString(), $"{ticket.TicketNumber} {ticket.Subject}", libraryId, ct);
        await notifications.NotifyAsync(me.Id, $"Ticket {ticket.TicketNumber} received", "We'll reply here and notify you.", $"/dashboard/support/{ticket.Id}", ct);
        return await LoadAsync(ticket.Id, ct);
    }

    public async Task<PagedResult<TicketDto>> MineAsync(IAppUserContext user, int page, int pageSize, CancellationToken ct = default)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var me = user.UserId;
        var libraryId = await user.GetAdministeredLibraryIdAsync(ct);
        var q = db.SupportTickets.AsNoTracking().Where(t => t.UserId == me || (libraryId != null && t.LibraryId == libraryId));
        var total = await q.CountAsync(ct);
        var items = await q.OrderByDescending(t => t.UpdatedAt).Skip((page - 1) * pageSize).Take(pageSize).Select(ToTicketDto).ToListAsync(ct);
        return new PagedResult<TicketDto>(await WithAssigneeNames(items, ct), total, page, pageSize);
    }

    public async Task<PagedResult<TicketDto>> QueueAsync(IAppUserContext user, TicketQuery tq, CancellationToken ct = default)
    {
        var teams = await TeamsForAsync(user, ct);
        if (teams.Count == 0) throw new ForbiddenException();
        var page = Math.Max(tq.Page, 1);
        var size = Math.Clamp(tq.PageSize, 1, 100);
        var q = db.SupportTickets.AsNoTracking().Where(t => teams.Contains(t.Team));
        if (tq.Status == "active") q = q.Where(t => t.Status != SupportStatus.Resolved && t.Status != SupportStatus.Closed);
        else if (SupportStatusNames.TryParseApi(tq.Status, out var st)) q = q.Where(t => t.Status == st);
        if (!string.IsNullOrWhiteSpace(tq.Team)) q = q.Where(t => t.Team == tq.Team);
        if (Enum.TryParse<SupportPriority>(tq.Priority, true, out var pr)) q = q.Where(t => t.Priority == pr);
        if (tq.Mine == true) q = q.Where(t => t.AssignedTo == user.UserId);
        if (tq.Unassigned == true) q = q.Where(t => t.AssignedTo == null);
        if (!string.IsNullOrWhiteSpace(tq.Search))
        {
            var s = tq.Search.Trim().ToLower();
            q = q.Where(t => t.TicketNumber.ToLower().Contains(s) || t.Subject.ToLower().Contains(s) || (t.ContactEmail != null && t.ContactEmail.Contains(s))
                             || (t.User != null && t.User.Email.ToLower().Contains(s)) || (t.Library != null && t.Library.Name.ToLower().Contains(s)));
        }
        var total = await q.CountAsync(ct);
        var items = await q.OrderByDescending(t => t.Escalated).ThenByDescending(t => t.Priority).ThenBy(t => t.CreatedAt)
            .Skip((page - 1) * size).Take(size).Select(ToTicketDto).ToListAsync(ct);
        return new PagedResult<TicketDto>(await WithAssigneeNames(items, ct), total, page, size);
    }

    public async Task<TicketDetailDto> GetAsync(IAppUserContext user, Guid ticketId, CancellationToken ct = default)
    {
        var (ticket, canManage) = await AuthoriseAsync(user, ticketId, ct);
        return await DetailAsync(ticket, canManage, ct);
    }

    public async Task<TicketDetailDto> AddMessageAsync(IAppUserContext user, Guid ticketId, AddTicketMessageRequest r, CancellationToken ct = default)
    {
        var (ticket, canManage) = await AuthoriseAsync(user, ticketId, ct, tracked: true);
        if (r.IsInternal && !canManage) throw new ForbiddenException("Only Amagoso staff can add internal notes.");
        if (ticket.Status == SupportStatus.Closed) throw new ValidationException("This ticket is closed. Please open a new ticket.");
        db.SupportMessages.Add(new SupportMessage { TicketId = ticket.Id, AuthorId = user.UserId, Body = r.Body.Trim(), IsInternal = r.IsInternal });

        if (!canManage)
        {
            // Requester replied: back to the team.
            if (ticket.Status is SupportStatus.WaitingForCustomer or SupportStatus.Resolved) ticket.Status = SupportStatus.InProgress;
        }
        else if (!r.IsInternal && ticket.Status == SupportStatus.Open)
        {
            ticket.Status = SupportStatus.InProgress;
            ticket.AssignedTo ??= user.UserId;
        }
        ticket.UpdatedAt = clock.GetUtcNow().UtcDateTime;
        await db.SaveChangesAsync(ct);

        if (canManage && !r.IsInternal && ticket.UserId is { } requester)
            await notifications.NotifyAsync(requester, $"Reply on {ticket.TicketNumber}", ticket.Subject, $"/dashboard/support/{ticket.Id}", ct);
        if (!canManage && ticket.AssignedTo is { } assignee)
            await notifications.NotifyAsync(assignee, $"New reply on {ticket.TicketNumber}", ticket.Subject, $"/dashboard/support-desk/{ticket.Id}", ct);
        return await DetailAsync(ticket, canManage, ct);
    }

    public async Task<TicketDetailDto> UpdateAsync(IAppUserContext user, Guid ticketId, UpdateTicketRequest r, CancellationToken ct = default)
    {
        var (ticket, canManage) = await AuthoriseAsync(user, ticketId, ct, tracked: true);
        if (!canManage) throw new ForbiddenException();
        var now = clock.GetUtcNow().UtcDateTime;
        var changes = new List<string>();

        if (r.Team is { } team && team != ticket.Team)
        {
            var myTeams = await TeamsForAsync(user, ct);
            if (!myTeams.Contains(team) && (await user.GetUserAsync(ct)).Role != UserRole.SuperAdmin)
                throw new ForbiddenException("You can only route tickets to teams you work in. Escalate it instead.");
            ticket.Team = team;
            ticket.AssignedTo = null;
            changes.Add($"team={team}");
        }
        if (r.Escalated is { } esc && esc != ticket.Escalated) { ticket.Escalated = esc; changes.Add(esc ? "escalated" : "de-escalated"); }
        if (Enum.TryParse<SupportPriority>(r.Priority, true, out var pr) && pr != ticket.Priority) { ticket.Priority = pr; changes.Add($"priority={r.Priority}"); }
        if (r.Unassign == true) { ticket.AssignedTo = null; changes.Add("unassigned"); }
        else if (r.AssignedTo is { } assignee && assignee != ticket.AssignedTo)
        {
            var allowed = (await AssigneesAsync(ticket.Team, ct)).Any(a => a.Id == assignee);
            if (!allowed) throw new ValidationException("That person does not work on this team's tickets.");
            ticket.AssignedTo = assignee;
            changes.Add("assigned");
            if (assignee != user.UserId) await notifications.NotifyAsync(assignee, $"Ticket {ticket.TicketNumber} assigned to you", ticket.Subject, $"/dashboard/support-desk/{ticket.Id}", ct);
        }
        if (r.ResolutionNotes is not null) ticket.ResolutionNotes = string.IsNullOrWhiteSpace(r.ResolutionNotes) ? null : r.ResolutionNotes.Trim();
        if (SupportStatusNames.TryParseApi(r.Status, out var status) && status != ticket.Status)
        {
            if (status is SupportStatus.Resolved && string.IsNullOrWhiteSpace(ticket.ResolutionNotes))
                throw new ValidationException("Add resolution notes before resolving the ticket.");
            ticket.Status = status;
            if (status == SupportStatus.Resolved) ticket.ResolvedAt = now;
            if (status == SupportStatus.Closed) ticket.ClosedAt = now;
            if (status is SupportStatus.Open or SupportStatus.InProgress) { ticket.ResolvedAt = null; ticket.ClosedAt = null; }
            changes.Add($"status={status.ToApi()}");
            if (ticket.UserId is { } requester && status is SupportStatus.Resolved or SupportStatus.WaitingForCustomer)
                await notifications.NotifyAsync(requester, status == SupportStatus.Resolved ? $"{ticket.TicketNumber} resolved" : $"{ticket.TicketNumber} needs your reply",
                    ticket.Subject, $"/dashboard/support/{ticket.Id}", ct);
        }
        ticket.UpdatedAt = now;
        await db.SaveChangesAsync(ct);
        if (changes.Count > 0) await audit.LogAsync("support.ticket_updated", "support_ticket", ticket.Id.ToString(), $"{ticket.TicketNumber}: {string.Join(", ", changes)}", ticket.LibraryId, ct);
        return await DetailAsync(ticket, true, ct);
    }

    public async Task<IReadOnlyList<AssigneeDto>> AssigneesAsync(string team, CancellationToken ct = default)
    {
        var permission = ContentTeams.Contains(team) ? Permissions.SupportContent : Permissions.SupportManage;
        var role = permission == Permissions.SupportContent ? UserRole.AmagosoStaff : UserRole.LibraryOperationsAdmin;
        var withPermission = db.StaffPermissions.Where(p => p.Permission == permission).Select(p => p.UserId);
        var users = await db.Users.AsNoTracking()
            .Where(u => u.Status == UserStatus.Active && (u.Role == UserRole.SuperAdmin || (u.Role == role && withPermission.Contains(u.Id))))
            .OrderBy(u => u.FirstName).Select(u => new { u.Id, u.FirstName, u.LastName, u.Email, u.Role }).ToListAsync(ct);
        return users.Select(u => new AssigneeDto(u.Id, Name(u.FirstName, u.LastName, u.Email), u.Role.ToApi())).ToList();
    }

    // ------------------------------------------------------------------ helpers
    private async Task<(SupportTicket Ticket, bool CanManage)> AuthoriseAsync(IAppUserContext user, Guid ticketId, CancellationToken ct, bool tracked = false)
    {
        var q = tracked ? db.SupportTickets : db.SupportTickets.AsNoTracking();
        var ticket = await q.FirstOrDefaultAsync(t => t.Id == ticketId, ct) ?? throw new NotFoundException("Ticket not found.");
        var teams = await TeamsForAsync(user, ct);
        if (teams.Contains(ticket.Team)) return (ticket, true);
        var libraryId = await user.GetAdministeredLibraryIdAsync(ct);
        if (ticket.UserId == user.UserId || (libraryId is not null && ticket.LibraryId == libraryId)) return (ticket, false);
        throw new NotFoundException("Ticket not found.");   // do not reveal other people's tickets
    }

    private static async Task<List<string>> TeamsForAsync(IAppUserContext user, CancellationToken ct)
    {
        if (!user.IsAuthenticated) return [];
        var me = await user.GetUserAsync(ct);
        if (me.Role == UserRole.SuperAdmin) return [.. SupportTeams.All];
        var perms = await user.GetPermissionsAsync(ct);
        var teams = new List<string>();
        if (perms.Contains(Permissions.SupportManage)) teams.AddRange(OperationsTeams);
        if (perms.Contains(Permissions.SupportContent)) teams.AddRange(ContentTeams);
        return teams;
    }

    private async Task<TicketDetailDto> DetailAsync(SupportTicket ticket, bool canManage, CancellationToken ct)
    {
        var employees = new[] { UserRole.SuperAdmin, UserRole.AmagosoStaff, UserRole.LibraryOperationsAdmin };
        var messages = await db.SupportMessages.AsNoTracking().Where(m => m.TicketId == ticket.Id && (canManage || !m.IsInternal))
            .OrderBy(m => m.CreatedAt)
            .Select(m => new
            {
                m.Id, m.Body, m.IsInternal, m.CreatedAt,
                Author = db.Users.Where(u => u.Id == m.AuthorId).Select(u => new { u.FirstName, u.LastName, u.Email, u.Role }).FirstOrDefault(),
            }).ToListAsync(ct);
        var dto = await LoadAsync(ticket.Id, ct);
        return new TicketDetailDto(dto, ticket.Description, ticket.ResolutionNotes,
            messages.Select(m => new TicketMessageDto(m.Id,
                m.Author is null ? "Former user" : employees.Contains(m.Author.Role) && !canManage ? $"{m.Author.FirstName} (Amagoso)".Trim() : Name(m.Author.FirstName, m.Author.LastName, m.Author.Email),
                m.Author is not null && employees.Contains(m.Author.Role), m.Body, m.IsInternal, m.CreatedAt)).ToList(),
            canManage);
    }

    private async Task<TicketDto> LoadAsync(Guid id, CancellationToken ct)
    {
        var dto = await db.SupportTickets.AsNoTracking().Where(t => t.Id == id).Select(ToTicketDto).FirstAsync(ct);
        return (await WithAssigneeNames([dto], ct))[0];
    }

    private async Task<List<TicketDto>> WithAssigneeNames(List<TicketDto> items, CancellationToken ct)
    {
        var ids = items.Where(i => i.AssignedToId != null).Select(i => i.AssignedToId!.Value).Distinct().ToList();
        if (ids.Count == 0) return items;
        var names = await db.Users.AsNoTracking().Where(u => ids.Contains(u.Id)).Select(u => new { u.Id, u.FirstName, u.LastName, u.Email }).ToListAsync(ct);
        return items.Select(i => i.AssignedToId is { } a && names.FirstOrDefault(n => n.Id == a) is { } n
            ? i with { AssignedToName = Name(n.FirstName, n.LastName, n.Email) } : i).ToList();
    }

    public static string TeamFor(string? category) => category switch
    {
        "library_account" or "subscription" => SupportTeams.LibraryOperations,
        "billing" or "billing_dispute" => SupportTeams.Billing,
        "book_content" or "reading" => SupportTeams.Content,
        "technical" => SupportTeams.Technical,
        _ => SupportTeams.General,
    };

    private static string Name(string? first, string? last, string email) =>
        string.Join(' ', new[] { first, last }.Where(s => !string.IsNullOrWhiteSpace(s))) is { Length: > 0 } n ? n : email.Split('@')[0];

    private string NewTicketNumber() => $"AMB-{clock.GetUtcNow():yyMMdd}-{Convert.ToHexString(RandomNumberGenerator.GetBytes(2))}";
}
