using AmagosoDL.Api.Data;
using AmagosoDL.Api.DTOs;
using AmagosoDL.Api.Models.Supabase;
using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;

namespace AmagosoDL.Api.Services;

public interface IBookCatalogueService
{
    Task<PagedResult<BookPublicDto>> GetPublicBooksAsync(int page, int pageSize, string? language, string? genre, string? search);
    Task<BookPublicDto?> GetPublicBookByIdAsync(Guid id);
    Task<PagedResult<BookPublicDto>> SearchPublicBooksAsync(string query, int page, int pageSize);
    Task<List<BookPublicDto>> GetFeaturedAsync(int count = 20);
    Task<List<BookPublicDto>> GetNewAsync(int count = 20);
    Task<List<BookPublicDto>> GetPopularAsync(int count = 20);
}

public class BookCatalogueService : IBookCatalogueService
{
    private readonly AppDbContext _db;

    public BookCatalogueService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<PagedResult<BookPublicDto>> GetPublicBooksAsync(int page, int pageSize, string? language, string? genre, string? search)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 100);

        IQueryable<BooksPublicViewEntity> query = _db.BooksPublic.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(language))
        {
            query = query.Where(x => x.Language != null && x.Language.ToLower() == language.ToLower());
        }

        if (!string.IsNullOrWhiteSpace(genre))
        {
            query = query.Where(x => x.Genre != null && x.Genre.ToLower() == genre.ToLower());
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(x =>
                x.Title.ToLower().Contains(term)
                || (x.AuthorName != null && x.AuthorName.ToLower().Contains(term))
                || (x.Description != null && x.Description.ToLower().Contains(term))
                || (x.Publisher != null && x.Publisher.ToLower().Contains(term))
                || (x.Isbn != null && x.Isbn.ToLower().Contains(term)));
        }

        var totalItems = await query.CountAsync();
        var items = await query
            .OrderByDescending(x => x.PublishedAt)
            .ThenByDescending(x => x.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(ToDto())
            .ToListAsync();

        var totalPages = (int)Math.Ceiling(totalItems / (double)pageSize);
        return new PagedResult<BookPublicDto>(items, totalItems, page, pageSize, totalPages);
    }

    public async Task<BookPublicDto?> GetPublicBookByIdAsync(Guid id)
    {
        return await _db.BooksPublic.AsNoTracking()
            .Where(x => x.Id == id)
            .Select(ToDto())
            .FirstOrDefaultAsync();
    }

    public Task<PagedResult<BookPublicDto>> SearchPublicBooksAsync(string query, int page, int pageSize)
    {
        return GetPublicBooksAsync(page, pageSize, null, null, query);
    }

    public Task<List<BookPublicDto>> GetFeaturedAsync(int count = 20)
    {
        return _db.BooksPublic.AsNoTracking()
            .Where(x => x.IsFeatured)
            .OrderByDescending(x => x.PublishedAt)
            .Take(Math.Clamp(count, 1, 100))
            .Select(ToDto())
            .ToListAsync();
    }

    public Task<List<BookPublicDto>> GetNewAsync(int count = 20)
    {
        return _db.BooksPublic.AsNoTracking()
            .Where(x => x.IsNew)
            .OrderByDescending(x => x.PublishedAt)
            .Take(Math.Clamp(count, 1, 100))
            .Select(ToDto())
            .ToListAsync();
    }

    public Task<List<BookPublicDto>> GetPopularAsync(int count = 20)
    {
        return _db.BooksPublic.AsNoTracking()
            .Where(x => x.IsPopular)
            .OrderByDescending(x => x.PublishedAt)
            .Take(Math.Clamp(count, 1, 100))
            .Select(ToDto())
            .ToListAsync();
    }

    private static Expression<Func<BooksPublicViewEntity, BookPublicDto>> ToDto()
    {
        return x => new BookPublicDto(
            x.Id,
            x.Title,
            x.AuthorName,
            x.Description,
            x.CoverUrl,
            x.Isbn,
            x.Publisher,
            x.PublicationYear,
            x.Language,
            x.Genre,
            x.Status,
            x.IsFeatured,
            x.IsNew,
            x.IsPopular,
            x.PublishedAt,
            x.CreatedAt
        );
    }
}
