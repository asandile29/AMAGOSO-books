using AmagosoDL.Api.DTOs;
using AmagosoDL.Api.Models;
using AmagosoDL.Api.Repositories;

namespace AmagosoDL.Api.Services;

public interface IBookService
{
    Task<PagedResult<BookSummaryDto>> GetBooksAsync(int page, int pageSize, string? language, string? genre, string? search);
    Task<BookDto?> GetBookByIdAsync(string id);
    Task<List<BookSummaryDto>> GetFeaturedBooksAsync();
}

public interface ILibraryService
{
    Task<List<LibraryDto>> GetAllAsync();
}

public interface IAuthorService
{
    Task<List<AuthorDto>> GetAllAsync();
    Task<bool> SubmitManuscriptAsync(ManuscriptSubmissionRequest req);
}

// --- Implementations ---

public class BookService : IBookService
{
    private readonly IBookRepository _repo;
    public BookService(IBookRepository repo) => _repo = repo;

    public async Task<PagedResult<BookSummaryDto>> GetBooksAsync(int page, int pageSize, string? language, string? genre, string? search)
    {
        var books = !string.IsNullOrWhiteSpace(search)
            ? await _repo.SearchAsync(search)
            : await _repo.GetAllAsync();

        if (!string.IsNullOrWhiteSpace(language))
            books = books.Where(b => b.Language.Equals(language, StringComparison.OrdinalIgnoreCase)).ToList();

        if (!string.IsNullOrWhiteSpace(genre))
            books = books.Where(b => b.Genre.Equals(genre, StringComparison.OrdinalIgnoreCase)).ToList();

        var total = books.Count;
        var items = books
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(ToSummaryDto)
            .ToList();

        return new PagedResult<BookSummaryDto>(items, total, page, pageSize, (int)Math.Ceiling(total / (double)pageSize));
    }

    public async Task<BookDto?> GetBookByIdAsync(string id)
    {
        var b = await _repo.GetByIdAsync(id);
        return b is null ? null : ToDto(b);
    }

    public async Task<List<BookSummaryDto>> GetFeaturedBooksAsync()
    {
        var books = await _repo.GetFeaturedAsync();
        return books.Select(ToSummaryDto).ToList();
    }

    private static BookSummaryDto ToSummaryDto(Book b) =>
        new(b.Id, b.Title, b.Author, b.Language, b.Genre, b.Rating, b.Featured, b.CoverColor);

    private static BookDto ToDto(Book b) =>
        new(b.Id, b.Title, b.Author, b.Language, b.Genre, b.Description, b.CoverColor,
            b.PublicationYear, b.Pages, b.Rating, b.RatingCount, b.Featured, b.Isbn, b.Publisher, b.Tags);
}

public class LibraryService : ILibraryService
{
    private readonly ILibraryRepository _repo;
    public LibraryService(ILibraryRepository repo) => _repo = repo;

    public async Task<List<LibraryDto>> GetAllAsync()
    {
        var libs = await _repo.GetAllAsync();
        return libs.Select(l => new LibraryDto(l.Id, l.Name, l.Location, l.Province, l.Type, l.MemberCount, l.PartnerSince)).ToList();
    }
}

public class AuthorService : IAuthorService
{
    private readonly IAuthorRepository _repo;
    private readonly List<ManuscriptSubmission> _submissions = new();

    public AuthorService(IAuthorRepository repo) => _repo = repo;

    public async Task<List<AuthorDto>> GetAllAsync()
    {
        var authors = await _repo.GetAllAsync();
        return authors.Select(a => new AuthorDto(a.Id, a.Name, a.Bio, a.Location, a.Languages, a.BookCount)).ToList();
    }

    public Task<bool> SubmitManuscriptAsync(ManuscriptSubmissionRequest req)
    {
        _submissions.Add(new ManuscriptSubmission
        {
            AuthorName = req.AuthorName,
            Email = req.Email,
            Title = req.Title,
            Language = req.Language,
            Genre = req.Genre,
            Synopsis = req.Synopsis,
        });
        // Future: send confirmation email, store in MongoDB
        return Task.FromResult(true);
    }
}
