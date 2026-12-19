using System.Security.Claims;
using AmagosoDL.Api.Data;
using AmagosoDL.Api.Domain;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace AmagosoDL.Api.Auth;

public static class Policies
{
    public const string Staff = "Staff";                 // super_admin or amagoso_staff
    public const string SuperAdmin = "SuperAdmin";
    public const string LibraryAdmin = "LibraryAdmin";   // library_admin with an active admin membership
    public static string Permission(string permission) => $"perm:{permission}";
}

/// <summary>Claim the API adds after verifying the token; its value is read from public.users.</summary>
public static class AppClaims
{
    public const string Role = "amagoso_role";
}

public static class AuthSetup
{
    /// <summary>
    /// Supabase Auth is the only identity provider. Tokens are verified against the project's JWKS
    /// (OIDC discovery at {issuer}/.well-known/openid-configuration); no shared secret is needed.
    /// </summary>
    public static IServiceCollection AddSupabaseAuthentication(this IServiceCollection services, IConfiguration config, IHostEnvironment env)
    {
        var issuer = config["SupabaseAuth:Issuer"];
        if (string.IsNullOrWhiteSpace(issuer))
            throw new InvalidOperationException("SupabaseAuth:Issuer is required (https://<project-ref>.supabase.co/auth/v1).");
        var audience = config["SupabaseAuth:Audience"] ?? "authenticated";

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                options.Authority = issuer;
                options.MetadataAddress = issuer.TrimEnd('/') + "/.well-known/openid-configuration";
                options.RequireHttpsMetadata = !env.IsDevelopment() || issuer.StartsWith("https://", StringComparison.Ordinal);
                options.MapInboundClaims = false;
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidIssuer = issuer,
                    ValidateAudience = true,
                    ValidAudience = audience,
                    ValidateLifetime = true,
                    ValidateIssuerSigningKey = true,
                    ClockSkew = TimeSpan.FromSeconds(30),
                    NameClaimType = "sub",
                    RoleClaimType = AppClaims.Role,
                };
                options.Events = new JwtBearerEvents { OnTokenValidated = AttachDatabaseIdentityAsync };
            });

        return services;
    }

    /// <summary>
    /// After the signature is verified: make sure a public.users profile exists (creating a plain
    /// individual_user profile on first sign-in), reject non-active accounts, and replace any role
    /// claims from the token with the role stored in the database.
    /// </summary>
    public static async Task AttachDatabaseIdentityAsync(TokenValidatedContext context)
    {
        if (context.Principal?.Identity is not ClaimsIdentity identity || !AppUserContext.TryGetUserId(context.Principal, out var userId))
        {
            context.Fail("Token has no valid subject.");
            return;
        }

        var db = context.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
        var ct = context.HttpContext.RequestAborted;
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, ct);

        if (user is null)
        {
            var email = identity.FindFirst("email")?.Value;
            if (string.IsNullOrWhiteSpace(email))
            {
                context.Fail("Token has no email.");
                return;
            }
            user = await ProfileProvisioning.CreateIndividualProfileAsync(db, userId, email, identity, ct);
        }

        if (user.Status != UserStatus.Active)
        {
            context.Fail("Account is not active.");
            return;
        }

        foreach (var claim in identity.FindAll(c => c.Type is "role" or "app_role" or "user_role" or AppClaims.Role).ToList())
            identity.RemoveClaim(claim);
        identity.AddClaim(new Claim(AppClaims.Role, user.Role.ToString()));
    }

    public static IServiceCollection AddAmagosoAuthorization(this IServiceCollection services)
    {
        services.AddScoped<IAuthorizationHandler, PermissionHandler>();
        services.AddScoped<IAuthorizationHandler, LibraryAdminHandler>();
        services.AddAuthorization(options =>
        {
            options.AddPolicy(Policies.Staff, p => p.RequireAuthenticatedUser()
                .RequireClaim(AppClaims.Role, nameof(UserRole.SuperAdmin), nameof(UserRole.AmagosoStaff)));
            options.AddPolicy(Policies.SuperAdmin, p => p.RequireAuthenticatedUser()
                .RequireClaim(AppClaims.Role, nameof(UserRole.SuperAdmin)));
            options.AddPolicy(Policies.LibraryAdmin, p => p.RequireAuthenticatedUser().AddRequirements(new LibraryAdminRequirement()));
            foreach (var permission in Permissions.All)
            {
                options.AddPolicy(Policies.Permission(permission), p => p.RequireAuthenticatedUser()
                    .RequireClaim(AppClaims.Role, nameof(UserRole.SuperAdmin), nameof(UserRole.AmagosoStaff))
                    .AddRequirements(new PermissionRequirement(permission)));
            }
        });
        return services;
    }
}

public static class ProfileProvisioning
{
    /// <summary>First sign-in: a plain reader profile. Elevated roles are only granted by admins.</summary>
    public static async Task<AppUser> CreateIndividualProfileAsync(AppDbContext db, Guid userId, string email, ClaimsIdentity identity, CancellationToken ct)
    {
        string? Meta(string key)
        {
            var json = identity.FindFirst("user_metadata")?.Value;
            if (string.IsNullOrWhiteSpace(json)) return null;
            try
            {
                using var doc = System.Text.Json.JsonDocument.Parse(json);
                return doc.RootElement.TryGetProperty(key, out var v) && v.ValueKind == System.Text.Json.JsonValueKind.String ? v.GetString() : null;
            }
            catch (System.Text.Json.JsonException) { return null; }
        }

        var user = new AppUser
        {
            Id = userId,
            Email = email.Trim(),
            FirstName = Meta("first_name")?.Trim(),
            LastName = Meta("last_name")?.Trim(),
            Role = UserRole.IndividualUser,
            Status = UserStatus.Active,
        };
        db.Users.Add(user);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            // A database trigger or a concurrent request created it first.
            db.ChangeTracker.Clear();
            return await db.Users.AsNoTracking().FirstAsync(u => u.Id == userId, ct);
        }
        db.Entry(user).State = EntityState.Detached;
        return user;
    }
}

public sealed record PermissionRequirement(string Permission) : IAuthorizationRequirement;

public sealed class PermissionHandler(IAppUserContext current) : AuthorizationHandler<PermissionRequirement>
{
    protected override async Task HandleRequirementAsync(AuthorizationHandlerContext context, PermissionRequirement requirement)
    {
        if (current.IsAuthenticated && await current.HasPermissionAsync(requirement.Permission))
            context.Succeed(requirement);
    }
}

public sealed record LibraryAdminRequirement : IAuthorizationRequirement;

public sealed class LibraryAdminHandler(IAppUserContext current) : AuthorizationHandler<LibraryAdminRequirement>
{
    protected override async Task HandleRequirementAsync(AuthorizationHandlerContext context, LibraryAdminRequirement requirement)
    {
        if (current.IsAuthenticated && await current.GetAdministeredLibraryIdAsync() is not null)
            context.Succeed(requirement);
    }
}
