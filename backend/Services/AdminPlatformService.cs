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
        // Only a super admin may suspend employees; nobody may suspend a super admin through this endpoint.
        if (user.Role == UserRole.SuperAdmin) throw new ForbiddenException("Super administrator accounts cannot be suspended here.");
        if (user.Role.IsEmployee() && actorRole != UserRole.SuperAdmin) throw new ForbiddenException("Only a super administrator can change Amagoso employee accounts.");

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
            u.Role == UserRole.SuperAdmin ? Permissions.All
                : perms.Where(p => p.UserId == u.Id && Permissions.GrantableTo(u.Role).Contains(p.Permission)).Select(p => p.Permission).ToList()));
    }

    // Library management lives in OperationsService (Library Operations role).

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

        // Group and order in SQL on plain columns, then build the DTOs (PostgreSQL can't order by a DTO member).
        var topRows = await db.ReadingHistory.AsNoTracking().Where(h => h.StartedAt >= since30)
            .GroupBy(h => h.BookId).Select(g => new { BookId = g.Key, Sessions = g.Count() })
            .OrderByDescending(x => x.Sessions).Take(10).ToListAsync(ct);
        var topIds = topRows.Select(r => r.BookId).ToList();
        var titles = await db.Books.AsNoTracking().Where(b => topIds.Contains(b.Id)).ToDictionaryAsync(b => b.Id, b => b.Title, ct);
        var top = topRows.Select(r => new TopBookDto(r.BookId, titles.GetValueOrDefault(r.BookId) ?? "Removed book", r.Sessions)).ToList();

        return new PlatformReportDto(
            await db.Books.CountAsync(ct),
            await db.Books.CountAsync(b => b.Status == BookStatus.Published, ct),
            await db.Books.CountAsync(b => b.Status == BookStatus.Draft, ct),
            await db.Users.CountAsync(ct),
            await db.Users.CountAsync(u => u.Role == UserRole.IndividualUser, ct),
            await db.Libraries.CountAsync(l => l.Status == LibraryStatus.Active, ct),
            await db.Subscriptions.CountAsync(s => (s.Status == SubscriptionStatus.Active || s.Status == SubscriptionStatus.Trial) && (s.EndDate == null || s.EndDate >= today), ct),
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
                a.LibraryId, a.Action, a.ResourceType, a.ResourceId.HasValue ? a.ResourceId.Value.ToString() : null, a.Description, a.CreatedAt))
            .ToListAsync(ct);
        return new PagedResult<AuditLogDto>(items, total, page, pageSize);
    }

    private static string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
}
