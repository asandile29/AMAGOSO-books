using AmagosoDL.Api.Common;
using AmagosoDL.Api.Data;
using AmagosoDL.Api.Domain;
using AmagosoDL.Api.DTOs;
using Microsoft.EntityFrameworkCore;

namespace AmagosoDL.Api.Services;

/// <summary>
/// Library Operations: libraries as Amagoso's customers — applications, onboarding, library records,
/// subscriptions and monitoring. Billing lives in <see cref="IBillingService"/>; subscriptions only
/// become active through a verified payment (or a trial / super-administrator complimentary grant).
/// </summary>
public interface IOperationsService
{
    Task<OpsDashboardDto> DashboardAsync(CancellationToken ct = default);

    Task<LibraryApplicationDto> SubmitApplicationAsync(Guid? userId, SubmitLibraryApplicationRequest request, CancellationToken ct = default);
    Task<PagedResult<LibraryApplicationDto>> ApplicationsAsync(string? status, int page, int pageSize, CancellationToken ct = default);
    Task<LibraryApplicationDto> ReviewApplicationAsync(Guid actorId, Guid id, ReviewApplicationRequest request, CancellationToken ct = default);

    Task<PagedResult<AdminLibraryDto>> LibrariesAsync(string? search, string? status, int page, int pageSize, CancellationToken ct = default);
    Task<LibraryDetailDto> LibraryAsync(Guid id, CancellationToken ct = default);
    Task<AdminLibraryDto> CreateLibraryAsync(Guid actorId, CreateLibraryRequest request, CancellationToken ct = default);
    Task<AdminLibraryDto> UpdateLibraryAsync(Guid id, UpdateLibraryRequest request, CancellationToken ct = default);
    Task<AdminLibraryDto> SetLibraryStatusAsync(Guid id, string status, CancellationToken ct = default);
    Task<InvitationDto> InvitePrimaryAdminAsync(Guid actorId, Guid libraryId, string email, CancellationToken ct = default);
    Task<InvitationDto> ResendInvitationAsync(Guid libraryId, Guid invitationId, CancellationToken ct = default);

    Task<PagedResult<OpsSubscriptionDto>> SubscriptionsAsync(string? filter, Guid? libraryId, int page, int pageSize, CancellationToken ct = default);
    Task<OpsSubscriptionDto> StartTrialAsync(Guid actorId, Guid libraryId, StartTrialRequest request, CancellationToken ct = default);
    Task<OpsSubscriptionDto> ChangeSubscriptionStatusAsync(Guid actorId, Guid subscriptionId, ChangeSubscriptionStatusRequest request, CancellationToken ct = default);
    Task<OpsSubscriptionDto> ComplimentaryAsync(Guid actorId, Guid libraryId, ComplimentarySubscriptionRequest request, CancellationToken ct = default);
}

public class OperationsService(AppDbContext db, IInvitationService invitations, ILibraryAdminService libraryAdmin, IAuditService audit,
    INotificationService notifications, TimeProvider clock) : IOperationsService
{
    // ------------------------------------------------------------------ dashboard
    public async Task<OpsDashboardDto> DashboardAsync(CancellationToken ct = default)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var today = now.Date;
        var in30 = today.AddDays(30);
        var libs = await db.Libraries.AsNoTracking().GroupBy(l => l.Status).Select(g => new { g.Key, Count = g.Count() }).ToListAsync(ct);
        int L(LibraryStatus s) => libs.FirstOrDefault(x => x.Key == s)?.Count ?? 0;
        var live = db.Subscriptions.AsNoTracking().Where(s => s.LibraryId != null && (s.EndDate == null || s.EndDate >= today));
        var outstanding = db.Invoices.AsNoTracking().Where(i => i.Status == InvoiceStatus.Pending || i.Status == InvoiceStatus.Overdue);

        var expiringIds = await live.Where(s => (s.Status == SubscriptionStatus.Active || s.Status == SubscriptionStatus.Trial) && s.EndDate != null && s.EndDate <= in30)
            .OrderBy(s => s.EndDate).Select(s => s.Id).Take(10).ToListAsync(ct);
        var recentApps = await ApplicationsAsync(null, 1, 5, ct);

        return new OpsDashboardDto(
            libs.Sum(x => x.Count), L(LibraryStatus.Active), L(LibraryStatus.Inactive) + L(LibraryStatus.Suspended), L(LibraryStatus.Pending),
            await live.CountAsync(s => s.Status == SubscriptionStatus.Active, ct),
            await live.CountAsync(s => s.Status == SubscriptionStatus.Trial, ct),
            expiringIds.Count == 10
                ? await live.CountAsync(s => (s.Status == SubscriptionStatus.Active || s.Status == SubscriptionStatus.Trial) && s.EndDate != null && s.EndDate <= in30, ct)
                : expiringIds.Count,
            await db.Subscriptions.CountAsync(s => s.LibraryId != null && (s.Status == SubscriptionStatus.PastDue
                || (s.Status == SubscriptionStatus.Active && s.EndDate != null && s.EndDate < today)), ct),
            await outstanding.CountAsync(ct),
            await outstanding.SumAsync(i => (decimal?)i.Amount, ct) ?? 0,
            await outstanding.CountAsync(i => i.Status == InvoiceStatus.Overdue || i.DueDate < now, ct),
            await db.Payments.CountAsync(p => p.Provider == "manual" && p.Status == PaymentStatus.Pending, ct),
            await db.LibraryApplications.CountAsync(a => a.Status == ApplicationStatuses.Submitted || a.Status == ApplicationStatuses.UnderReview, ct),
            await db.SupportTickets.CountAsync(t => (t.Team == SupportTeams.LibraryOperations || t.Team == SupportTeams.Billing)
                                                    && t.Status != SupportStatus.Resolved && t.Status != SupportStatus.Closed, ct),
            await db.LibraryMembers.CountAsync(ct),
            await db.LibraryMembers.CountAsync(m => m.Status == UserStatus.Active, ct),
            await db.Payments.Where(p => p.Status == PaymentStatus.Successful && p.Purpose == PaymentPurposes.LibrarySubscription && p.PaidAt >= now.AddDays(-30))
                .SumAsync(p => (decimal?)p.Amount, ct) ?? 0,
            await LoadSubscriptionsAsync(expiringIds, ct),
            recentApps.Items);
    }

    // ------------------------------------------------------------------ applications
    public async Task<LibraryApplicationDto> SubmitApplicationAsync(Guid? userId, SubmitLibraryApplicationRequest r, CancellationToken ct = default)
    {
        if (!string.IsNullOrWhiteSpace(r.Website)) throw new ValidationException("The application could not be submitted.");
        var email = r.Email.Trim().ToLowerInvariant();
        var since = clock.GetUtcNow().UtcDateTime.AddDays(-1);
        if (await db.LibraryApplications.CountAsync(a => a.Email == email && a.CreatedAt >= since, ct) >= 3)
            throw new ValidationException("We already received applications from this e-mail today. Our team will be in touch.");
        if (r.PlanId is { } pid && !await db.Plans.AnyAsync(p => p.Id == pid && p.Type == PlanType.Library && p.IsActive, ct))
            throw new ValidationException("Unknown subscription plan.");

        var app = new LibraryApplication
        {
            OrganisationName = r.OrganisationName.Trim(), OrganisationType = Clean(r.OrganisationType), ContactPerson = r.ContactPerson.Trim(),
            Email = email, Phone = Clean(r.Phone), Address = Clean(r.Address), City = Clean(r.City), Province = Clean(r.Province),
            EstimatedMembers = r.EstimatedMembers, PlanId = r.PlanId, Message = Clean(r.Message), SubmittedBy = userId,
        };
        db.LibraryApplications.Add(app);
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("library_application.submitted", "library_application", app.Id.ToString(), app.OrganisationName, ct: ct, actorOverride: userId);
        await NotifyOperationsAsync("New library application", $"{app.OrganisationName} ({app.City ?? app.Province ?? "no location"})", "/dashboard/operations/applications", ct);
        return (await LoadApplicationsAsync([app.Id], ct))[0];
    }

    public async Task<PagedResult<LibraryApplicationDto>> ApplicationsAsync(string? status, int page, int pageSize, CancellationToken ct = default)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 200);
        var q = db.LibraryApplications.AsNoTracking().AsQueryable();
        if (status == "open") q = q.Where(a => a.Status == ApplicationStatuses.Submitted || a.Status == ApplicationStatuses.UnderReview);
        else if (!string.IsNullOrWhiteSpace(status)) q = q.Where(a => a.Status == status);
        var total = await q.CountAsync(ct);
        var ids = await q.OrderByDescending(a => a.CreatedAt).Skip((page - 1) * pageSize).Take(pageSize).Select(a => a.Id).ToListAsync(ct);
        return new PagedResult<LibraryApplicationDto>(await LoadApplicationsAsync(ids, ct), total, page, pageSize);
    }

    public async Task<LibraryApplicationDto> ReviewApplicationAsync(Guid actorId, Guid id, ReviewApplicationRequest r, CancellationToken ct = default)
    {
        var app = await db.LibraryApplications.FirstOrDefaultAsync(a => a.Id == id, ct) ?? throw new NotFoundException("Application not found.");
        if (app.Status is ApplicationStatuses.Approved or ApplicationStatuses.Rejected or ApplicationStatuses.Withdrawn)
            throw new ConflictException("This application has already been decided.");
        var now = clock.GetUtcNow().UtcDateTime;
        app.Status = r.Decision;
        app.ReviewedBy = actorId;
        app.ReviewedAt = now;
        app.ReviewNotes = Clean(r.Notes);

        if (r.Decision == ApplicationStatuses.Approved)
        {
            if (await db.Libraries.AnyAsync(l => l.Name.ToLower() == app.OrganisationName.ToLower(), ct))
                throw new ConflictException("A library with this name already exists. Rename it in the application notes or link the existing record.");
            var lib = new Library
            {
                Name = app.OrganisationName, OrganisationType = app.OrganisationType, ContactPerson = app.ContactPerson, Email = app.Email,
                Phone = app.Phone, Address = app.Address, City = app.City, Province = app.Province, Country = app.Country, Status = LibraryStatus.Pending,
            };
            db.Libraries.Add(lib);
            app.LibraryId = lib.Id;
            await db.SaveChangesAsync(ct);
            await audit.LogAsync("library.created", "library", lib.Id.ToString(), $"{lib.Name} (from application)", lib.Id, ct);
            if (r.InviteContactAsAdmin) await invitations.InviteAsync(lib.Id, app.Email, InvitationService.AdminRoleName, actorId, ct);
        }
        else
        {
            await db.SaveChangesAsync(ct);
        }
        await audit.LogAsync($"library_application.{r.Decision}", "library_application", id.ToString(), app.OrganisationName, app.LibraryId, ct);
        if (app.SubmittedBy is { } submitter)
            await notifications.NotifyAsync(submitter, $"Library application {r.Decision.Replace('_', ' ')}", app.OrganisationName, "/dashboard", ct);
        return (await LoadApplicationsAsync([id], ct))[0];
    }

    // ------------------------------------------------------------------ libraries
    public async Task<PagedResult<AdminLibraryDto>> LibrariesAsync(string? search, string? status, int page, int pageSize, CancellationToken ct = default)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 200);
        var q = db.Libraries.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(status) && Enum.TryParse<LibraryStatus>(status, true, out var st)) q = q.Where(l => l.Status == st);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var t = search.Trim().ToLower();
            q = q.Where(l => l.Name.ToLower().Contains(t) || (l.City != null && l.City.ToLower().Contains(t)) || (l.Email != null && l.Email.ToLower().Contains(t)));
        }
        var total = await q.CountAsync(ct);
        var ids = await q.OrderBy(l => l.Name).Skip((page - 1) * pageSize).Take(pageSize).Select(l => l.Id).ToListAsync(ct);
        var libs = await LoadLibrariesAsync(ids, ct);
        return new PagedResult<AdminLibraryDto>(ids.Select(i => libs[i]).ToList(), total, page, pageSize);
    }

    public async Task<LibraryDetailDto> LibraryAsync(Guid id, CancellationToken ct = default)
    {
        var lib = await db.Libraries.AsNoTracking().FirstOrDefaultAsync(l => l.Id == id, ct) ?? throw new NotFoundException("Library not found.");
        var now = clock.GetUtcNow().UtcDateTime;
        var admins = await db.LibraryMembers.AsNoTracking().Where(m => m.LibraryId == id && m.Role == MemberRole.LibraryAdmin)
            .Select(m => new MemberDto(m.Id, m.UserId,
                (m.User.FirstName ?? "") + " " + (m.User.LastName ?? ""), m.User.Email, m.Role.ToString(), m.Status.ToString().ToLower(), m.CreatedAt, null))
            .ToListAsync(ct);
        var invites = (await db.LibraryInvitations.AsNoTracking().Where(i => i.LibraryId == id && i.Status == "pending")
            .OrderByDescending(i => i.CreatedAt).Take(50).ToListAsync(ct)).Select(i => InvitationService.ToDto(i, now)).ToList();
        var subIds = await db.Subscriptions.AsNoTracking().Where(s => s.LibraryId == id).OrderByDescending(s => s.CreatedAt).Select(s => s.Id).Take(50).ToListAsync(ct);
        var invoices = await db.Invoices.AsNoTracking().Where(i => i.LibraryId == id).OrderByDescending(i => i.CreatedAt).Take(50)
            .Select(i => new { i, Plan = db.Plans.Where(p => p.Id == i.PlanId).Select(p => p.Name).FirstOrDefault() }).ToListAsync(ct);
        var payments = await db.Payments.AsNoTracking().Where(p => p.LibraryId == id).OrderByDescending(p => p.CreatedAt).Take(50)
            .Select(p => new TransactionDto(p.Id, p.Reference, p.Purpose, p.Status.ToString().ToLower(), p.Amount, p.Currency, p.Provider,
                p.ProviderPaymentId, p.FailureReason, p.UserId, p.User != null ? p.User.Email : null, p.LibraryId, lib.Name, p.BookId, null, p.CreatedAt, p.PaidAt))
            .ToListAsync(ct);
        var tickets = await db.SupportTickets.AsNoTracking().Where(t => t.LibraryId == id).OrderByDescending(t => t.CreatedAt).Take(20)
            .Select(SupportService.ToTicketDto).ToListAsync(ct);

        return new LibraryDetailDto((await LoadLibrariesAsync([id], ct))[id], lib.Country, lib.OrganisationType, lib.ContactPerson,
            admins.Select(a => a with { Name = a.Name.Trim().Length > 0 ? a.Name.Trim() : a.Email.Split('@')[0] }).ToList(), invites,
            await LoadSubscriptionsAsync(subIds, ct),
            invoices.Select(x => BillingService.ToDto(x.i, lib.Name, null, x.Plan, now)).ToList(),
            payments, tickets, await libraryAdmin.ReportAsync(id, ct));
    }

    public async Task<AdminLibraryDto> CreateLibraryAsync(Guid actorId, CreateLibraryRequest r, CancellationToken ct = default)
    {
        var name = r.Name.Trim();
        if (await db.Libraries.AnyAsync(l => l.Name.ToLower() == name.ToLower(), ct)) throw new ConflictException("A library with this name already exists.");
        var lib = new Library { Name = name, Email = Clean(r.Email), Phone = Clean(r.Phone), Province = Clean(r.Province), City = Clean(r.City),
            Address = Clean(r.Address), Country = "South Africa", ContactPerson = Clean(string.Join(' ', new[] { r.AdminFirstName, r.AdminLastName }.Where(s => !string.IsNullOrWhiteSpace(s)))),
            Status = LibraryStatus.Pending };
        db.Libraries.Add(lib);
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("library.created", "library", lib.Id.ToString(), name, lib.Id, ct);
        if (!string.IsNullOrWhiteSpace(r.AdminEmail)) await invitations.InviteAsync(lib.Id, r.AdminEmail, InvitationService.AdminRoleName, actorId, ct);
        return (await LoadLibrariesAsync([lib.Id], ct))[lib.Id];
    }

    public async Task<AdminLibraryDto> UpdateLibraryAsync(Guid id, UpdateLibraryRequest r, CancellationToken ct = default)
    {
        var l = await db.Libraries.FirstOrDefaultAsync(x => x.Id == id, ct) ?? throw new NotFoundException("Library not found.");
        var name = r.Name.Trim();
        if (await db.Libraries.AnyAsync(x => x.Id != id && x.Name.ToLower() == name.ToLower(), ct)) throw new ConflictException("Another library already uses this name.");
        l.Name = name; l.Email = Clean(r.Email); l.Phone = Clean(r.Phone); l.Province = Clean(r.Province); l.City = Clean(r.City); l.Address = Clean(r.Address);
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("library.updated", "library", id.ToString(), l.Name, id, ct);
        return (await LoadLibrariesAsync([id], ct))[id];
    }

    public async Task<AdminLibraryDto> SetLibraryStatusAsync(Guid id, string status, CancellationToken ct = default)
    {
        if (!Enum.TryParse<LibraryStatus>(status, true, out var target)) throw new ValidationException("Invalid status.");
        var l = await db.Libraries.FirstOrDefaultAsync(x => x.Id == id, ct) ?? throw new NotFoundException("Library not found.");
        var previous = l.Status;
        l.Status = target;
        await db.SaveChangesAsync(ct);
        await audit.LogAsync($"library.{status}", "library", id.ToString(), $"{l.Name}: {previous} -> {target}", id, ct);
        return (await LoadLibrariesAsync([id], ct))[id];
    }

    public async Task<InvitationDto> InvitePrimaryAdminAsync(Guid actorId, Guid libraryId, string email, CancellationToken ct = default) =>
        await invitations.InviteAsync(libraryId, email, InvitationService.AdminRoleName, actorId, ct);

    public Task<InvitationDto> ResendInvitationAsync(Guid libraryId, Guid invitationId, CancellationToken ct = default) =>
        invitations.ResendAsync(libraryId, invitationId, ct);

    // ------------------------------------------------------------------ subscriptions
    public async Task<PagedResult<OpsSubscriptionDto>> SubscriptionsAsync(string? filter, Guid? libraryId, int page, int pageSize, CancellationToken ct = default)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 200);
        var today = clock.GetUtcNow().UtcDateTime.Date;
        var q = db.Subscriptions.AsNoTracking().Where(s => s.LibraryId != null);
        if (libraryId is { } lid) q = q.Where(s => s.LibraryId == lid);
        q = filter switch
        {
            "active" => q.Where(s => s.Status == SubscriptionStatus.Active && (s.EndDate == null || s.EndDate >= today)),
            "trial" => q.Where(s => s.Status == SubscriptionStatus.Trial && (s.EndDate == null || s.EndDate >= today)),
            "expiring" => q.Where(s => (s.Status == SubscriptionStatus.Active || s.Status == SubscriptionStatus.Trial) && s.EndDate >= today && s.EndDate <= today.AddDays(30)),
            "overdue" => q.Where(s => s.Status == SubscriptionStatus.PastDue || (s.Status == SubscriptionStatus.Active && s.EndDate < today)),
            "suspended" => q.Where(s => s.Status == SubscriptionStatus.Suspended),
            "ended" => q.Where(s => s.Status == SubscriptionStatus.Cancelled || s.Status == SubscriptionStatus.Expired),
            _ => q,
        };
        var total = await q.CountAsync(ct);
        var ids = await (filter == "expiring" ? q.OrderBy(s => s.EndDate) : q.OrderByDescending(s => s.CreatedAt))
            .Skip((page - 1) * pageSize).Take(pageSize).Select(s => s.Id).ToListAsync(ct);
        return new PagedResult<OpsSubscriptionDto>(await LoadSubscriptionsAsync(ids, ct), total, page, pageSize);
    }

    public async Task<OpsSubscriptionDto> StartTrialAsync(Guid actorId, Guid libraryId, StartTrialRequest r, CancellationToken ct = default)
    {
        var lib = await db.Libraries.FirstOrDefaultAsync(l => l.Id == libraryId, ct) ?? throw new NotFoundException("Library not found.");
        if (lib.Status is LibraryStatus.Rejected or LibraryStatus.Suspended) throw new ValidationException("This library cannot start a trial in its current status.");
        var plan = await db.Plans.AsNoTracking().FirstOrDefaultAsync(p => p.Id == r.PlanId && p.Type == PlanType.Library && p.IsActive, ct)
            ?? throw new NotFoundException("Library plan not found.");
        if (await db.Subscriptions.AnyAsync(s => s.LibraryId == libraryId, ct))
            throw new ValidationException("Trials are only available to libraries that have never had a subscription.");
        var days = r.Days ?? await TrialDaysAsync(ct);
        var today = clock.GetUtcNow().UtcDateTime.Date;
        var sub = new Subscription { LibraryId = libraryId, PlanId = plan.Id, Status = SubscriptionStatus.Trial, StartDate = Utc(today),
            EndDate = Utc(today.AddDays(days)), Provider = "trial", Notes = Clean(r.Notes), CreatedBy = actorId };
        sub.NextBillingDate = sub.EndDate;
        db.Subscriptions.Add(sub);
        if (lib.Status is LibraryStatus.Pending or LibraryStatus.Inactive) lib.Status = LibraryStatus.Active;
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("subscription.trial_started", "subscription", sub.Id.ToString(), $"{lib.Name}: {plan.Name} for {days} days", libraryId, ct);
        return (await LoadSubscriptionsAsync([sub.Id], ct))[0];
    }

    public async Task<OpsSubscriptionDto> ChangeSubscriptionStatusAsync(Guid actorId, Guid subscriptionId, ChangeSubscriptionStatusRequest r, CancellationToken ct = default)
    {
        var sub = await db.Subscriptions.FirstOrDefaultAsync(s => s.Id == subscriptionId && s.LibraryId != null, ct) ?? throw new NotFoundException("Subscription not found.");
        var now = clock.GetUtcNow().UtcDateTime;
        switch (r.Status)
        {
            case "suspended":
                if (sub.Status is not (SubscriptionStatus.Active or SubscriptionStatus.Trial or SubscriptionStatus.PastDue))
                    throw new ValidationException("Only active, trial or overdue subscriptions can be suspended.");
                sub.Status = SubscriptionStatus.Suspended;
                break;
            case "active":
                // Reinstating never creates paid time: only a suspended subscription whose paid period
                // (or trial) has not ended can be reinstated. Anything else needs a verified payment.
                if (sub.Status != SubscriptionStatus.Suspended) throw new ValidationException("Only suspended subscriptions can be reinstated. Renewals require a verified payment.");
                if (sub.EndDate is { } end && end.Date < now.Date) throw new ValidationException("The paid period has ended. Issue a renewal invoice instead.");
                var wasTrial = await db.Payments.AnyAsync(p => p.SubscriptionId == sub.Id && p.Status == PaymentStatus.Successful, ct) == false && sub.Provider == "trial";
                sub.Status = wasTrial ? SubscriptionStatus.Trial : SubscriptionStatus.Active;
                break;
            case "cancelled":
                if (sub.Status is SubscriptionStatus.Cancelled or SubscriptionStatus.Expired) throw new ValidationException("This subscription has already ended.");
                sub.Status = SubscriptionStatus.Cancelled;
                sub.CancelledAt = now;
                break;
        }
        sub.Notes = string.Join("\n", new[] { sub.Notes, $"{now:yyyy-MM-dd} {r.Status}: {r.Reason.Trim()}" }.Where(s => !string.IsNullOrWhiteSpace(s)));
        await db.SaveChangesAsync(ct);
        await audit.LogAsync($"subscription.{r.Status}", "subscription", subscriptionId.ToString(), r.Reason, sub.LibraryId, ct);
        return (await LoadSubscriptionsAsync([subscriptionId], ct))[0];
    }

    public async Task<OpsSubscriptionDto> ComplimentaryAsync(Guid actorId, Guid libraryId, ComplimentarySubscriptionRequest r, CancellationToken ct = default)
    {
        if (r.EndDate.Date <= r.StartDate.Date) throw new ValidationException("End date must be after the start date.");
        var lib = await db.Libraries.FirstOrDefaultAsync(x => x.Id == libraryId, ct) ?? throw new NotFoundException("Library not found.");
        var plan = await db.Plans.FirstOrDefaultAsync(p => p.Id == r.PlanId && p.Type == PlanType.Library, ct) ?? throw new NotFoundException("Library plan not found.");
        var now = clock.GetUtcNow().UtcDateTime;
        foreach (var s in await db.Subscriptions.Where(s => s.LibraryId == libraryId && (s.Status == SubscriptionStatus.Active || s.Status == SubscriptionStatus.Trial)).ToListAsync(ct))
        {
            s.Status = SubscriptionStatus.Cancelled;
            s.CancelledAt = now;
        }
        var sub = new Subscription { LibraryId = libraryId, PlanId = plan.Id, Status = SubscriptionStatus.Active, Provider = "complimentary",
            StartDate = Utc(r.StartDate.Date), EndDate = Utc(r.EndDate.Date), CreatedBy = actorId, Notes = $"Complimentary: {r.Reason.Trim()}" };
        db.Subscriptions.Add(sub);
        if (lib.Status is LibraryStatus.Pending or LibraryStatus.Inactive) lib.Status = LibraryStatus.Active;
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("subscription.complimentary_granted", "subscription", sub.Id.ToString(),
            $"{lib.Name}: {plan.Name} {r.StartDate:yyyy-MM-dd}..{r.EndDate:yyyy-MM-dd}. {r.Reason}", libraryId, ct);
        return (await LoadSubscriptionsAsync([sub.Id], ct))[0];
    }

    // ------------------------------------------------------------------ helpers
    private async Task<int> TrialDaysAsync(CancellationToken ct)
    {
        var raw = await db.PlatformSettings.AsNoTracking().Where(s => s.Key == "library_trial_days").Select(s => s.Value).FirstOrDefaultAsync(ct);
        return int.TryParse(raw?.Trim('"'), out var d) && d is > 0 and <= 90 ? d : 14;
    }

    internal async Task<Dictionary<Guid, AdminLibraryDto>> LoadLibrariesAsync(IReadOnlyCollection<Guid> ids, CancellationToken ct)
    {
        var today = clock.GetUtcNow().UtcDateTime.Date;
        var rows = await db.Libraries.AsNoTracking().Where(l => ids.Contains(l.Id))
            .Select(l => new
            {
                l.Id, l.Name, l.Email, l.Phone, l.Province, l.City, l.Address, l.Status, l.CreatedAt,
                Members = l.Members.Count(m => m.Status == UserStatus.Active),
                Sub = l.Subscriptions.Where(s => (s.Status == SubscriptionStatus.Active || s.Status == SubscriptionStatus.Trial) && (s.EndDate == null || s.EndDate >= today))
                    .OrderByDescending(s => s.EndDate)
                    .Select(s => new SubscriptionDto(s.Id, s.Plan.Name, s.Status.ToString().ToLower(), s.StartDate, s.EndDate, s.Plan.MaxUsers,
                        s.Plan.Price, s.Plan.Currency, s.Plan.BillingInterval.ToString().ToLower()))
                    .FirstOrDefault(),
            }).ToListAsync(ct);
        return rows.ToDictionary(l => l.Id, l => new AdminLibraryDto(l.Id, l.Name, l.Email, l.Phone, l.Province, l.City, l.Address,
            l.Status.ToString().ToLowerInvariant(), l.Members, l.Sub, l.CreatedAt));
    }

    private async Task<List<OpsSubscriptionDto>> LoadSubscriptionsAsync(IReadOnlyList<Guid> ids, CancellationToken ct)
    {
        var today = clock.GetUtcNow().UtcDateTime.Date;
        var rows = await db.Subscriptions.AsNoTracking().Where(s => ids.Contains(s.Id))
            .Select(s => new
            {
                s.Id, s.LibraryId, Library = s.Library != null ? s.Library.Name : "", s.PlanId, Plan = s.Plan.Name, s.Status, s.StartDate, s.EndDate,
                s.Provider, s.Plan.Price, s.Plan.Currency, s.Plan.BillingInterval, s.Plan.MaxUsers, s.Notes, s.CreatedAt,
                Members = db.LibraryMembers.Count(m => m.LibraryId == s.LibraryId && m.Status == UserStatus.Active),
            }).ToListAsync(ct);
        return ids.Select(id => rows.First(r => r.Id == id)).Select(s => new OpsSubscriptionDto(s.Id, s.LibraryId!.Value, s.Library, s.PlanId, s.Plan,
            s.Status.ToString().ToLowerInvariant(), s.StartDate, s.EndDate, s.EndDate is { } e ? (int)(e.Date - today).TotalDays : null,
            s.Provider, s.Price, s.Currency, s.BillingInterval.ToString().ToLowerInvariant(), s.MaxUsers, s.Members, s.Notes, s.CreatedAt)).ToList();
    }

    private async Task<List<LibraryApplicationDto>> LoadApplicationsAsync(IReadOnlyList<Guid> ids, CancellationToken ct)
    {
        var rows = await db.LibraryApplications.AsNoTracking().Where(a => ids.Contains(a.Id))
            .Select(a => new LibraryApplicationDto(a.Id, a.OrganisationName, a.OrganisationType, a.ContactPerson, a.Email, a.Phone, a.Address,
                a.City, a.Province, a.Country, a.EstimatedMembers, a.PlanId, db.Plans.Where(p => p.Id == a.PlanId).Select(p => p.Name).FirstOrDefault(),
                a.Message, a.Status, db.Users.Where(u => u.Id == a.ReviewedBy).Select(u => u.Email).FirstOrDefault(), a.ReviewedAt, a.ReviewNotes,
                a.LibraryId, a.CreatedAt))
            .ToListAsync(ct);
        return ids.Select(id => rows.First(r => r.Id == id)).ToList();
    }

    private async Task NotifyOperationsAsync(string title, string body, string link, CancellationToken ct)
    {
        var ops = await db.Users.AsNoTracking().Where(u => u.Role == UserRole.LibraryOperationsAdmin && u.Status == UserStatus.Active)
            .Select(u => u.Id).Take(50).ToListAsync(ct);
        foreach (var id in ops) await notifications.NotifyAsync(id, title, body, link, ct);
    }

    private static DateTime Utc(DateTime d) => DateTime.SpecifyKind(d, DateTimeKind.Utc);
    private static string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
}
