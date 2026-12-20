using System.Security.Claims;
using AmagosoDL.Api.Common;
using AmagosoDL.Api.Data;
using AmagosoDL.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace AmagosoDL.Api.Auth;

/// <summary>
/// The signed-in user as known to the database. Identity (user id) comes from the verified
/// Supabase JWT; role, status, permissions and library come from public.users and related
/// tables. Token role claims and client input are never trusted.
/// </summary>
public interface IAppUserContext
{
    bool IsAuthenticated { get; }
    Guid UserId { get; }
    Task<AppUser> GetUserAsync(CancellationToken ct = default);
    Task<bool> HasPermissionAsync(string permission, CancellationToken ct = default);
    Task<IReadOnlyList<string>> GetPermissionsAsync(CancellationToken ct = default);
    /// <summary>The library this user administers (active library_admin membership), or null.</summary>
    Task<Guid?> GetAdministeredLibraryIdAsync(CancellationToken ct = default);
}

public class AppUserContext(IHttpContextAccessor accessor, AppDbContext db) : IAppUserContext
{
    private AppUser? _user;
    private IReadOnlyList<string>? _permissions;
    private Guid? _libraryId;
    private bool _libraryLoaded;

    private ClaimsPrincipal? Principal => accessor.HttpContext?.User;

    public bool IsAuthenticated => Principal?.Identity?.IsAuthenticated == true && TryGetUserId(Principal, out _);

    public Guid UserId => TryGetUserId(Principal, out var id) ? id : throw new ForbiddenException("Sign in required.");

    public async Task<AppUser> GetUserAsync(CancellationToken ct = default)
    {
        if (_user is not null) return _user;
        var id = UserId;
        _user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == id, ct)
            ?? throw new ForbiddenException("Your account profile was not found.");
        return _user;
    }

    public async Task<IReadOnlyList<string>> GetPermissionsAsync(CancellationToken ct = default)
    {
        if (_permissions is not null) return _permissions;
        var user = await GetUserAsync(ct);
        // Stored grants are intersected with what the role may hold, so a stale row left from a
        // previous role can never widen access.
        var grantable = Permissions.GrantableTo(user.Role);
        _permissions = user.Role switch
        {
            UserRole.SuperAdmin => Permissions.All,
            UserRole.AmagosoStaff or UserRole.LibraryOperationsAdmin => (await db.StaffPermissions.AsNoTracking()
                .Where(p => p.UserId == user.Id).Select(p => p.Permission).ToListAsync(ct)).Where(grantable.Contains).ToList(),
            _ => Array.Empty<string>(),
        };
        return _permissions;
    }

    public async Task<bool> HasPermissionAsync(string permission, CancellationToken ct = default)
        => (await GetPermissionsAsync(ct)).Contains(permission);

    public async Task<Guid?> GetAdministeredLibraryIdAsync(CancellationToken ct = default)
    {
        if (_libraryLoaded) return _libraryId;
        var user = await GetUserAsync(ct);
        _libraryId = user.Role == UserRole.LibraryAdmin
            ? await db.LibraryMembers.AsNoTracking()
                .Where(m => m.UserId == user.Id && m.Role == MemberRole.LibraryAdmin && m.Status == UserStatus.Active)
                .OrderBy(m => m.CreatedAt)
                .Select(m => (Guid?)m.LibraryId)
                .FirstOrDefaultAsync(ct)
            : null;
        _libraryLoaded = true;
        return _libraryId;
    }

    public static bool TryGetUserId(ClaimsPrincipal? principal, out Guid id)
    {
        var sub = principal?.FindFirstValue("sub") ?? principal?.FindFirstValue(ClaimTypes.NameIdentifier);
        return Guid.TryParse(sub, out id);
    }
}
