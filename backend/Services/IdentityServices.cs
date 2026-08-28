using AmagosoDL.Api.Data;
using AmagosoDL.Api.DTOs;
using AmagosoDL.Api.Models;
using AmagosoDL.Api.Security;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace AmagosoDL.Api.Services;

public interface IAuthService
{
    Task<AuthResponse?> LoginAsync(LoginRequest req);
    Task<AuthResponse?> RegisterAsync(RegisterRequest req);
}

public interface IUserAccountService
{
    Task<CurrentUserDto?> GetCurrentUserAsync(string userId);
    Task<List<LibraryUserDto>> GetTenantUsersAsync(string role, string? organisationId);
    Task<CreatedLibraryUserResponse?> CreateTenantUserAsync(CreateLibraryUserRequest req, string role, string? organisationId);
}

public class AuthService : IAuthService
{
    private readonly AppDbContext _db;
    private readonly IPasswordHasher<AccountUser> _hasher;
    private readonly IJwtTokenFactory _tokens;

    public AuthService(AppDbContext db, IPasswordHasher<AccountUser> hasher, IJwtTokenFactory tokens)
    {
        _db = db;
        _hasher = hasher;
        _tokens = tokens;
    }

    public async Task<AuthResponse?> LoginAsync(LoginRequest req)
    {
        var user = await _db.AccountUsers
            .Include(x => x.Organisation)
            .FirstOrDefaultAsync(x => x.Email == req.Email);

        if (user is null || user.Status != UserStatuses.Active)
        {
            return null;
        }

        var verify = _hasher.VerifyHashedPassword(user, user.PasswordHash, req.Password);
        if (verify == PasswordVerificationResult.Failed)
        {
            return null;
        }

        var token = _tokens.CreateToken(user);
        return new AuthResponse(
            user.Id.ToString(),
            user.FullName,
            user.Email,
            user.Role,
            token,
            user.OrganisationId?.ToString(),
            user.Organisation?.Name);
    }

    public async Task<AuthResponse?> RegisterAsync(RegisterRequest req)
    {
        var existing = await _db.AccountUsers.AnyAsync(x => x.Email == req.Email);
        if (existing)
        {
            return null;
        }

        var isLibraryRole = req.Role is UserRoles.LibraryAdmin or UserRoles.LibraryUser;

        Organisation? org = null;
        if (isLibraryRole)
        {
            if (string.IsNullOrWhiteSpace(req.Institution))
            {
                return null;
            }

            org = await _db.Organisations.FirstOrDefaultAsync(x => x.Name == req.Institution);
            if (org is null)
            {
                org = new Organisation
                {
                    Name = req.Institution,
                    Type = "LIBRARY",
                    Status = "PENDING",
                };
                _db.Organisations.Add(org);
                await _db.SaveChangesAsync();
            }
        }

        var (firstName, lastName) = SplitName(req.Name);
        var user = new AccountUser
        {
            FirstName = firstName,
            LastName = lastName,
            Email = req.Email.Trim(),
            Username = req.Email.Split('@')[0],
            Role = NormalizeRole(req.Role),
            OrganisationId = org?.Id,
            Status = UserStatuses.Active,
        };

        user.PasswordHash = _hasher.HashPassword(user, req.Password);

        _db.AccountUsers.Add(user);
        await _db.SaveChangesAsync();

        user.Organisation = org;
        var token = _tokens.CreateToken(user);

        return new AuthResponse(
            user.Id.ToString(),
            user.FullName,
            user.Email,
            user.Role,
            token,
            user.OrganisationId?.ToString(),
            user.Organisation?.Name);
    }

    private static string NormalizeRole(string inputRole)
    {
        return inputRole.Trim().ToUpperInvariant() switch
        {
            "ADMIN" => UserRoles.SuperAdmin,
            "LIBRARIAN" => UserRoles.LibraryAdmin,
            "READER" => UserRoles.LibraryUser,
            "AUTHOR" => UserRoles.IndividualUser,
            var role when UserRoles.All.Contains(role) => role,
            _ => UserRoles.IndividualUser,
        };
    }

    private static (string FirstName, string LastName) SplitName(string fullName)
    {
        var clean = fullName.Trim();
        var parts = clean.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length == 0)
        {
            return ("Reader", "User");
        }

        if (parts.Length == 1)
        {
            return (parts[0], string.Empty);
        }

        return (parts[0], string.Join(' ', parts.Skip(1)));
    }
}

public class UserAccountService : IUserAccountService
{
    private readonly AppDbContext _db;
    private readonly IPasswordHasher<AccountUser> _hasher;

    public UserAccountService(AppDbContext db, IPasswordHasher<AccountUser> hasher)
    {
        _db = db;
        _hasher = hasher;
    }

    public async Task<CurrentUserDto?> GetCurrentUserAsync(string userId)
    {
        if (!Guid.TryParse(userId, out var parsedUserId))
        {
            return null;
        }

        var user = await _db.AccountUsers.Include(x => x.Organisation).FirstOrDefaultAsync(x => x.Id == parsedUserId);
        if (user is null)
        {
            return null;
        }

        return new CurrentUserDto(
            user.Id.ToString(),
            user.FullName,
            user.Email,
            user.Role,
            user.OrganisationId?.ToString(),
            user.Organisation?.Name);
    }

    public async Task<List<LibraryUserDto>> GetTenantUsersAsync(string role, string? organisationId)
    {
        var query = _db.AccountUsers.AsQueryable();

        if (role != UserRoles.SuperAdmin)
        {
            if (!Guid.TryParse(organisationId, out var orgId))
            {
                return new List<LibraryUserDto>();
            }

            query = query.Where(x => x.OrganisationId == orgId);
        }

        var users = await query
            .OrderBy(x => x.FirstName)
            .ThenBy(x => x.LastName)
            .Take(500)
            .ToListAsync();

        return users.Select(ToDto).ToList();
    }

    public async Task<CreatedLibraryUserResponse?> CreateTenantUserAsync(CreateLibraryUserRequest req, string role, string? organisationId)
    {
        if (role != UserRoles.LibraryAdmin && role != UserRoles.SuperAdmin)
        {
            return null;
        }

        Guid? orgId = null;
        if (role != UserRoles.SuperAdmin)
        {
            if (!Guid.TryParse(organisationId, out var parsedOrgId))
            {
                return null;
            }

            orgId = parsedOrgId;
        }

        var exists = await _db.AccountUsers.AnyAsync(x => x.Email == req.Email || x.Username == req.Username);
        if (exists)
        {
            return null;
        }

        var generatedPassword = req.GeneratePassword ? GenerateTemporaryPassword() : req.TemporaryPassword;
        if (string.IsNullOrWhiteSpace(generatedPassword) || generatedPassword.Length < 10)
        {
            return null;
        }

        var user = new AccountUser
        {
            FirstName = req.FirstName.Trim(),
            LastName = req.LastName.Trim(),
            Email = req.Email.Trim(),
            Username = req.Username.Trim(),
            Role = NormalizeUserRole(req.Role),
            OrganisationId = orgId,
            ReferenceNumber = req.ReferenceNumber,
            PhoneNumber = req.PhoneNumber,
            Status = UserStatuses.Active,
        };

        user.PasswordHash = _hasher.HashPassword(user, generatedPassword);
        _db.AccountUsers.Add(user);
        await _db.SaveChangesAsync();

        return new CreatedLibraryUserResponse(ToDto(user), generatedPassword);
    }

    private static LibraryUserDto ToDto(AccountUser user)
    {
        return new LibraryUserDto(
            user.Id.ToString(),
            user.FirstName,
            user.LastName,
            user.Email,
            user.Username,
            user.Role,
            user.Status,
            user.ReferenceNumber,
            user.PhoneNumber,
            user.CreatedAtUtc.ToString("O"));
    }

    private static string NormalizeUserRole(string role)
    {
        return role.Trim().ToUpperInvariant() switch
        {
            "LIBRARY_ADMIN" => UserRoles.LibraryAdmin,
            "LIBRARY_USER" => UserRoles.LibraryUser,
            _ => UserRoles.LibraryUser,
        };
    }

    private static string GenerateTemporaryPassword()
    {
        var bytes = Guid.NewGuid().ToByteArray();
        return $"Ama!{Convert.ToHexString(bytes)[..10]}";
    }
}
