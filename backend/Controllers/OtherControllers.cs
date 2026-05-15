using Microsoft.AspNetCore.Mvc;
using AmagosoDL.Api.DTOs;
using AmagosoDL.Api.Services;

namespace AmagosoDL.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _auth;
    public AuthController(IAuthService auth) => _auth = auth;

    [HttpPost("login")]
    public async Task<ActionResult<ApiResponse<AuthResponse>>> Login([FromBody] LoginRequest req)
    {
        var result = await _auth.LoginAsync(req);
        if (result is null)
            return Unauthorized(new ApiResponse<AuthResponse>(false, "Invalid credentials", null));
        return Ok(new ApiResponse<AuthResponse>(true, "Login successful", result));
    }

    [HttpPost("register")]
    public async Task<ActionResult<ApiResponse<AuthResponse>>> Register([FromBody] RegisterRequest req)
    {
        var result = await _auth.RegisterAsync(req);
        if (result is null)
            return Conflict(new ApiResponse<AuthResponse>(false, "Email already registered", null));
        return CreatedAtAction(nameof(Login), new ApiResponse<AuthResponse>(true, "Account created", result));
    }

    [HttpPost("logout")]
    public IActionResult Logout() => Ok(new { success = true, message = "Logged out" });
}

[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public class LibrariesController : ControllerBase
{
    private readonly ILibraryService _libs;
    public LibrariesController(ILibraryService libs) => _libs = libs;

    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<LibraryDto>>>> GetAll()
    {
        var result = await _libs.GetAllAsync();
        return Ok(new ApiResponse<List<LibraryDto>>(true, null, result));
    }
}

[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public class AuthorsController : ControllerBase
{
    private readonly IAuthorService _authors;
    public AuthorsController(IAuthorService authors) => _authors = authors;

    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<AuthorDto>>>> GetAll()
    {
        var result = await _authors.GetAllAsync();
        return Ok(new ApiResponse<List<AuthorDto>>(true, null, result));
    }

    [HttpPost("submit")]
    public async Task<ActionResult<ApiResponse<object>>> Submit([FromBody] ManuscriptSubmissionRequest req)
    {
        await _authors.SubmitManuscriptAsync(req);
        return Ok(new ApiResponse<object>(true, "Manuscript submission received. Our team will be in touch within 5 business days.", null));
    }
}

[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public class UsersController : ControllerBase
{
    // Future: inject IUserService, add JWT auth
    [HttpGet("me")]
    public IActionResult GetProfile()
    {
        // TODO: extract user from JWT token
        return Ok(new { message = "Auth not yet implemented. Use mock auth from frontend." });
    }
}
