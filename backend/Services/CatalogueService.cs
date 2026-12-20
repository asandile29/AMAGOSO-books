using System.Linq.Expressions;
using AmagosoDL.Api.Common;
using AmagosoDL.Api.Data;
using AmagosoDL.Api.Domain;
using AmagosoDL.Api.DTOs;
using Microsoft.EntityFrameworkCore;

namespace AmagosoDL.Api.Services;

public interface ICatalogueService
{
    Task<PagedResult<BookSummaryDto>> SearchAsync(CatalogueQuery query, CancellationToken ct = default);
    Task<BookDetailDto> GetBookAsync(Guid id, Guid? viewerId, CancellationToken ct = default);
    Task<IReadOnlyList<LookupDto>> LanguagesAsync(CancellationToken ct = default);
    Task<IReadOnlyList<LookupDto>> GenresAsync(CancellationToken ct = default);
    Task<IReadOnlyList<CollectionDto>> CollectionsAsync(CancellationToken ct = default);
    Task<IReadOnlyList<PublicLibraryDto>> LibrariesAsync(CancellationToken ct = default);
    Task<IReadOnlyList<PlanDto>> PlansAsync(CancellationToken ct = default);
    Task<SiteInfoDto> SiteInfoAsync(CancellationToken ct = default);
}

public class CatalogueService(AppDbContext db, IBookAccessService access) : ICatalogueService
{
    public static readonly Expression<Func<Book, BookSummaryDto>> ToSummary = b => new BookSummaryDto(
        b.Id, b.Title, b.AuthorName, b.CoverUrl,
        b.LanguageId, b.Language != null ? b.Language.Name : null,
        b.GenreId, b.Genre != null ? b.Genre.Name : null,
        b.PublicationYear, b.Price, b.Currency, b.IsFeatured, b.IsNew, b.IsPopular, b.PublishedAt);

    public async Task<PagedResult<BookSummaryDto>> SearchAsync(CatalogueQuery q, CancellationToken ct = default)
    {
        var page = Math.Max(q.Page, 1);
        var size = Math.Clamp(q.PageSize, 1, 100);
        var books = db.Books.AsNoTracking().Where(b => b.Status == BookStatus.Published);

        if (q.LanguageId is { } lang) books = books.Where(b => b.LanguageId == lang);
        if (q.GenreId is { } genre) books = books.Where(b => b.GenreId == genre);
        if (q.CollectionId is { } col) books = books.Where(b => b.CollectionBooks.Any(c => c.CollectionId == col));
        if (q.Featured == true) books = books.Where(b => b.IsFeatured);
        if (q.Popular == true) books = books.Where(b => b.IsPopular);
        if (q.New == true) books = books.Where(b => b.IsNew);
        if (!string.IsNullOrWhiteSpace(q.Search))
        {
            var term = $"%{EscapeLike(q.Search.Trim())}%";
            books = db.Database.IsNpgsql()
                ? books.Where(b => EF.Functions.ILike(b.Title, term, "\\")
                                   || (b.AuthorName != null && EF.Functions.ILike(b.AuthorName, term, "\\"))
                                   || (b.Description != null && EF.Functions.ILike(b.Description, term, "\\"))
                                   || (b.Isbn != null && EF.Functions.ILike(b.Isbn, term, "\\")))
                : books.Where(b => b.Title.Contains(q.Search.Trim()) || (b.AuthorName != null && b.AuthorName.Contains(q.Search.Trim())));
        }

        books = q.Sort switch
        {
            "title" => books.OrderBy(b => b.Title),
            "year" => books.OrderByDescending(b => b.PublicationYear).ThenBy(b => b.Title),
            "price" => books.OrderBy(b => b.Price ?? decimal.MaxValue).ThenBy(b => b.Title),
            "popular" => books.OrderByDescending(b => db.ReadingHistory.Count(h => h.BookId == b.Id)).ThenBy(b => b.Title),
            _ => books.OrderByDescending(b => b.PublishedAt).ThenByDescending(b => b.CreatedAt),
        };

        var total = await books.CountAsync(ct);
        var items = await books.Skip((page - 1) * size).Take(size).Select(ToSummary).ToListAsync(ct);
        return new PagedResult<BookSummaryDto>(items, total, page, size);
    }

    public async Task<BookDetailDto> GetBookAsync(Guid id, Guid? viewerId, CancellationToken ct = default)
    {
        var b = await db.Books.AsNoTracking()
            .Where(x => x.Id == id && x.Status == BookStatus.Published)
            .Select(x => new
            {
                x.Id, x.Title, x.AuthorName, x.Description, x.CoverUrl, x.Isbn, x.Publisher, x.PublicationYear,
                x.LanguageId, Language = x.Language != null ? x.Language.Name : null,
                x.GenreId, Genre = x.Genre != null ? x.Genre.Name : null,
                x.Price, x.Currency, x.IsFeatured, x.IsNew, x.IsPopular, x.PublishedAt, x.PageCount, x.LibraryEligible, x.FileFormat,
                Collections = x.CollectionBooks.Where(c => c.Collection.IsActive).Select(c => new CollectionRefDto(c.CollectionId, c.Collection.Name)).ToList(),
            })
            .FirstOrDefaultAsync(ct) ?? throw new NotFoundException("Book not found.");

        BookAccessDto? accessDto = null;
        if (viewerId is { } uid)
        {
            var decision = await access.CheckAsync(uid, id, ct);
            accessDto = new BookAccessDto(decision.Allowed, decision.Allowed ? decision.Reason.ToApi() : null, decision.Reason == AccessReason.Purchase);
        }

        return new BookDetailDto(b.Id, b.Title, b.AuthorName, b.Description, b.CoverUrl, b.Isbn, b.Publisher, b.PublicationYear,
            b.LanguageId, b.Language, b.GenreId, b.Genre, b.Price, b.Currency, b.IsFeatured, b.IsNew, b.IsPopular, b.PublishedAt,
            b.Collections, accessDto, b.PageCount, b.LibraryEligible, b.FileFormat);
    }

    public async Task<IReadOnlyList<LookupDto>> LanguagesAsync(CancellationToken ct = default) =>
        await db.Languages.AsNoTracking().Where(l => l.IsActive).OrderBy(l => l.Name)
            .Select(l => new LookupDto(l.Id, l.Name, l.Code, null, l.IsActive,
                db.Books.Count(b => b.LanguageId == l.Id && b.Status == BookStatus.Published)))
            .ToListAsync(ct);

    public async Task<IReadOnlyList<LookupDto>> GenresAsync(CancellationToken ct = default) =>
        await db.Genres.AsNoTracking().Where(g => g.IsActive).OrderBy(g => g.Name)
            .Select(g => new LookupDto(g.Id, g.Name, null, g.Description, g.IsActive,
                db.Books.Count(b => b.GenreId == g.Id && b.Status == BookStatus.Published)))
            .ToListAsync(ct);

    public async Task<IReadOnlyList<CollectionDto>> CollectionsAsync(CancellationToken ct = default) =>
        await db.Collections.AsNoTracking().Where(c => c.IsActive)
            .OrderByDescending(c => c.IsFeatured).ThenBy(c => c.Name)
            .Select(c => new CollectionDto(c.Id, c.Name, c.Description, c.CoverUrl, c.IsFeatured, c.IsActive,
                c.Books.Count(x => x.Book.Status == BookStatus.Published)))
            .ToListAsync(ct);

    public async Task<IReadOnlyList<PublicLibraryDto>> LibrariesAsync(CancellationToken ct = default) =>
        await db.Libraries.AsNoTracking().Where(l => l.Status == LibraryStatus.Active).OrderBy(l => l.Name)
            .Select(l => new PublicLibraryDto(l.Id, l.Name, l.City, l.Province, l.Members.Count(m => m.Status == UserStatus.Active)))
            .ToListAsync(ct);

    public async Task<IReadOnlyList<PlanDto>> PlansAsync(CancellationToken ct = default) =>
        (await db.Plans.AsNoTracking().Where(p => p.IsActive).OrderBy(p => p.Type).ThenBy(p => p.Price).ToListAsync(ct))
            .Select(ToPlanDto).ToList();

    public async Task<SiteInfoDto> SiteInfoAsync(CancellationToken ct = default)
    {
        var keys = new[] { "support_email", "support_phone", "maintenance_message" };
        var rows = await db.PlatformSettings.AsNoTracking().Where(s => keys.Contains(s.Key)).ToListAsync(ct);
        string? Get(string k)
        {
            var raw = rows.FirstOrDefault(r => r.Key == k)?.Value;
            if (raw is null) return null;
            try { using var d = System.Text.Json.JsonDocument.Parse(raw); return d.RootElement.ValueKind == System.Text.Json.JsonValueKind.String ? d.RootElement.GetString() : d.RootElement.ToString(); }
            catch (System.Text.Json.JsonException) { return null; }
        }
        return new SiteInfoDto(Get("support_email"), Get("support_phone"), Get("maintenance_message"));
    }

    public static PlanDto ToPlanDto(Plan p) => new(p.Id, p.Name, p.Description, p.Type.ToString().ToLowerInvariant(), p.Price, p.Currency,
        p.BillingInterval.ToString().ToLowerInvariant(), p.MaxUsers, p.IsActive);

    public static string EscapeLike(string s) => s.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");
}
