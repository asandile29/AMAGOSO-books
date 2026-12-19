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
    private readonly IBookCatalogueService _books;
    public BooksController(IBookCatalogueService books) => _books = books;

    /// <summary>Get public paginated catalogue with optional filters</summary>
    [AllowAnonymous]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<PagedResult<BookPublicDto>>>> GetBooks(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? language = null,
        [FromQuery] string? genre = null,
        [FromQuery] string? search = null)
    {
        var result = await _books.GetPublicBooksAsync(page, pageSize, language, genre, search);
        return Ok(new ApiResponse<PagedResult<BookPublicDto>>(true, null, result));
    }

    /// <summary>Get featured books for homepage rows</summary>
    [AllowAnonymous]
    [HttpGet("featured")]
    public async Task<ActionResult<ApiResponse<List<BookPublicDto>>>> GetFeatured([FromQuery] int count = 20)
    {
        var result = await _books.GetFeaturedAsync(count);
        return Ok(new ApiResponse<List<BookPublicDto>>(true, null, result));
    }

    [AllowAnonymous]
    [HttpGet("new")]
    public async Task<ActionResult<ApiResponse<List<BookPublicDto>>>> GetNew([FromQuery] int count = 20)
    {
        var result = await _books.GetNewAsync(count);
        return Ok(new ApiResponse<List<BookPublicDto>>(true, null, result));
    }

    [AllowAnonymous]
    [HttpGet("popular")]
    public async Task<ActionResult<ApiResponse<List<BookPublicDto>>>> GetPopular([FromQuery] int count = 20)
    {
        var result = await _books.GetPopularAsync(count);
        return Ok(new ApiResponse<List<BookPublicDto>>(true, null, result));
    }

    /// <summary>Get single public book by ID</summary>
    [AllowAnonymous]
    [HttpGet("{id}")]
    public async Task<ActionResult<ApiResponse<BookPublicDto>>> GetBook(Guid id)
    {
        var book = await _books.GetPublicBookByIdAsync(id);
        if (book is null) return NotFound(new ApiResponse<BookPublicDto>(false, "Book not found", null));
        return Ok(new ApiResponse<BookPublicDto>(true, null, book));
    }

    /// <summary>Search books in public catalogue</summary>
    [AllowAnonymous]
    [HttpGet("search")]
    public async Task<ActionResult<ApiResponse<PagedResult<BookPublicDto>>>> Search(
        [FromQuery] string q,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20)
    {
        if (string.IsNullOrWhiteSpace(q))
        {
            return BadRequest(new ApiResponse<PagedResult<BookPublicDto>>(false, "Search query is required", null));
        }

        var result = await _books.SearchPublicBooksAsync(q, page, pageSize);
        return Ok(new ApiResponse<PagedResult<BookPublicDto>>(true, null, result));
    }
}
