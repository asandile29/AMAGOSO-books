using AmagosoDL.Api.Auth;
using AmagosoDL.Api.Common;
using AmagosoDL.Api.DTOs;
using AmagosoDL.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AmagosoDL.Api.Controllers;

/// <summary>Public catalogue: no sign-in required. Only published books are ever returned.</summary>
[ApiController]
[Route("api/catalogue")]
[AllowAnonymous]
[Produces("application/json")]
public class CatalogueController(ICatalogueService catalogue, IAppUserContext current) : ControllerBase
{
    [HttpGet("books")]
    public async Task<ApiResponse<PagedResult<BookSummaryDto>>> Books([FromQuery] CatalogueQuery query, CancellationToken ct)
        => ApiResponse<PagedResult<BookSummaryDto>>.Ok(await catalogue.SearchAsync(query, ct));

    /// <summary>Book details. When the caller is signed in, includes whether they can read it.</summary>
    [HttpGet("books/{id:guid}")]
    public async Task<ApiResponse<BookDetailDto>> Book(Guid id, CancellationToken ct)
        => ApiResponse<BookDetailDto>.Ok(await catalogue.GetBookAsync(id, current.IsAuthenticated ? current.UserId : null, ct));

    [HttpGet("languages")]
    public async Task<ApiResponse<IReadOnlyList<LookupDto>>> Languages(CancellationToken ct) => ApiResponse<IReadOnlyList<LookupDto>>.Ok(await catalogue.LanguagesAsync(ct));

    [HttpGet("genres")]
    public async Task<ApiResponse<IReadOnlyList<LookupDto>>> Genres(CancellationToken ct) => ApiResponse<IReadOnlyList<LookupDto>>.Ok(await catalogue.GenresAsync(ct));

    [HttpGet("collections")]
    public async Task<ApiResponse<IReadOnlyList<CollectionDto>>> Collections(CancellationToken ct) => ApiResponse<IReadOnlyList<CollectionDto>>.Ok(await catalogue.CollectionsAsync(ct));

    [HttpGet("libraries")]
    public async Task<ApiResponse<IReadOnlyList<PublicLibraryDto>>> Libraries(CancellationToken ct) => ApiResponse<IReadOnlyList<PublicLibraryDto>>.Ok(await catalogue.LibrariesAsync(ct));

    [HttpGet("plans")]
    public async Task<ApiResponse<IReadOnlyList<PlanDto>>> Plans(CancellationToken ct) => ApiResponse<IReadOnlyList<PlanDto>>.Ok(await catalogue.PlansAsync(ct));

    [HttpGet("site-info")]
    public async Task<ApiResponse<SiteInfoDto>> SiteInfo(CancellationToken ct) => ApiResponse<SiteInfoDto>.Ok(await catalogue.SiteInfoAsync(ct));
}

[ApiController]
[Route("api/health")]
public class HealthController(Data.AppDbContext db, Microsoft.Extensions.Options.IOptions<Integrations.SupabaseOptions> supabase,
    Microsoft.Extensions.Options.IOptions<Integrations.PaymentOptions> payments, IWebHostEnvironment env) : ControllerBase
{
    // [AllowAnonymous] is per action on purpose: on the class it would override the SuperAdmin policy below.
    [HttpGet]
    [AllowAnonymous]
    public IActionResult Live() => Ok(new { status = "Healthy" });

    [HttpGet("ready")]
    [AllowAnonymous]
    public async Task<IActionResult> Ready(CancellationToken ct)
    {
        var dbOk = await CanConnect(ct);
        return dbOk ? Ok(new { status = "Healthy" }) : StatusCode(503, new { status = "Unhealthy", database = false });
    }

    /// <summary>Configuration summary for super administrators (no secrets).</summary>
    [HttpGet("system")]
    [Authorize(Policy = Policies.SuperAdmin)]
    public async Task<ApiResponse<SystemHealthDto>> System(CancellationToken ct)
    {
        var dbOk = await CanConnect(ct);
        var p = payments.Value;
        var paymentsConfigured = p.Provider.Equals("Dev", StringComparison.OrdinalIgnoreCase) || p.PayFast.IsConfigured;
        var s = supabase.Value;
        return ApiResponse<SystemHealthDto>.Ok(new SystemHealthDto(dbOk && s.StorageConfigured && paymentsConfigured ? "Healthy" : "Degraded",
            dbOk, s.StorageConfigured, p.Provider, paymentsConfigured, env.EnvironmentName, DateTime.UtcNow,
            s.AuthAdminConfigured, s.HasSecretKey ? "service-key" : s.HasPublishableKey ? "caller-token" : "not-configured"));
    }

    private async Task<bool> CanConnect(CancellationToken ct)
    {
        try { return await db.Database.CanConnectAsync(ct); }
        catch { return false; }
    }
}
