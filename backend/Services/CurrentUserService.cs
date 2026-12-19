using System.Security.Claims;

namespace AmagosoDL.Api.Services;

public interface ICurrentUserService
{
    bool IsAuthenticated();
    Guid? GetUserId();
    string? GetEmail();
    string? GetRole();
}

public class CurrentUserService : ICurrentUserService
{
    private readonly IHttpContextAccessor _httpContextAccessor;

    public CurrentUserService(IHttpContextAccessor httpContextAccessor)
    {
        _httpContextAccessor = httpContextAccessor;
    }

    public bool IsAuthenticated()
    {
        return _httpContextAccessor.HttpContext?.User?.Identity?.IsAuthenticated == true;
    }

    public Guid? GetUserId()
    {
        var principal = _httpContextAccessor.HttpContext?.User;
        var sub = principal?.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? principal?.FindFirstValue("sub");

        return Guid.TryParse(sub, out var id) ? id : null;
    }

    public string? GetEmail()
    {
        var principal = _httpContextAccessor.HttpContext?.User;
        return principal?.FindFirstValue(ClaimTypes.Email)
            ?? principal?.FindFirstValue("email");
    }

    public string? GetRole()
    {
        var principal = _httpContextAccessor.HttpContext?.User;
        return principal?.FindFirstValue(ClaimTypes.Role)
            ?? principal?.FindFirstValue("app_role")
            ?? principal?.FindFirstValue("role")
            ?? principal?.FindFirstValue("user_role");
    }
}
