using AmagosoDL.Api.Common;
using AmagosoDL.Api.Data;
using AmagosoDL.Api.Domain;
using AmagosoDL.Api.DTOs;
using AmagosoDL.Api.Integrations;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace AmagosoDL.Api.Services;

public interface IReaderService
{
    Task<MeDto> GetMeAsync(Guid userId, IReadOnlyList<string> permissions, Guid? administeredLibraryId, CancellationToken ct = default);
    Task UpdateProfileAsync(Guid userId, UpdateProfileRequest request, CancellationToken ct = default);
    Task<IReadOnlyList<MyBookDto>> MyBooksAsync(Guid userId, CancellationToken ct = default);
    Task<IReadOnlyList<PurchaseDto>> PurchasesAsync(Guid userId, CancellationToken ct = default);
    Task<ReadSessionDto> OpenAsync(Guid userId, Guid bookId, CancellationToken ct = default);
    Task<ProgressDto?> GetProgressAsync(Guid userId, Guid bookId, CancellationToken ct = default);
    Task<ProgressDto> SaveProgressAsync(Guid userId, Guid bookId, SaveProgressRequest request, CancellationToken ct = default);
    Task<IReadOnlyList<BookmarkDto>> BookmarksAsync(Guid userId, Guid? bookId, CancellationToken ct = default);
    Task<BookmarkDto> AddBookmarkAsync(Guid userId, Guid bookId, CreateBookmarkRequest request, CancellationToken ct = default);
    Task DeleteBookmarkAsync(Guid userId, Guid bookmarkId, CancellationToken ct = default);
    Task<IReadOnlyList<HistoryDto>> HistoryAsync(Guid userId, CancellationToken ct = default);
    Task<IReadOnlyList<ReceiptDto>> ReceiptsAsync(Guid userId, CancellationToken ct = default);
    Task<ReceiptDto> ReceiptAsync(Guid userId, Guid paymentId, CancellationToken ct = default);
    Task<IReadOnlyList<BookSummaryDto>> RecommendationsAsync(Guid userId, int take, CancellationToken ct = default);
}

public class ReaderService(
    AppDbContext db,
    IBookAccessService access,
    IStorageService storage,
    IOptions<SupabaseOptions> supabase,
    TimeProvider clock) : IReaderService
{
    public async Task<MeDto> GetMeAsync(Guid userId, IReadOnlyList<string> permissions, Guid? administeredLibraryId, CancellationToken ct = default)
    {
        var u = await db.Users.AsNoTracking().FirstOrDefaultAsync(x => x.Id == userId, ct) ?? throw new NotFoundException("Account not found.");
        MyLibraryAccessDto? libraryAccess = null;
        if (await access.ActiveLibraryAccessAsync(userId, ct) is { } libraryId)
        {
            var today = clock.GetUtcNow().UtcDateTime.Date;
            var lib = await db.Libraries.AsNoTracking().Where(l => l.Id == libraryId)
                .Select(l => new
                {
                    l.Name,
                    EndsOn = l.Subscriptions.Where(s => (s.Status == SubscriptionStatus.Active || s.Status == SubscriptionStatus.Trial) && (s.EndDate == null || s.EndDate >= today))
                        .OrderByDescending(s => s.EndDate).Select(s => s.EndDate).FirstOrDefault(),
                })
                .FirstAsync(ct);
            libraryAccess = new MyLibraryAccessDto(libraryId, lib.Name, lib.EndsOn);
        }

        return new MeDto(u.Id, u.Email, u.FirstName, u.LastName, u.FullName, u.Phone, u.AvatarUrl, u.Role.ToApi(),
            u.Status.ToString().ToLowerInvariant(), permissions, libraryAccess, administeredLibraryId);
    }

    public async Task UpdateProfileAsync(Guid userId, UpdateProfileRequest r, CancellationToken ct = default)
    {
        var u = await db.Users.FirstOrDefaultAsync(x => x.Id == userId, ct) ?? throw new NotFoundException("Account not found.");
        u.FirstName = Clean(r.FirstName);
        u.LastName = Clean(r.LastName);
        u.Phone = Clean(r.Phone);
        await db.SaveChangesAsync(ct);
    }

    public async Task<IReadOnlyList<MyBookDto>> MyBooksAsync(Guid userId, CancellationToken ct = default)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var owned = await db.BookEntitlements.AsNoTracking()
            .Where(e => e.UserId == userId && e.Status == EntitlementStatuses.Active && e.RevokedAt == null
                        && (e.ExpiresAt == null || e.ExpiresAt > now) && e.Book.Status == BookStatus.Published)
            .Select(e => new { e.BookId, e.GrantedAt })
            .ToListAsync(ct);

        // Library members can read the whole catalogue, so "My Library" also lists titles they have started.
        var hasLibrary = await access.ActiveLibraryAccessAsync(userId, ct) is not null;
        var progress = await db.ReadingProgress.AsNoTracking().Where(p => p.UserId == userId).ToListAsync(ct);

        var ownedIds = owned.Select(o => o.BookId).ToList();
        var bookIds = ownedIds.ToHashSet();
        if (hasLibrary) bookIds.UnionWith(progress.Select(p => p.BookId));

        var books = await db.Books.AsNoTracking()
            .Where(b => bookIds.Contains(b.Id) && b.Status == BookStatus.Published && (b.LibraryEligible || ownedIds.Contains(b.Id)))
            .Select(CatalogueService.ToSummary)
            .ToListAsync(ct);

        return books.Select(b =>
            {
                var own = owned.FirstOrDefault(o => o.BookId == b.Id);
                var p = progress.FirstOrDefault(x => x.BookId == b.Id);
                return new MyBookDto(b, own is not null ? "purchase" : "library", own?.GrantedAt ?? p?.CreatedAt,
                    p?.ProgressPercentage ?? 0, p?.CurrentPage, p?.TotalPages, p?.LastReadAt);
            })
            .OrderByDescending(x => x.LastReadAt ?? x.AcquiredAt)
            .ToList();
    }

    public async Task<IReadOnlyList<PurchaseDto>> PurchasesAsync(Guid userId, CancellationToken ct = default) =>
        await db.Payments.AsNoTracking()
            .Where(p => p.UserId == userId && p.Purpose == PaymentPurposes.BookPurchase)
            .OrderByDescending(p => p.CreatedAt)
            .Select(p => new PurchaseDto(p.Id, p.Reference ?? "", p.BookId, p.Book != null ? p.Book.Title : null, p.Amount, p.Currency,
                p.Status.ToString().ToLower(), p.CreatedAt, p.PaidAt))
            .ToListAsync(ct);

    public async Task<ReadSessionDto> OpenAsync(Guid userId, Guid bookId, CancellationToken ct = default)
    {
        var decision = await access.CheckAsync(userId, bookId, ct);
        if (!decision.Allowed)
        {
            throw decision.Denial switch
            {
                DenialReason.BookNotFound or DenialReason.BookNotPublished => new NotFoundException("Book not found."),
                DenialReason.UserInactive or DenialReason.UserNotFound => new ForbiddenException("Your account is not active."),
                _ => new PaymentRequiredException(),
            };
        }

        var book = await db.Books.AsNoTracking().Where(b => b.Id == bookId).Select(b => new { b.Title, b.BookFilePath, b.FileFormat }).FirstAsync(ct);
        if (string.IsNullOrWhiteSpace(book.BookFilePath)) throw new NotFoundException("This book's file has not been uploaded yet.");

        var url = await storage.CreateSignedUrlAsync(book.BookFilePath, ct);
        var expires = clock.GetUtcNow().UtcDateTime.AddSeconds(supabase.Value.SignedUrlSeconds);

        db.ReadingHistory.Add(new ReadingHistory { UserId = userId, BookId = bookId, StartedAt = clock.GetUtcNow().UtcDateTime });
        await db.SaveChangesAsync(ct);

        var format = book.FileFormat ?? (book.BookFilePath.EndsWith(".epub", StringComparison.OrdinalIgnoreCase) ? "epub" : "pdf");
        return new ReadSessionDto(bookId, book.Title, url, expires, decision.Reason.ToApi() ?? "none", await GetProgressAsync(userId, bookId, ct), format);
    }

    public async Task<ProgressDto?> GetProgressAsync(Guid userId, Guid bookId, CancellationToken ct = default) =>
        await db.ReadingProgress.AsNoTracking().Where(p => p.UserId == userId && p.BookId == bookId)
            .Select(p => new ProgressDto(p.BookId, p.ProgressPercentage, p.CurrentPage, p.TotalPages, p.LastReadAt))
            .FirstOrDefaultAsync(ct);

    public async Task<ProgressDto> SaveProgressAsync(Guid userId, Guid bookId, SaveProgressRequest r, CancellationToken ct = default)
    {
        if (r.CurrentPage > r.TotalPages) throw new ValidationException("Current page cannot exceed total pages.");
        await RequireAccessAsync(userId, bookId, ct);

        var now = clock.GetUtcNow().UtcDateTime;
        var pct = Math.Round(r.CurrentPage * 100m / r.TotalPages, 2);
        var p = await db.ReadingProgress.FirstOrDefaultAsync(x => x.UserId == userId && x.BookId == bookId, ct);
        if (p is null)
        {
            p = new ReadingProgress { UserId = userId, BookId = bookId };
            db.ReadingProgress.Add(p);
        }
        p.CurrentPage = r.CurrentPage;
        p.TotalPages = r.TotalPages;
        p.ProgressPercentage = pct;
        p.LastReadAt = now;

        // Close out the latest open reading session for history/reporting.
        var session = await db.ReadingHistory.Where(h => h.UserId == userId && h.BookId == bookId && h.EndedAt == null)
            .OrderByDescending(h => h.StartedAt).FirstOrDefaultAsync(ct);
        if (session is not null)
        {
            session.DurationSeconds = Math.Max(session.DurationSeconds, (int)Math.Min((now - session.StartedAt).TotalSeconds, 6 * 3600));
            if (r.SecondsRead is { } secs) session.DurationSeconds = Math.Max(session.DurationSeconds, secs);
            session.Completed = r.CurrentPage >= r.TotalPages;
            if (session.Completed) session.EndedAt = now;
        }

        await db.SaveChangesAsync(ct);
        return new ProgressDto(bookId, p.ProgressPercentage, p.CurrentPage, p.TotalPages, p.LastReadAt);
    }

    public async Task<IReadOnlyList<BookmarkDto>> BookmarksAsync(Guid userId, Guid? bookId, CancellationToken ct = default)
    {
        var q = db.Bookmarks.AsNoTracking().Where(b => b.UserId == userId);
        if (bookId is { } id) q = q.Where(b => b.BookId == id);
        return await q.OrderByDescending(b => b.CreatedAt)
            .Select(b => new BookmarkDto(b.Id, b.BookId, b.Book.Title, b.PageNumber, b.Note, b.CreatedAt))
            .ToListAsync(ct);
    }

    public async Task<BookmarkDto> AddBookmarkAsync(Guid userId, Guid bookId, CreateBookmarkRequest r, CancellationToken ct = default)
    {
        await RequireAccessAsync(userId, bookId, ct);
        var existing = await db.Bookmarks.FirstOrDefaultAsync(b => b.UserId == userId && b.BookId == bookId && b.PageNumber == r.PageNumber, ct);
        if (existing is null)
        {
            existing = new Bookmark { UserId = userId, BookId = bookId, PageNumber = r.PageNumber, Note = Clean(r.Note) };
            db.Bookmarks.Add(existing);
        }
        else
        {
            existing.Note = Clean(r.Note);
        }
        await db.SaveChangesAsync(ct);
        var title = await db.Books.AsNoTracking().Where(b => b.Id == bookId).Select(b => b.Title).FirstAsync(ct);
        return new BookmarkDto(existing.Id, bookId, title, existing.PageNumber, existing.Note, existing.CreatedAt);
    }

    public async Task DeleteBookmarkAsync(Guid userId, Guid bookmarkId, CancellationToken ct = default)
    {
        var b = await db.Bookmarks.FirstOrDefaultAsync(x => x.Id == bookmarkId && x.UserId == userId, ct) ?? throw new NotFoundException("Bookmark not found.");
        db.Bookmarks.Remove(b);
        await db.SaveChangesAsync(ct);
    }

    public async Task<IReadOnlyList<HistoryDto>> HistoryAsync(Guid userId, CancellationToken ct = default) =>
        await db.ReadingHistory.AsNoTracking().Where(h => h.UserId == userId)
            .OrderByDescending(h => h.StartedAt).Take(100)
            .Select(h => new HistoryDto(h.Id, h.BookId, h.Book.Title, h.Book.CoverUrl, h.StartedAt, h.EndedAt, h.DurationSeconds, h.Completed))
            .ToListAsync(ct);

    /// <summary>Receipts for the caller's own successful (or refunded) payments only.</summary>
    public async Task<IReadOnlyList<ReceiptDto>> ReceiptsAsync(Guid userId, CancellationToken ct = default)
    {
        var ids = await db.Payments.AsNoTracking()
            .Where(p => p.UserId == userId && (p.Status == PaymentStatus.Successful || p.Status == PaymentStatus.Refunded))
            .OrderByDescending(p => p.PaidAt).Select(p => p.Id).Take(200).ToListAsync(ct);
        return await LoadReceiptsAsync(ids, ct);
    }

    public async Task<ReceiptDto> ReceiptAsync(Guid userId, Guid paymentId, CancellationToken ct = default)
    {
        var owns = await db.Payments.AsNoTracking().AnyAsync(p => p.Id == paymentId && p.UserId == userId
            && (p.Status == PaymentStatus.Successful || p.Status == PaymentStatus.Refunded), ct);
        if (!owns) throw new NotFoundException("Receipt not found.");
        return (await LoadReceiptsAsync([paymentId], ct))[0];
    }

    private async Task<List<ReceiptDto>> LoadReceiptsAsync(IReadOnlyList<Guid> ids, CancellationToken ct)
    {
        var rows = await db.Payments.AsNoTracking().Where(p => ids.Contains(p.Id))
            .Select(p => new
            {
                p.Id, p.Reference, p.Purpose, p.Amount, p.Currency, p.Status, p.Provider, p.PaidAt, p.CreatedAt,
                Book = p.Book != null ? p.Book.Title : null,
                Library = p.Library != null ? p.Library.Name : null,
                Plan = db.Plans.Where(x => x.Id == p.PlanId).Select(x => x.Name).FirstOrDefault(),
                Invoice = db.Invoices.Where(i => i.PaymentId == p.Id).Select(i => i.InvoiceNumber).FirstOrDefault(),
                Payer = p.User != null ? new { p.User.FirstName, p.User.LastName, p.User.Email } : null,
            }).ToListAsync(ct);
        return ids.Select(id => rows.First(r => r.Id == id)).Select(r => new ReceiptDto(r.Id, r.Reference ?? "", r.Invoice,
            r.Purpose == PaymentPurposes.BookPurchase ? $"Book: {r.Book}" : $"Library subscription: {r.Plan}",
            r.Amount, r.Currency, r.Status.ToString().ToLowerInvariant(), r.Provider, r.PaidAt, r.CreatedAt,
            r.Payer is null ? "" : $"{string.Join(' ', new[] { r.Payer.FirstName, r.Payer.LastName }.Where(s => !string.IsNullOrWhiteSpace(s)))} <{r.Payer.Email}>".Trim(),
            r.Library)).ToList();
    }

    /// <summary>Published titles in the genres and languages the reader reads most, excluding ones they already have; falls back to featured.</summary>
    public async Task<IReadOnlyList<BookSummaryDto>> RecommendationsAsync(Guid userId, int take, CancellationToken ct = default)
    {
        take = Math.Clamp(take, 1, 24);
        var read = await db.ReadingProgress.AsNoTracking().Where(p => p.UserId == userId).Select(p => p.BookId).ToListAsync(ct);
        var owned = await db.BookEntitlements.AsNoTracking().Where(e => e.UserId == userId && e.Status == EntitlementStatuses.Active).Select(e => e.BookId).ToListAsync(ct);
        var seen = read.Concat(owned).ToHashSet();
        var genres = await db.Books.AsNoTracking().Where(b => seen.Contains(b.Id) && b.GenreId != null)
            .GroupBy(b => b.GenreId).OrderByDescending(g => g.Count()).Select(g => g.Key).Take(3).ToListAsync(ct);
        var languages = await db.Books.AsNoTracking().Where(b => seen.Contains(b.Id) && b.LanguageId != null)
            .GroupBy(b => b.LanguageId).OrderByDescending(g => g.Count()).Select(g => g.Key).Take(2).ToListAsync(ct);
        var pool = db.Books.AsNoTracking().Where(b => b.Status == BookStatus.Published && !seen.Contains(b.Id));
        var picks = genres.Count + languages.Count == 0 ? [] : await pool
            .Where(b => genres.Contains(b.GenreId) || languages.Contains(b.LanguageId))
            .OrderByDescending(b => genres.Contains(b.GenreId) && languages.Contains(b.LanguageId)).ThenByDescending(b => b.PublishedAt)
            .Take(take).Select(CatalogueService.ToSummary).ToListAsync(ct);
        if (picks.Count < take)
        {
            var have = picks.Select(p => p.Id).ToList();
            picks.AddRange(await pool.Where(b => !have.Contains(b.Id)).OrderByDescending(b => b.IsFeatured).ThenByDescending(b => b.PublishedAt)
                .Take(take - picks.Count).Select(CatalogueService.ToSummary).ToListAsync(ct));
        }
        return picks;
    }

    private async Task RequireAccessAsync(Guid userId, Guid bookId, CancellationToken ct)
    {
        var d = await access.CheckAsync(userId, bookId, ct);
        if (!d.Allowed) throw d.Denial is DenialReason.BookNotFound or DenialReason.BookNotPublished ? new NotFoundException("Book not found.") : new PaymentRequiredException();
    }

    private static string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
}
