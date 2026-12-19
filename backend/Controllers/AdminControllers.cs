using AmagosoDL.Api.Auth;
using AmagosoDL.Api.Common;
using AmagosoDL.Api.Domain;
using AmagosoDL.Api.DTOs;
using AmagosoDL.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AmagosoDL.Api.Controllers;

/// <summary>Content management for Amagoso staff. Each action requires a specific staff permission (super admins hold all).</summary>
[ApiController]
[Route("api/admin")]
[Authorize(Policy = Policies.Staff)]
[Produces("application/json")]
public class AdminContentController(IAdminContentService content) : ControllerBase
{
    [HttpGet("books")]
    [Authorize(Policy = "perm:" + Permissions.BooksManage)]
    public async Task<ApiResponse<PagedResult<AdminBookDto>>> Books([FromQuery] string? search, [FromQuery] string? status, [FromQuery] int page = 1, [FromQuery] int pageSize = 25, CancellationToken ct = default)
        => ApiResponse<PagedResult<AdminBookDto>>.Ok(await content.BooksAsync(search, status, page, pageSize, ct));

    [HttpGet("books/{id:guid}")]
    [Authorize(Policy = "perm:" + Permissions.BooksManage)]
    public async Task<ApiResponse<AdminBookDto>> Book(Guid id, CancellationToken ct) => ApiResponse<AdminBookDto>.Ok(await content.GetBookAsync(id, ct));

    [HttpPost("books")]
    [Authorize(Policy = "perm:" + Permissions.BooksManage)]
    public async Task<ApiResponse<AdminBookDto>> CreateBook(UpsertBookRequest request, CancellationToken ct)
        => ApiResponse<AdminBookDto>.Ok(await content.CreateBookAsync(request, ct), "Draft saved.");

    [HttpPut("books/{id:guid}")]
    [Authorize(Policy = "perm:" + Permissions.BooksManage)]
    public async Task<ApiResponse<AdminBookDto>> UpdateBook(Guid id, UpsertBookRequest request, CancellationToken ct)
        => ApiResponse<AdminBookDto>.Ok(await content.UpdateBookAsync(id, request, ct), "Book saved.");

    /// <summary>Publish, unpublish (back to draft) or archive.</summary>
    [HttpPut("books/{id:guid}/status")]
    [Authorize(Policy = "perm:" + Permissions.BooksPublish)]
    public async Task<ApiResponse<AdminBookDto>> SetStatus(Guid id, SetBookStatusRequest request, CancellationToken ct)
        => ApiResponse<AdminBookDto>.Ok(await content.SetBookStatusAsync(id, request.Status, ct), $"Book {request.Status}.");

    [HttpPost("books/{id:guid}/file")]
    [Authorize(Policy = "perm:" + Permissions.BooksManage)]
    [RequestSizeLimit(105_000_000)]
    [RequestFormLimits(MultipartBodyLengthLimit = 105_000_000)]
    public async Task<ApiResponse<AdminBookDto>> UploadFile(Guid id, IFormFile file, CancellationToken ct)
        => ApiResponse<AdminBookDto>.Ok(await content.UploadBookFileAsync(id, file, ct), "Book file uploaded.");

    [HttpPost("books/{id:guid}/cover")]
    [Authorize(Policy = "perm:" + Permissions.BooksManage)]
    [RequestSizeLimit(6_000_000)]
    public async Task<ApiResponse<AdminBookDto>> UploadCover(Guid id, IFormFile file, CancellationToken ct)
        => ApiResponse<AdminBookDto>.Ok(await content.UploadCoverAsync(id, file, ct), "Cover uploaded.");

    [HttpGet("languages")]
    public async Task<ApiResponse<IReadOnlyList<LookupDto>>> Languages(CancellationToken ct) => ApiResponse<IReadOnlyList<LookupDto>>.Ok(await content.LanguagesAsync(ct));

    [HttpPost("languages")]
    [Authorize(Policy = "perm:" + Permissions.CatalogueManage)]
    public async Task<ApiResponse<LookupDto>> CreateLanguage(UpsertLookupRequest request, CancellationToken ct) => ApiResponse<LookupDto>.Ok(await content.UpsertLanguageAsync(null, request, ct), "Language added.");

    [HttpPut("languages/{id:guid}")]
    [Authorize(Policy = "perm:" + Permissions.CatalogueManage)]
    public async Task<ApiResponse<LookupDto>> UpdateLanguage(Guid id, UpsertLookupRequest request, CancellationToken ct) => ApiResponse<LookupDto>.Ok(await content.UpsertLanguageAsync(id, request, ct), "Language saved.");

    [HttpGet("genres")]
    public async Task<ApiResponse<IReadOnlyList<LookupDto>>> Genres(CancellationToken ct) => ApiResponse<IReadOnlyList<LookupDto>>.Ok(await content.GenresAsync(ct));

    [HttpPost("genres")]
    [Authorize(Policy = "perm:" + Permissions.CatalogueManage)]
    public async Task<ApiResponse<LookupDto>> CreateGenre(UpsertLookupRequest request, CancellationToken ct) => ApiResponse<LookupDto>.Ok(await content.UpsertGenreAsync(null, request, ct), "Genre added.");

    [HttpPut("genres/{id:guid}")]
    [Authorize(Policy = "perm:" + Permissions.CatalogueManage)]
    public async Task<ApiResponse<LookupDto>> UpdateGenre(Guid id, UpsertLookupRequest request, CancellationToken ct) => ApiResponse<LookupDto>.Ok(await content.UpsertGenreAsync(id, request, ct), "Genre saved.");

    [HttpGet("collections")]
    public async Task<ApiResponse<IReadOnlyList<CollectionDto>>> Collections(CancellationToken ct) => ApiResponse<IReadOnlyList<CollectionDto>>.Ok(await content.CollectionsAsync(ct));

    [HttpGet("collections/{id:guid}/books")]
    public async Task<ApiResponse<IReadOnlyList<Guid>>> CollectionBooks(Guid id, CancellationToken ct) => ApiResponse<IReadOnlyList<Guid>>.Ok(await content.CollectionBookIdsAsync(id, ct));

    [HttpPost("collections")]
    [Authorize(Policy = "perm:" + Permissions.CatalogueManage)]
    public async Task<ApiResponse<CollectionDto>> CreateCollection(UpsertCollectionRequest request, CancellationToken ct) => ApiResponse<CollectionDto>.Ok(await content.UpsertCollectionAsync(null, request, ct), "Collection created.");

    [HttpPut("collections/{id:guid}")]
    [Authorize(Policy = "perm:" + Permissions.CatalogueManage)]
    public async Task<ApiResponse<CollectionDto>> UpdateCollection(Guid id, UpsertCollectionRequest request, CancellationToken ct) => ApiResponse<CollectionDto>.Ok(await content.UpsertCollectionAsync(id, request, ct), "Collection saved.");
}

/// <summary>Platform operations for Amagoso staff.</summary>
[ApiController]
[Route("api/admin")]
[Authorize(Policy = Policies.Staff)]
[Produces("application/json")]
public class AdminPlatformController(IAdminPlatformService platform, IAppUserContext current) : ControllerBase
{
    [HttpGet("users")]
    [Authorize(Policy = "perm:" + Permissions.UsersManage)]
    public async Task<ApiResponse<PagedResult<AdminUserDto>>> Users([FromQuery] string? search, [FromQuery] string? role, [FromQuery] string? status, [FromQuery] int page = 1, [FromQuery] int pageSize = 25, CancellationToken ct = default)
        => ApiResponse<PagedResult<AdminUserDto>>.Ok(await platform.UsersAsync(search, role, status, page, pageSize, ct));

    [HttpGet("users/{id:guid}")]
    [Authorize(Policy = "perm:" + Permissions.UsersManage)]
    public async Task<ApiResponse<AdminUserDto>> GetUser(Guid id, CancellationToken ct) => ApiResponse<AdminUserDto>.Ok(await platform.GetUserAsync(id, ct));

    [HttpPut("users/{id:guid}/status")]
    [Authorize(Policy = "perm:" + Permissions.UsersManage)]
    public async Task<ApiResponse<object>> SetUserStatus(Guid id, SetStatusRequest request, CancellationToken ct)
    {
        var me = await current.GetUserAsync(ct);
        await platform.SetUserStatusAsync(me.Id, me.Role, id, request.Status, ct);
        return new ApiResponse<object>(true, "Account updated.", null);
    }

    [HttpGet("libraries")]
    [Authorize(Policy = "perm:" + Permissions.LibrariesManage)]
    public async Task<ApiResponse<PagedResult<AdminLibraryDto>>> Libraries([FromQuery] string? search, [FromQuery] string? status, [FromQuery] int page = 1, [FromQuery] int pageSize = 25, CancellationToken ct = default)
        => ApiResponse<PagedResult<AdminLibraryDto>>.Ok(await platform.LibrariesAsync(search, status, page, pageSize, ct));

    [HttpPost("libraries")]
    [Authorize(Policy = "perm:" + Permissions.LibrariesManage)]
    public async Task<ApiResponse<AdminLibraryDto>> CreateLibrary(CreateLibraryRequest request, CancellationToken ct)
        => ApiResponse<AdminLibraryDto>.Ok(await platform.CreateLibraryAsync(current.UserId, request, ct), "Library created.");

    [HttpPut("libraries/{id:guid}")]
    [Authorize(Policy = "perm:" + Permissions.LibrariesManage)]
    public async Task<ApiResponse<AdminLibraryDto>> UpdateLibrary(Guid id, UpdateLibraryRequest request, CancellationToken ct)
        => ApiResponse<AdminLibraryDto>.Ok(await platform.UpdateLibraryAsync(id, request, ct), "Library saved.");

    [HttpPut("libraries/{id:guid}/status")]
    [Authorize(Policy = "perm:" + Permissions.LibrariesManage)]
    public async Task<ApiResponse<AdminLibraryDto>> SetLibraryStatus(Guid id, SetLibraryStatusRequest request, CancellationToken ct)
        => ApiResponse<AdminLibraryDto>.Ok(await platform.SetLibraryStatusAsync(id, request.Status, ct), "Library status updated.");

    [HttpPost("libraries/{id:guid}/subscription")]
    [Authorize(Policy = "perm:" + Permissions.LibrariesManage)]
    public async Task<ApiResponse<AdminLibraryDto>> GrantSubscription(Guid id, GrantSubscriptionRequest request, CancellationToken ct)
        => ApiResponse<AdminLibraryDto>.Ok(await platform.GrantSubscriptionAsync(id, request, ct), "Subscription recorded.");

    [HttpPost("libraries/{id:guid}/admin")]
    [Authorize(Policy = "perm:" + Permissions.LibrariesManage)]
    public async Task<ApiResponse<MemberDto>> AssignAdmin(Guid id, InviteMemberRequest request, CancellationToken ct)
        => ApiResponse<MemberDto>.Ok(await platform.AssignLibraryAdminAsync(id, request, ct), "Library administrator assigned.");

    [HttpGet("transactions")]
    [Authorize(Policy = "perm:" + Permissions.TransactionsView)]
    public async Task<ApiResponse<PagedResult<TransactionDto>>> Transactions([FromQuery] TransactionQuery query, CancellationToken ct)
        => ApiResponse<PagedResult<TransactionDto>>.Ok(await platform.TransactionsAsync(query, ct));

    [HttpGet("reports")]
    [Authorize(Policy = "perm:" + Permissions.ReportsView)]
    public async Task<ApiResponse<PlatformReportDto>> Reports(CancellationToken ct) => ApiResponse<PlatformReportDto>.Ok(await platform.ReportAsync(ct));

    [HttpGet("audit")]
    [Authorize(Policy = "perm:" + Permissions.ReportsView)]
    public async Task<ApiResponse<PagedResult<AuditLogDto>>> Audit([FromQuery] string? action, [FromQuery] Guid? userId, [FromQuery] int page = 1, [FromQuery] int pageSize = 50, CancellationToken ct = default)
        => ApiResponse<PagedResult<AuditLogDto>>.Ok(await platform.AuditAsync(action, userId, page, pageSize, ct));
}

/// <summary>Super administrator only. Enforced on the server by policy, regardless of what the UI shows.</summary>
[ApiController]
[Route("api/super-admin")]
[Authorize(Policy = Policies.SuperAdmin)]
[Produces("application/json")]
public class SuperAdminController(ISuperAdminService service, IAppUserContext current) : ControllerBase
{
    [HttpPost("staff")]
    public async Task<ApiResponse<AdminUserDto>> CreateStaff(CreateStaffRequest request, CancellationToken ct)
        => ApiResponse<AdminUserDto>.Ok(await service.CreateStaffAsync(current.UserId, request, ct), "Staff account created. An invitation email has been sent.");

    [HttpPut("users/{id:guid}/role")]
    public async Task<ApiResponse<object>> SetRole(Guid id, SetRoleRequest request, CancellationToken ct)
    {
        await service.SetRoleAsync(current.UserId, id, request.Role, ct);
        return new ApiResponse<object>(true, "Role updated.", null);
    }

    [HttpPut("users/{id:guid}/permissions")]
    public async Task<ApiResponse<object>> SetPermissions(Guid id, SetPermissionsRequest request, CancellationToken ct)
    {
        await service.SetPermissionsAsync(current.UserId, id, request.Permissions, ct);
        return new ApiResponse<object>(true, "Permissions updated.", null);
    }

    [HttpGet("permissions")]
    public ApiResponse<IReadOnlyList<string>> AllPermissions() => ApiResponse<IReadOnlyList<string>>.Ok(Permissions.All);

    [HttpGet("plans")]
    public async Task<ApiResponse<IReadOnlyList<PlanDto>>> Plans(CancellationToken ct) => ApiResponse<IReadOnlyList<PlanDto>>.Ok(await service.PlansAsync(ct));

    [HttpPost("plans")]
    public async Task<ApiResponse<PlanDto>> CreatePlan(UpsertPlanRequest request, CancellationToken ct) => ApiResponse<PlanDto>.Ok(await service.UpsertPlanAsync(null, request, ct), "Plan created.");

    [HttpPut("plans/{id:guid}")]
    public async Task<ApiResponse<PlanDto>> UpdatePlan(Guid id, UpsertPlanRequest request, CancellationToken ct) => ApiResponse<PlanDto>.Ok(await service.UpsertPlanAsync(id, request, ct), "Plan saved.");

    [HttpGet("settings")]
    public async Task<ApiResponse<IReadOnlyList<SettingDto>>> Settings(CancellationToken ct) => ApiResponse<IReadOnlyList<SettingDto>>.Ok(await service.SettingsAsync(ct));

    [HttpPut("settings/{key}")]
    public async Task<ApiResponse<SettingDto>> UpsertSetting(string key, UpsertSettingRequest request, CancellationToken ct)
        => ApiResponse<SettingDto>.Ok(await service.UpsertSettingAsync(current.UserId, key, request.Value, ct), "Setting saved.");
}
