using AmagosoDL.Api.Data;
using AmagosoDL.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace AmagosoDL.Api.Services;

public enum AccessReason
{
    None,
    StaffPreview,
    Purchase,
    LibraryMembership,
}

public enum DenialReason
{
    None,
    UserNotFound,
    UserInactive,
    BookNotFound,
    BookNotPublished,
    NoEntitlement,
}

public sealed record BookAccessDecision(bool Allowed, AccessReason Reason, DenialReason Denial, Guid? LibraryId = null)
{
    public static BookAccessDecision Deny(DenialReason why) => new(false, AccessReason.None, why);
    public static BookAccessDecision Allow(AccessReason how, Guid? libraryId = null) => new(true, how, DenialReason.None, libraryId);
}

/// <summary>
/// The single source of truth for "may this user read this book?" (docs/AUDIT.md §5).
/// Every endpoint that serves book content must go through <see cref="CheckAsync"/>.
/// </summary>
public interface IBookAccessService
{
    Task<BookAccessDecision> CheckAsync(Guid userId, Guid bookId, CancellationToken ct = default);
    /// <summary>Ids of the given books the user can read (for "My Library" badges), without per-book queries.</summary>
    Task<HashSet<Guid>> ReadableBookIdsAsync(Guid userId, IReadOnlyCollection<Guid> bookIds, CancellationToken ct = default);
    /// <summary>The active library granting this user catalogue access, if any.</summary>
    Task<Guid?> ActiveLibraryAccessAsync(Guid userId, CancellationToken ct = default);
}

public class BookAccessService(AppDbContext db, TimeProvider clock) : IBookAccessService
{
    public async Task<BookAccessDecision> CheckAsync(Guid userId, Guid bookId, CancellationToken ct = default)
    {
        var user = await db.Users.AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new { u.Role, u.Status })
            .FirstOrDefaultAsync(ct);
        if (user is null) return BookAccessDecision.Deny(DenialReason.UserNotFound);
        if (user.Status != UserStatus.Active) return BookAccessDecision.Deny(DenialReason.UserInactive);

        var book = await db.Books.AsNoTracking()
            .Where(b => b.Id == bookId)
            .Select(b => new { b.Status, b.LibraryEligible })
            .FirstOrDefaultAsync(ct);
        if (book is null) return BookAccessDecision.Deny(DenialReason.BookNotFound);

        // Staff may preview drafts and archived titles for content management.
        if (user.Role.IsStaff()) return BookAccessDecision.Allow(AccessReason.StaffPreview);

        if (book.Status != BookStatus.Published) return BookAccessDecision.Deny(DenialReason.BookNotPublished);

        if (await HasActiveEntitlementAsync(userId, bookId, ct)) return BookAccessDecision.Allow(AccessReason.Purchase);

        // Library subscriptions cover only titles marked library-eligible.
        var libraryId = book.LibraryEligible ? await ActiveLibraryAccessAsync(userId, ct) : null;
        return libraryId is { } id
            ? BookAccessDecision.Allow(AccessReason.LibraryMembership, id)
            : BookAccessDecision.Deny(DenialReason.NoEntitlement);
    }

    public async Task<HashSet<Guid>> ReadableBookIdsAsync(Guid userId, IReadOnlyCollection<Guid> bookIds, CancellationToken ct = default)
    {
        if (bookIds.Count == 0) return [];
        var user = await db.Users.AsNoTracking().Where(u => u.Id == userId).Select(u => new { u.Role, u.Status }).FirstOrDefaultAsync(ct);
        if (user is null || user.Status != UserStatus.Active) return [];

        var books = db.Books.AsNoTracking().Where(b => bookIds.Contains(b.Id));
        if (user.Role.IsStaff()) return (await books.Select(b => b.Id).ToListAsync(ct)).ToHashSet();

        var published = books.Where(b => b.Status == BookStatus.Published);
        var now = clock.GetUtcNow().UtcDateTime;
        var viaLibrary = await ActiveLibraryAccessAsync(userId, ct) is not null
            ? await published.Where(b => b.LibraryEligible).Select(b => b.Id).ToListAsync(ct)
            : [];
        var owned = await db.BookEntitlements.AsNoTracking()
            .Where(e => e.UserId == userId && bookIds.Contains(e.BookId) && e.Status == EntitlementStatuses.Active
                        && e.RevokedAt == null && (e.ExpiresAt == null || e.ExpiresAt > now))
            .Select(e => e.BookId)
            .ToListAsync(ct);
        var publishedIds = await published.Select(b => b.Id).ToListAsync(ct);
        return owned.Intersect(publishedIds).Concat(viaLibrary).ToHashSet();
    }

    public async Task<Guid?> ActiveLibraryAccessAsync(Guid userId, CancellationToken ct = default)
    {
        // start_date/end_date are calendar dates: a subscription is valid through the whole of its end day.
        var today = clock.GetUtcNow().UtcDateTime.Date;
        return await db.LibraryMembers.AsNoTracking()
            .Where(m => m.UserId == userId
                        && m.Status == UserStatus.Active
                        && m.Library.Status == LibraryStatus.Active
                        && m.Library.Subscriptions.Any(s => (s.Status == SubscriptionStatus.Active || s.Status == SubscriptionStatus.Trial)
                                                            && (s.StartDate == null || s.StartDate <= today)
                                                            && (s.EndDate == null || s.EndDate >= today)))
            .OrderBy(m => m.CreatedAt)
            .Select(m => (Guid?)m.LibraryId)
            .FirstOrDefaultAsync(ct);
    }

    private Task<bool> HasActiveEntitlementAsync(Guid userId, Guid bookId, CancellationToken ct)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        return db.BookEntitlements.AsNoTracking().AnyAsync(e =>
            e.UserId == userId && e.BookId == bookId && e.Status == EntitlementStatuses.Active
            && e.RevokedAt == null && (e.ExpiresAt == null || e.ExpiresAt > now), ct);
    }
}

public static class AccessReasonNames
{
    /// <summary>Stable API string for how access was granted: "purchase", "library" or "staff".</summary>
    public static string? ToApi(this AccessReason reason) => reason switch
    {
        AccessReason.Purchase => "purchase",
        AccessReason.LibraryMembership => "library",
        AccessReason.StaffPreview => "staff",
        _ => null,
    };
}
