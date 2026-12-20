using AmagosoDL.Api.Common;
using AmagosoDL.Api.Data;
using AmagosoDL.Api.Domain;
using AmagosoDL.Api.DTOs;
using AmagosoDL.Api.Integrations;
using Microsoft.EntityFrameworkCore;

namespace AmagosoDL.Api.Services;

public interface IAdminContentService
{
    Task<PagedResult<AdminBookDto>> BooksAsync(string? search, string? status, int page, int pageSize, CancellationToken ct = default);
    Task<AdminBookDto> GetBookAsync(Guid id, CancellationToken ct = default);
    // canSetPrice: caller holds books.pricing; otherwise any submitted price is ignored.
    Task<AdminBookDto> CreateBookAsync(UpsertBookRequest request, bool canSetPrice, CancellationToken ct = default);
    Task<AdminBookDto> UpdateBookAsync(Guid id, UpsertBookRequest request, bool canSetPrice, CancellationToken ct = default);
    Task<AdminBookDto> SetFeaturedAsync(Guid id, bool featured, CancellationToken ct = default);
    Task<AdminBookDto> SetBookStatusAsync(Guid id, string status, CancellationToken ct = default);
    Task<AdminBookDto> UploadBookFileAsync(Guid id, IFormFile file, CancellationToken ct = default);
    Task<AdminBookDto> UploadCoverAsync(Guid id, IFormFile file, CancellationToken ct = default);

    Task<IReadOnlyList<LookupDto>> LanguagesAsync(CancellationToken ct = default);
    Task<LookupDto> UpsertLanguageAsync(Guid? id, UpsertLookupRequest request, CancellationToken ct = default);
    Task<IReadOnlyList<LookupDto>> GenresAsync(CancellationToken ct = default);
    Task<LookupDto> UpsertGenreAsync(Guid? id, UpsertLookupRequest request, CancellationToken ct = default);
    Task<IReadOnlyList<CollectionDto>> CollectionsAsync(CancellationToken ct = default);
    Task<CollectionDto> UpsertCollectionAsync(Guid? id, UpsertCollectionRequest request, CancellationToken ct = default);
    Task<IReadOnlyList<Guid>> CollectionBookIdsAsync(Guid id, CancellationToken ct = default);
}

public class AdminContentService(AppDbContext db, IStorageService storage, IAuditService audit, TimeProvider clock) : IAdminContentService
{
    private const long MaxBookBytes = 100L * 1024 * 1024;
    private const long MaxCoverBytes = 5L * 1024 * 1024;
    // The web reader renders PDF (pdf.js) and EPUB (epub.js).
    private static readonly Dictionary<string, string> BookTypes = new(StringComparer.OrdinalIgnoreCase)
        { [".pdf"] = "application/pdf", [".epub"] = "application/epub+zip" };
    private static readonly Dictionary<string, string> CoverTypes = new(StringComparer.OrdinalIgnoreCase)
        { [".jpg"] = "image/jpeg", [".jpeg"] = "image/jpeg", [".png"] = "image/png", [".webp"] = "image/webp" };

    public async Task<PagedResult<AdminBookDto>> BooksAsync(string? search, string? status, int page, int pageSize, CancellationToken ct = default)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 200);
        var q = db.Books.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(status) && Enum.TryParse<BookStatus>(status, true, out var st)) q = q.Where(b => b.Status == st);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            q = q.Where(b => b.Title.ToLower().Contains(term) || (b.AuthorName != null && b.AuthorName.ToLower().Contains(term)) || (b.Isbn != null && b.Isbn.Contains(term)));
        }
        var total = await q.CountAsync(ct);
        var ids = await q.OrderByDescending(b => b.UpdatedAt).Skip((page - 1) * pageSize).Take(pageSize).Select(b => b.Id).ToListAsync(ct);
        var items = await LoadAsync(ids, ct);
        return new PagedResult<AdminBookDto>(ids.Select(id => items[id]).ToList(), total, page, pageSize);
    }

    public async Task<AdminBookDto> GetBookAsync(Guid id, CancellationToken ct = default) =>
        (await LoadAsync([id], ct)).GetValueOrDefault(id) ?? throw new NotFoundException("Book not found.");

    public async Task<AdminBookDto> CreateBookAsync(UpsertBookRequest r, bool canSetPrice, CancellationToken ct = default)
    {
        await ValidateRefsAsync(r, ct);
        // book_file_path is NOT NULL in the live schema: "" means no file uploaded yet.
        var book = new Book { Status = BookStatus.Draft, BookFilePath = "" };
        Apply(book, r, canSetPrice);
        db.Books.Add(book);
        await SyncCollectionsAsync(book.Id, r.CollectionIds, ct);
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("book.created", "book", book.Id.ToString(), book.Title, ct: ct);
        return await GetBookAsync(book.Id, ct);
    }

    public async Task<AdminBookDto> UpdateBookAsync(Guid id, UpsertBookRequest r, bool canSetPrice, CancellationToken ct = default)
    {
        var book = await db.Books.FirstOrDefaultAsync(b => b.Id == id, ct) ?? throw new NotFoundException("Book not found.");
        await ValidateRefsAsync(r, ct);
        Apply(book, r, canSetPrice);
        if (book.Status == BookStatus.Published) EnsurePublishable(book);
        await SyncCollectionsAsync(book.Id, r.CollectionIds, ct);
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("book.updated", "book", id.ToString(), book.Title, ct: ct);
        return await GetBookAsync(id, ct);
    }

    public async Task<AdminBookDto> SetBookStatusAsync(Guid id, string status, CancellationToken ct = default)
    {
        if (!Enum.TryParse<BookStatus>(status, true, out var target)) throw new ValidationException("Invalid status.");
        var book = await db.Books.FirstOrDefaultAsync(b => b.Id == id, ct) ?? throw new NotFoundException("Book not found.");
        if (target == BookStatus.Published)
        {
            EnsurePublishable(book);
            book.PublishedAt ??= clock.GetUtcNow().UtcDateTime;
        }
        if (target == BookStatus.Processing) throw new ValidationException("Invalid status.");
        book.Status = target;
        await db.SaveChangesAsync(ct);
        await audit.LogAsync($"book.{status}", "book", id.ToString(), book.Title, ct: ct);
        return await GetBookAsync(id, ct);
    }

    public async Task<AdminBookDto> SetFeaturedAsync(Guid id, bool featured, CancellationToken ct = default)
    {
        var book = await db.Books.FirstOrDefaultAsync(b => b.Id == id, ct) ?? throw new NotFoundException("Book not found.");
        book.IsFeatured = featured;
        await db.SaveChangesAsync(ct);
        await audit.LogAsync(featured ? "book.featured" : "book.unfeatured", "book", id.ToString(), book.Title, ct: ct);
        return await GetBookAsync(id, ct);
    }

    public async Task<AdminBookDto> UploadBookFileAsync(Guid id, IFormFile file, CancellationToken ct = default)
    {
        var book = await db.Books.FirstOrDefaultAsync(b => b.Id == id, ct) ?? throw new NotFoundException("Book not found.");
        var (ext, type) = CheckFile(file, BookTypes, MaxBookBytes, "PDF or EPUB");
        await using var stream = file.OpenReadStream();
        // Validate content, not just the extension.
        if (ext == ".pdf" && !await StartsWithAsync(stream, "%PDF"u8.ToArray(), ct)) throw new ValidationException("The file is not a valid PDF.");
        if (ext == ".epub" && !await IsEpubAsync(stream, ct)) throw new ValidationException("The file is not a valid EPUB.");
        // A new object name per upload, so replacing a file never serves a stale cached copy.
        var path = $"books/{id}/{Guid.NewGuid():N}{ext}";
        await storage.UploadBookFileAsync(path, stream, type, ct);
        book.BookFilePath = path;
        book.FileFormat = ext.TrimStart('.');
        book.FileSizeBytes = file.Length;
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("book.file_uploaded", "book", id.ToString(), $"{file.FileName} ({file.Length} bytes)", ct: ct);
        return await GetBookAsync(id, ct);
    }

    public async Task<AdminBookDto> UploadCoverAsync(Guid id, IFormFile file, CancellationToken ct = default)
    {
        var book = await db.Books.FirstOrDefaultAsync(b => b.Id == id, ct) ?? throw new NotFoundException("Book not found.");
        var (ext, type) = CheckFile(file, CoverTypes, MaxCoverBytes, "JPEG, PNG or WebP image");
        await using var stream = file.OpenReadStream();
        book.CoverUrl = await storage.UploadCoverAsync($"covers/{id}/{Guid.NewGuid():N}{ext}", stream, type, ct);
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("book.cover_uploaded", "book", id.ToString(), file.FileName, ct: ct);
        return await GetBookAsync(id, ct);
    }

    // ------------------------------------------------------------ lookups
    public async Task<IReadOnlyList<LookupDto>> LanguagesAsync(CancellationToken ct = default) =>
        await db.Languages.AsNoTracking().OrderBy(l => l.Name)
            .Select(l => new LookupDto(l.Id, l.Name, l.Code, null, l.IsActive, db.Books.Count(b => b.LanguageId == l.Id))).ToListAsync(ct);

    public async Task<LookupDto> UpsertLanguageAsync(Guid? id, UpsertLookupRequest r, CancellationToken ct = default)
    {
        var name = r.Name.Trim();
        if (await db.Languages.AnyAsync(l => l.Name.ToLower() == name.ToLower() && l.Id != id, ct)) throw new ConflictException("A language with this name exists.");
        var l = id is { } lid ? await db.Languages.FirstOrDefaultAsync(x => x.Id == lid, ct) ?? throw new NotFoundException("Language not found.") : new Language();
        l.Name = name; l.Code = r.Code?.Trim(); l.IsActive = r.IsActive;
        if (id is null) db.Languages.Add(l);
        await db.SaveChangesAsync(ct);
        await audit.LogAsync(id is null ? "language.created" : "language.updated", "language", l.Id.ToString(), l.Name, ct: ct);
        return new LookupDto(l.Id, l.Name, l.Code, null, l.IsActive, await db.Books.CountAsync(b => b.LanguageId == l.Id, ct));
    }

    public async Task<IReadOnlyList<LookupDto>> GenresAsync(CancellationToken ct = default) =>
        await db.Genres.AsNoTracking().OrderBy(g => g.Name)
            .Select(g => new LookupDto(g.Id, g.Name, null, g.Description, g.IsActive, db.Books.Count(b => b.GenreId == g.Id))).ToListAsync(ct);

    public async Task<LookupDto> UpsertGenreAsync(Guid? id, UpsertLookupRequest r, CancellationToken ct = default)
    {
        var name = r.Name.Trim();
        if (await db.Genres.AnyAsync(g => g.Name.ToLower() == name.ToLower() && g.Id != id, ct)) throw new ConflictException("A genre with this name exists.");
        var g = id is { } gid ? await db.Genres.FirstOrDefaultAsync(x => x.Id == gid, ct) ?? throw new NotFoundException("Genre not found.") : new Genre();
        g.Name = name; g.Description = r.Description?.Trim(); g.IsActive = r.IsActive;
        if (id is null) db.Genres.Add(g);
        await db.SaveChangesAsync(ct);
        await audit.LogAsync(id is null ? "genre.created" : "genre.updated", "genre", g.Id.ToString(), g.Name, ct: ct);
        return new LookupDto(g.Id, g.Name, null, g.Description, g.IsActive, await db.Books.CountAsync(b => b.GenreId == g.Id, ct));
    }

    public async Task<IReadOnlyList<CollectionDto>> CollectionsAsync(CancellationToken ct = default) =>
        await db.Collections.AsNoTracking().OrderBy(c => c.Name)
            .Select(c => new CollectionDto(c.Id, c.Name, c.Description, c.CoverUrl, c.IsFeatured, c.IsActive, c.Books.Count)).ToListAsync(ct);

    public async Task<IReadOnlyList<Guid>> CollectionBookIdsAsync(Guid id, CancellationToken ct = default) =>
        await db.CollectionBooks.AsNoTracking().Where(c => c.CollectionId == id).Select(c => c.BookId).ToListAsync(ct);

    public async Task<CollectionDto> UpsertCollectionAsync(Guid? id, UpsertCollectionRequest r, CancellationToken ct = default)
    {
        var c = id is { } cid ? await db.Collections.FirstOrDefaultAsync(x => x.Id == cid, ct) ?? throw new NotFoundException("Collection not found.") : new Collection();
        c.Name = r.Name.Trim(); c.Description = r.Description?.Trim(); c.IsFeatured = r.IsFeatured; c.IsActive = r.IsActive;
        if (id is null) db.Collections.Add(c);
        if (r.BookIds is not null)
        {
            var wanted = r.BookIds.Distinct().ToHashSet();
            var valid = await db.Books.Where(b => wanted.Contains(b.Id)).Select(b => b.Id).ToListAsync(ct);
            if (valid.Count != wanted.Count) throw new ValidationException("One or more books do not exist.");
            var existing = id is null ? [] : await db.CollectionBooks.Where(x => x.CollectionId == c.Id).ToListAsync(ct);
            db.CollectionBooks.RemoveRange(existing.Where(x => !wanted.Contains(x.BookId)));
            foreach (var bookId in wanted.Except(existing.Select(x => x.BookId)))
                db.CollectionBooks.Add(new CollectionBook { CollectionId = c.Id, BookId = bookId });
        }
        await db.SaveChangesAsync(ct);
        await audit.LogAsync(id is null ? "collection.created" : "collection.updated", "collection", c.Id.ToString(), c.Name, ct: ct);
        return new CollectionDto(c.Id, c.Name, c.Description, c.CoverUrl, c.IsFeatured, c.IsActive, await db.CollectionBooks.CountAsync(x => x.CollectionId == c.Id, ct));
    }

    // ------------------------------------------------------------ helpers
    private async Task<Dictionary<Guid, AdminBookDto>> LoadAsync(IReadOnlyCollection<Guid> ids, CancellationToken ct)
    {
        var rows = await db.Books.AsNoTracking().Where(b => ids.Contains(b.Id))
            .Select(b => new { Book = b, Language = b.Language != null ? b.Language.Name : null, Genre = b.Genre != null ? b.Genre.Name : null,
                Collections = b.CollectionBooks.Select(c => c.CollectionId).ToList() })
            .ToListAsync(ct);
        return rows.ToDictionary(r => r.Book.Id, r =>
        {
            var b = r.Book;
            return new AdminBookDto(b.Id, b.Title, b.AuthorName, b.Description, b.CoverUrl, b.HasFile,
                b.Isbn, b.Publisher, b.PublicationYear, b.LanguageId, r.Language, b.GenreId, r.Genre, b.Price, b.Currency,
                b.Status.ToString().ToLowerInvariant(), b.IsFeatured, b.IsNew, b.IsPopular, r.Collections, b.CreatedAt, b.UpdatedAt, b.PublishedAt,
                b.PageCount, b.LibraryEligible, b.FileFormat, b.FileSizeBytes, PublishBlockers(b));
        });
    }

    private static void Apply(Book b, UpsertBookRequest r, bool canSetPrice)
    {
        b.Title = r.Title.Trim();
        b.AuthorName = Clean(r.AuthorName);
        b.Description = Clean(r.Description);
        b.Isbn = Clean(r.Isbn);
        b.Publisher = Clean(r.Publisher);
        b.PublicationYear = r.PublicationYear;
        b.LanguageId = r.LanguageId;
        b.GenreId = r.GenreId;
        if (canSetPrice) b.Price = r.Price is > 0 ? decimal.Round(r.Price.Value, 2) : null;
        b.PageCount = r.PageCount;
        b.LibraryEligible = r.LibraryEligible;
        b.IsFeatured = r.IsFeatured;
        b.IsNew = r.IsNew;
        b.IsPopular = r.IsPopular;
    }

    private async Task ValidateRefsAsync(UpsertBookRequest r, CancellationToken ct)
    {
        if (r.LanguageId is { } l && !await db.Languages.AnyAsync(x => x.Id == l, ct)) throw new ValidationException("Unknown language.");
        if (r.GenreId is { } g && !await db.Genres.AnyAsync(x => x.Id == g, ct)) throw new ValidationException("Unknown genre.");
    }

    private async Task SyncCollectionsAsync(Guid bookId, IReadOnlyList<Guid>? collectionIds, CancellationToken ct)
    {
        if (collectionIds is null) return;
        var wanted = collectionIds.Distinct().ToHashSet();
        var valid = await db.Collections.Where(c => wanted.Contains(c.Id)).Select(c => c.Id).ToListAsync(ct);
        if (valid.Count != wanted.Count) throw new ValidationException("One or more collections do not exist.");
        var existing = await db.CollectionBooks.Where(x => x.BookId == bookId).ToListAsync(ct);
        db.CollectionBooks.RemoveRange(existing.Where(x => !wanted.Contains(x.CollectionId)));
        foreach (var cid in wanted.Except(existing.Select(x => x.CollectionId)))
            db.CollectionBooks.Add(new CollectionBook { CollectionId = cid, BookId = bookId });
    }

    private static void EnsurePublishable(Book b)
    {
        var missing = PublishBlockers(b);
        if (missing.Count > 0) throw new ValidationException($"Cannot publish: add the {string.Join(", ", missing)} first.");
    }

    public static List<string> PublishBlockers(Book b)
    {
        var missing = new List<string>();
        if (string.IsNullOrWhiteSpace(b.AuthorName)) missing.Add("author");
        if (string.IsNullOrWhiteSpace(b.Description)) missing.Add("description");
        if (b.LanguageId is null) missing.Add("language");
        if (b.GenreId is null) missing.Add("genre");
        if (string.IsNullOrWhiteSpace(b.CoverUrl)) missing.Add("cover image");
        if (string.IsNullOrWhiteSpace(b.BookFilePath)) missing.Add("book file");
        if (b.Price is null && !b.LibraryEligible) missing.Add("price or library eligibility (otherwise nobody can access it)");
        return missing;
    }

    /// <summary>EPUB = ZIP whose first entry is an uncompressed "mimetype" file containing application/epub+zip.</summary>
    private static async Task<bool> IsEpubAsync(Stream s, CancellationToken ct)
    {
        var buf = new byte[58];
        var read = await s.ReadAtLeastAsync(buf, buf.Length, throwOnEndOfStream: false, ct);
        if (s.CanSeek) s.Position = 0;
        return read == buf.Length && buf.AsSpan(0, 4).SequenceEqual("PK"u8)
               && System.Text.Encoding.ASCII.GetString(buf, 30, 28) == "mimetypeapplication/epub+zip";
    }

    private static (string Ext, string Type) CheckFile(IFormFile file, Dictionary<string, string> allowed, long maxBytes, string label)
    {
        if (file.Length == 0) throw new ValidationException("The file is empty.");
        if (file.Length > maxBytes) throw new ValidationException($"The file is larger than {maxBytes / (1024 * 1024)} MB.");
        var ext = Path.GetExtension(file.FileName);
        if (!allowed.TryGetValue(ext, out var type)) throw new ValidationException($"Upload a {label}.");
        return (ext.ToLowerInvariant(), type);
    }

    private static async Task<bool> StartsWithAsync(Stream s, byte[] magic, CancellationToken ct)
    {
        var buf = new byte[magic.Length];
        var read = await s.ReadAtLeastAsync(buf, magic.Length, throwOnEndOfStream: false, ct);
        if (s.CanSeek) s.Position = 0;
        return read == magic.Length && buf.AsSpan().SequenceEqual(magic);
    }

    private static string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
}
