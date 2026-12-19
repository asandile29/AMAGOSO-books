using AmagosoDL.Api.Common;
using AmagosoDL.Api.Data;
using AmagosoDL.Api.Domain;
using AmagosoDL.Api.DTOs;
using AmagosoDL.Api.Integrations;
using Microsoft.EntityFrameworkCore;

namespace AmagosoDL.Api.Services;

public interface IAdminPlatformService
{
    Task<PagedResult<AdminUserDto>> UsersAsync(string? search, string? role, string? status, int page, int pageSize, CancellationToken ct = default);
    Task<AdminUserDto> GetUserAsync(Guid id, CancellationToken ct = default);
    Task SetUserStatusAsync(Guid actorId, UserRole actorRole, Guid userId, string status, CancellationToken ct = default);

    Task<PagedResult<AdminLibraryDto>> LibrariesAsync(string? search, string? status, int page, int pageSize, CancellationToken ct = default);
    Task<AdminLibraryDto> CreateLibraryAsync(Guid actorId, CreateLibraryRequest request, CancellationToken ct = default);
    Task<AdminLibraryDto> UpdateLibraryAsync(Guid id, UpdateLibraryRequest request, CancellationToken ct = default);
    Task<AdminLibraryDto> SetLibraryStatusAsync(Guid id, string status, CancellationToken ct = default);
    Task<AdminLibraryDto> GrantSubscriptionAsync(Guid id, GrantSubscriptionRequest request, CancellationToken ct = default);
    Task<MemberDto> AssignLibraryAdminAsync(Guid libraryId, InviteMemberRequest request, CancellationToken ct = default);

    Task<PagedResult<TransactionDto>> TransactionsAsync(TransactionQuery query, CancellationToken ct = default);
    Task<PlatformReportDto> ReportAsync(CancellationToken ct = default);
    Task<PagedResult<AuditLogDto>> AuditAsync(string? action, Guid? userId, int page, int pageSize, CancellationToken ct = default);
}

public class AdminPlatformService(AppDbContext db, ISupabaseAuthAdmin authAdmin, IAuditService audit, TimeProvider clock) : IAdminPlatformService
{
    // ------------------------------------------------------------ users
    public async Task<PagedResult<AdminUserDto>> UsersAsync(string? search, string? role, string? status, int page, int pageSize, CancellationToken ct = default)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 200);
        var q = db.Users.AsNoTracking().AsQueryable();
        if (RoleNames.TryParseApi(role, out var r)) q = q.Where(u => u.Role == r);
        if (!string.IsNullOrWhiteSpace(status) && Enum.TryParse<UserStatus>(status, true, out var st)) q = q.Where(u => u.Status == st);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            q = q.Where(u => u.Email.ToLower().Contains(term) || (u.FirstName != null && u.FirstName.ToLower().Contains(term)) || (u.LastName != null && u.LastName.ToLower().Contains(term)));
        }
        var total = await q.CountAsync(ct);
        var ids = await q.OrderByDescending(u => u.CreatedAt).Skip((page - 1) * pageSize).Take(pageSize).Select(u => u.Id).ToListAsync(ct);
        var users = await LoadUsersAsync(ids, ct);
        return new PagedResult<AdminUserDto>(ids.Select(i => users[i]).ToList(), total, page, pageSize);
    }

    public async Task<AdminUserDto> GetUserAsync(Guid id, CancellationToken ct = default) =>
        (await LoadUsersAsync([id], ct)).GetValueOrDefault(id) ?? throw new NotFoundException("User not found.");

    public async Task SetUserStatusAsync(Guid actorId, UserRole actorRole, Guid userId, string status, CancellationToken ct = default)
    {
        if (!Enum.TryParse<UserStatus>(status, true, out var target) || target is UserStatus.Pending) throw new ValidationException("Invalid status.");
        if (userId == actorId) throw new ValidationException("You cannot change your own account status.");
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct) ?? throw new NotFoundException("User not found.");
        // Only a super admin may suspend staff; nobody may suspend a super admin through this endpoint.
        if (user.Role == UserRole.SuperAdmin) throw new ForbiddenException("Super administrator accounts cannot be suspended here.");
        if (user.Role == UserRole.AmagosoStaff && actorRole != UserRole.SuperAdmin) throw new ForbiddenException("Only a super administrator can change staff accounts.");

        user.Status = target;
        await db.SaveChangesAsync(ct);
        // Also block sign-in at Supabase so existing refresh tokens stop working.
        try { await authAdmin.SetBannedAsync(userId, target != UserStatus.Active, ct); }
        catch (ServiceUnavailableException) { /* profile status alone still blocks the API */ }
        await audit.LogAsync($"user.{status}", "user", userId.ToString(), user.Email, ct: ct);
    }

    private async Task<Dictionary<Guid, AdminUserDto>> LoadUsersAsync(IReadOnlyCollection<Guid> ids, CancellationToken ct)
    {
        var users = await db.Users.AsNoTracking().Where(u => ids.Contains(u.Id))
            .Select(u => new
            {
                u.Id, u.Email, u.FirstName, u.LastName, u.Role, u.Status, u.Phone, u.CreatedAt,
                Memberships = u.Memberships.Select(m => new UserMembershipDto(m.LibraryId, m.Library.Name, m.Role.ToString(), m.Status.ToString().ToLower())).ToList(),
            }).ToListAsync(ct);
        var perms = await db.StaffPermissions.AsNoTracking().Where(p => ids.Contains(p.UserId)).ToListAsync(ct);
        return users.ToDictionary(u => u.Id, u => new AdminUserDto(u.Id, u.Email,
            string.Join(' ', new[] { u.FirstName, u.LastName }.Where(s => !string.IsNullOrWhiteSpace(s))) is { Length: > 0 } n ? n : u.Email.Split('@')[0],
            u.Role.ToApi(), u.Status.ToString().ToLowerInvariant(), u.Phone, u.CreatedAt, u.Memberships,
            u.Role == UserRole.SuperAdmin ? Permissions.All : perms.Where(p => p.UserId == u.Id).Select(p => p.Permission).ToList()));
    }

    // ------------------------------------------------------------ libraries
    public async Task<PagedResult<AdminLibraryDto>> LibrariesAsync(string? search, string? status, int page, int pageSize, CancellationToken ct = default)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 200);
        var q = db.Libraries.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(status) && Enum.TryParse<LibraryStatus>(status, true, out var st)) q = q.Where(l => l.Status == st);
        if (!string.IsNullOrWhiteSpace(search)) { var t = search.Trim().ToLower(); q = q.Where(l => l.Name.ToLower().Contains(t) || (l.City != null && l.City.ToLower().Contains(t))); }
        var total = await q.CountAsync(ct);
        var ids = await q.OrderBy(l => l.Name).Skip((page - 1) * pageSize).Take(pageSize).Select(l => l.Id).ToListAsync(ct);
        var libs = await LoadLibrariesAsync(ids, ct);
        return new PagedResult<AdminLibraryDto>(ids.Select(i => libs[i]).ToList(), total, page, pageSize);
    }

    public async Task<AdminLibraryDto> CreateLibraryAsync(Guid actorId, CreateLibraryRequest r, CancellationToken ct = default)
    {
        var name = r.Name.Trim();
        if (await db.Libraries.AnyAsync(l => l.Name.ToLower() == name.ToLower(), ct)) throw new ConflictException("A library with this name already exists.");
        var lib = new Library { Name = name, Email = Clean(r.Email), Phone = Clean(r.Phone), Province = Clean(r.Province), City = Clean(r.City), Address = Clean(r.Address), Status = LibraryStatus.Pending };
        db.Libraries.Add(lib);
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("library.created", "library", lib.Id.ToString(), name, lib.Id, ct);
        if (!string.IsNullOrWhiteSpace(r.AdminEmail))
            await AssignLibraryAdminAsync(lib.Id, new InviteMemberRequest(r.AdminEmail, r.AdminFirstName, r.AdminLastName), ct);
        return (await LoadLibrariesAsync([lib.Id], ct))[lib.Id];
    }

    public async Task<AdminLibraryDto> UpdateLibraryAsync(Guid id, UpdateLibraryRequest r, CancellationToken ct = default)
    {
        var l = await db.Libraries.FirstOrDefaultAsync(x => x.Id == id, ct) ?? throw new NotFoundException("Library not found.");
        l.Name = r.Name.Trim(); l.Email = Clean(r.Email); l.Phone = Clean(r.Phone); l.Province = Clean(r.Province); l.City = Clean(r.City); l.Address = Clean(r.Address);
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("library.updated", "library", id.ToString(), l.Name, id, ct);
        return (await LoadLibrariesAsync([id], ct))[id];
    }

    public async Task<AdminLibraryDto> SetLibraryStatusAsync(Guid id, string status, CancellationToken ct = default)
    {
        if (!Enum.TryParse<LibraryStatus>(status, true, out var target)) throw new ValidationException("Invalid status.");
        var l = await db.Libraries.FirstOrDefaultAsync(x => x.Id == id, ct) ?? throw new NotFoundException("Library not found.");
        l.Status = target;
        await db.SaveChangesAsync(ct);
        await audit.LogAsync($"library.{status}", "library", id.ToString(), l.Name, id, ct);
        return (await LoadLibrariesAsync([id], ct))[id];
    }

    /// <summary>Offline / invoiced subscriptions recorded by staff (no online payment).</summary>
    public async Task<AdminLibraryDto> GrantSubscriptionAsync(Guid id, GrantSubscriptionRequest r, CancellationToken ct = default)
    {
        if (r.EndDate.Date < r.StartDate.Date) throw new ValidationException("End date must be after the start date.");
        var lib = await db.Libraries.FirstOrDefaultAsync(x => x.Id == id, ct) ?? throw new NotFoundException("Library not found.");
        var plan = await db.Plans.FirstOrDefaultAsync(p => p.Id == r.PlanId && p.Type == PlanType.Library, ct) ?? throw new NotFoundException("Library plan not found.");
        foreach (var s in await db.Subscriptions.Where(s => s.LibraryId == id && s.Status == SubscriptionStatus.Active).ToListAsync(ct))
            s.Status = SubscriptionStatus.Cancelled;
        db.Subscriptions.Add(new Subscription { LibraryId = id, PlanId = plan.Id, Status = SubscriptionStatus.Active,
            StartDate = DateTime.SpecifyKind(r.StartDate.Date, DateTimeKind.Utc), EndDate = DateTime.SpecifyKind(r.EndDate.Date, DateTimeKind.Utc), Provider = "manual" });
        if (lib.Status is LibraryStatus.Pending or LibraryStatus.Inactive) lib.Status = LibraryStatus.Active;
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("library.subscription_granted", "library", id.ToString(), $"{plan.Name} {r.StartDate:yyyy-MM-dd}..{r.EndDate:yyyy-MM-dd}", id, ct);
        return (await LoadLibrariesAsync([id], ct))[id];
    }

    public async Task<MemberDto> AssignLibraryAdminAsync(Guid libraryId, InviteMemberRequest r, CancellationToken ct = default)
    {
        var lib = await db.Libraries.AsNoTracking().FirstOrDefaultAsync(l => l.Id == libraryId, ct) ?? throw new NotFoundException("Library not found.");
        var email = r.Email.Trim().ToLowerInvariant();
        var user = await db.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == email, ct);
        if (user is null)
        {
            var authId = await authAdmin.InviteUserAsync(email, new Dictionary<string, string?> { ["first_name"] = r.FirstName, ["last_name"] = r.LastName }, ct);
            user = await db.Users.FirstOrDefaultAsync(u => u.Id == authId, ct);
            if (user is null)
            {
                user = new AppUser { Id = authId, Email = email, FirstName = r.FirstName?.Trim(), LastName = r.LastName?.Trim(), Status = UserStatus.Active };
                db.Users.Add(user);
            }
        }
        if (user.Role.IsStaff()) throw new ValidationException("Amagoso staff cannot be library administrators.");
        user.Role = UserRole.LibraryAdmin;

        var m = await db.LibraryMembers.FirstOrDefaultAsync(x => x.LibraryId == libraryId && x.UserId == user.Id, ct);
        if (m is null) { m = new LibraryMember { LibraryId = libraryId, UserId = user.Id }; db.LibraryMembers.Add(m); }
        m.Role = MemberRole.LibraryAdmin;
        m.Status = UserStatus.Active;
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("library.admin_assigned", "library_member", m.Id.ToString(), email, libraryId, ct);
        return new MemberDto(m.Id, user.Id, user.FullName, user.Email, m.Role.ToString(), "active", m.CreatedAt, null);
    }

    private async Task<Dictionary<Guid, AdminLibraryDto>> LoadLibrariesAsync(IReadOnlyCollection<Guid> ids, CancellationToken ct)
    {
        var today = clock.GetUtcNow().UtcDateTime.Date;
        var rows = await db.Libraries.AsNoTracking().Where(l => ids.Contains(l.Id))
            .Select(l => new
            {
                l.Id, l.Name, l.Email, l.Phone, l.Province, l.City, l.Address, l.Status, l.CreatedAt,
                Members = l.Members.Count(m => m.Status == UserStatus.Active),
                Sub = l.Subscriptions.Where(s => s.Status == SubscriptionStatus.Active && (s.EndDate == null || s.EndDate >= today))
                    .OrderByDescending(s => s.EndDate)
                    .Select(s => new SubscriptionDto(s.Id, s.Plan.Name, s.Status.ToString().ToLower(), s.StartDate, s.EndDate, s.Plan.MaxUsers,
                        s.Plan.Price, s.Plan.Currency, s.Plan.BillingInterval.ToString().ToLower()))
                    .FirstOrDefault(),
            }).ToListAsync(ct);
        return rows.ToDictionary(l => l.Id, l => new AdminLibraryDto(l.Id, l.Name, l.Email, l.Phone, l.Province, l.City, l.Address,
            l.Status.ToString().ToLowerInvariant(), l.Members, l.Sub, l.CreatedAt));
    }

    // ------------------------------------------------------------ transactions, reports, audit
    public async Task<PagedResult<TransactionDto>> TransactionsAsync(TransactionQuery tq, CancellationToken ct = default)
    {
        var page = Math.Max(tq.Page, 1);
        var size = Math.Clamp(tq.PageSize, 1, 200);
        var q = db.Payments.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(tq.Status) && Enum.TryParse<PaymentStatus>(tq.Status, true, out var st)) q = q.Where(p => p.Status == st);
        if (!string.IsNullOrWhiteSpace(tq.Purpose)) q = q.Where(p => p.Purpose == tq.Purpose);
        if (tq.From is { } from) q = q.Where(p => p.CreatedAt >= DateTime.SpecifyKind(from, DateTimeKind.Utc));
        if (tq.To is { } to) q = q.Where(p => p.CreatedAt < DateTime.SpecifyKind(to.AddDays(1), DateTimeKind.Utc));
        if (!string.IsNullOrWhiteSpace(tq.Search))
        {
            var t = tq.Search.Trim().ToLower();
            q = q.Where(p => (p.Reference != null && p.Reference.ToLower().Contains(t)) || (p.ProviderPaymentId != null && p.ProviderPaymentId.ToLower().Contains(t))
                             || (p.User != null && p.User.Email.ToLower().Contains(t)));
        }
        var total = await q.CountAsync(ct);
        var items = await q.OrderByDescending(p => p.CreatedAt).Skip((page - 1) * size).Take(size)
            .Select(p => new TransactionDto(p.Id, p.Reference, p.Purpose, p.Status.ToString().ToLower(), p.Amount, p.Currency, p.Provider,
                p.ProviderPaymentId, p.FailureReason, p.UserId, p.User != null ? p.User.Email : null, p.LibraryId,
                p.Library != null ? p.Library.Name : null, p.BookId, p.Book != null ? p.Book.Title : null, p.CreatedAt, p.PaidAt))
            .ToListAsync(ct);
        return new PagedResult<TransactionDto>(items, total, page, size);
    }

    public async Task<PlatformReportDto> ReportAsync(CancellationToken ct = default)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var since30 = now.AddDays(-30);
        var since12m = new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc).AddMonths(-11);
        var today = now.Date;
        var paid = db.Payments.AsNoTracking().Where(p => p.Status == PaymentStatus.Successful);

        var monthly = await paid.Where(p => p.PaidAt >= since12m)
            .GroupBy(p => new { p.PaidAt!.Value.Year, p.PaidAt!.Value.Month })
            .Select(g => new
            {
                g.Key.Year, g.Key.Month,
                Books = g.Where(p => p.Purpose == PaymentPurposes.BookPurchase).Sum(p => (decimal?)p.Amount) ?? 0,
                Subs = g.Where(p => p.Purpose == PaymentPurposes.LibrarySubscription).Sum(p => (decimal?)p.Amount) ?? 0,
            }).ToListAsync(ct);
        var series = Enumerable.Range(0, 12).Select(i => since12m.AddMonths(i)).Select(m =>
        {
            var row = monthly.FirstOrDefault(x => x.Year == m.Year && x.Month == m.Month);
            return new RevenuePointDto(m.ToString("yyyy-MM"), row?.Books ?? 0, row?.Subs ?? 0);
        }).ToList();

        var top = await db.ReadingHistory.AsNoTracking().Where(h => h.StartedAt >= since30)
            .GroupBy(h => new { h.BookId, h.Book.Title }).Select(g => new TopBookDto(g.Key.BookId, g.Key.Title, g.Count()))
            .OrderByDescending(x => x.Sessions).Take(10).ToListAsync(ct);

        return new PlatformReportDto(
            await db.Books.CountAsync(ct),
            await db.Books.CountAsync(b => b.Status == BookStatus.Published, ct),
            await db.Books.CountAsync(b => b.Status == BookStatus.Draft, ct),
            await db.Users.CountAsync(ct),
            await db.Users.CountAsync(u => u.Role == UserRole.IndividualUser, ct),
            await db.Libraries.CountAsync(l => l.Status == LibraryStatus.Active, ct),
            await db.Subscriptions.CountAsync(s => s.Status == SubscriptionStatus.Active && (s.EndDate == null || s.EndDate >= today), ct),
            await paid.CountAsync(p => p.Purpose == PaymentPurposes.BookPurchase && p.PaidAt >= since30, ct),
            await paid.Where(p => p.PaidAt >= since30).SumAsync(p => (decimal?)p.Amount, ct) ?? 0,
            await paid.SumAsync(p => (decimal?)p.Amount, ct) ?? 0,
            await db.ReadingHistory.CountAsync(h => h.StartedAt >= since30, ct),
            top, series);
    }

    public async Task<PagedResult<AuditLogDto>> AuditAsync(string? action, Guid? userId, int page, int pageSize, CancellationToken ct = default)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 200);
        var q = db.AuditLogs.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(action)) q = q.Where(a => a.Action.StartsWith(action));
        if (userId is { } uid) q = q.Where(a => a.UserId == uid);
        var total = await q.CountAsync(ct);
        var items = await q.OrderByDescending(a => a.CreatedAt).Skip((page - 1) * pageSize).Take(pageSize)
            .Select(a => new AuditLogDto(a.Id, a.UserId, db.Users.Where(u => u.Id == a.UserId).Select(u => u.Email).FirstOrDefault(),
                a.LibraryId, a.Action, a.ResourceType, a.ResourceId, a.Description, a.CreatedAt))
            .ToListAsync(ct);
        return new PagedResult<AuditLogDto>(items, total, page, pageSize);
    }

    private static string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
}
