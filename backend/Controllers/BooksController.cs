using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using AmagosoDL.Api.DTOs;
using AmagosoDL.Api.Services;

namespace AmagosoDL.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public class BooksController : ControllerBase
{
    private readonly IBookService _books;
    public BooksController(IBookService books) => _books = books;

    /// <summary>Get paginated book collection with optional filters</summary>
    [AllowAnonymous]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<PagedResult<BookSummaryDto>>>> GetBooks(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 12,
        [FromQuery] string? language = null,
        [FromQuery] string? genre = null,
        [FromQuery] string? search = null)
    {
        var result = await _books.GetBooksAsync(page, pageSize, language, genre, search);
        return Ok(new ApiResponse<PagedResult<BookSummaryDto>>(true, null, result));
    }

    /// <summary>Get featured books for homepage</summary>
    [AllowAnonymous]
    [HttpGet("featured")]
    public async Task<ActionResult<ApiResponse<List<BookSummaryDto>>>> GetFeatured()
    {
        var result = await _books.GetFeaturedBooksAsync();
        return Ok(new ApiResponse<List<BookSummaryDto>>(true, null, result));
    }

    /// <summary>Get single book by ID</summary>
    [AllowAnonymous]
    [HttpGet("{id}")]
    public async Task<ActionResult<ApiResponse<BookDto>>> GetBook(string id)
    {
        var book = await _books.GetBookByIdAsync(id);
        if (book is null) return NotFound(new ApiResponse<BookDto>(false, "Book not found", null));
        return Ok(new ApiResponse<BookDto>(true, null, book));
    }

    /// <summary>Search books</summary>
    [AllowAnonymous]
    [HttpGet("search")]
    public async Task<ActionResult<ApiResponse<PagedResult<BookSummaryDto>>>> Search([FromQuery] string q)
    {
        var result = await _books.GetBooksAsync(1, 20, null, null, q);
        return Ok(new ApiResponse<PagedResult<BookSummaryDto>>(true, null, result));
    }
}
