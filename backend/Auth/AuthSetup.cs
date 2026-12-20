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
    public const string Staff = "Staff";                         // super_admin or amagoso_staff
    public const string Operations = "Operations";               // super_admin or library_operations_admin
    public const string Employee = "Employee";                   // any Amagoso employee
    public const string SuperAdmin = "SuperAdmin";
    public const string LibraryAdmin = "LibraryAdmin";           // library_admin with an active admin membership
    public static string Permission(string permission) => $"perm:{permission}";
    /// <summary>Policy satisfied by ANY of the listed permissions, e.g. "perm:libraries.manage|reports.view".</summary>
    public const string LibrariesRead = "perm:" + Permissions.LibrariesManage + "|" + Permissions.ReportsView;
    public const string TicketsWork = "perm:" + Permissions.SupportManage + "|" + Permissions.SupportContent;
    public const string PaymentsRead = "perm:" + Permissions.TransactionsView + "|" + Permissions.BillingManage;
    public const string PaymentsVerifyRead = "perm:" + Permissions.PaymentsVerify + "|" + Permissions.BillingManage;
    public const string RefundsRead = "perm:" + Permissions.RefundsRequest + "|" + Permissions.BillingManage;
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
        services.AddSingleton<IAuthorizationHandler, MfaHandler>();
        services.AddSingleton<Microsoft.AspNetCore.Authorization.IAuthorizationMiddlewareResultHandler, MfaAwareResultHandler>();
        services.AddAuthorization(options =>
        {
            // Plain [Authorize] endpoints: any signed-in user, but non-reader roles need an authenticator-app session.
            options.DefaultPolicy = new AuthorizationPolicyBuilder().RequireAuthenticatedUser().AddRequirements(new MfaRequirement()).Build();
            options.AddPolicy(Policies.Staff, p => p.RequireAuthenticatedUser().AddRequirements(new MfaRequirement())
                .RequireClaim(AppClaims.Role, nameof(UserRole.SuperAdmin), nameof(UserRole.AmagosoStaff)));
            options.AddPolicy(Policies.Operations, p => p.RequireAuthenticatedUser().AddRequirements(new MfaRequirement())
                .RequireClaim(AppClaims.Role, nameof(UserRole.SuperAdmin), nameof(UserRole.LibraryOperationsAdmin)));
            options.AddPolicy(Policies.Employee, p => p.RequireAuthenticatedUser().AddRequirements(new MfaRequirement())
                .RequireClaim(AppClaims.Role, EmployeeRoles));
            options.AddPolicy(Policies.SuperAdmin, p => p.RequireAuthenticatedUser().AddRequirements(new MfaRequirement())
                .RequireClaim(AppClaims.Role, nameof(UserRole.SuperAdmin)));
            options.AddPolicy(Policies.LibraryAdmin, p => p.RequireAuthenticatedUser().AddRequirements(new MfaRequirement(), new LibraryAdminRequirement()));
            foreach (var permission in Permissions.All)
                AddPermissionPolicy(options, Policies.Permission(permission), permission);
            AddPermissionPolicy(options, Policies.LibrariesRead, Permissions.LibrariesManage, Permissions.ReportsView);
            AddPermissionPolicy(options, Policies.TicketsWork, Permissions.SupportManage, Permissions.SupportContent);
            AddPermissionPolicy(options, Policies.PaymentsRead, Permissions.TransactionsView, Permissions.BillingManage);
            AddPermissionPolicy(options, Policies.PaymentsVerifyRead, Permissions.PaymentsVerify, Permissions.BillingManage);
            AddPermissionPolicy(options, Policies.RefundsRead, Permissions.RefundsRequest, Permissions.BillingManage);
        });
        return services;
    }

    private static readonly string[] EmployeeRoles =
        [nameof(UserRole.SuperAdmin), nameof(UserRole.AmagosoStaff), nameof(UserRole.LibraryOperationsAdmin)];

    /// <summary>Employee role AND at least one of the permissions (held per person in staff_permissions).</summary>
    private static void AddPermissionPolicy(AuthorizationOptions options, string name, params string[] anyOf) =>
        options.AddPolicy(name, p => p.RequireAuthenticatedUser()
            .RequireClaim(AppClaims.Role, EmployeeRoles)
            .AddRequirements(new MfaRequirement(), new PermissionRequirement(anyOf)));
}

/// <summary>
/// Authenticator-app (TOTP) sign-in for every role except readers. Supabase Auth puts
/// <c>aal: "aal2"</c> in the JWT once the user has verified a second factor in this session;
/// the claim is part of the signed token, so it cannot be forged by the client.
/// </summary>
public static class Mfa
{
    public const string AssuranceClaim = "aal";
    public const string Verified = "aal2";
    public const string ErrorCode = "MFA_REQUIRED";

    public static bool IsRequiredFor(UserRole role) => role is not (UserRole.IndividualUser or UserRole.LibraryUser);

    public static bool IsVerified(ClaimsPrincipal user) => user.FindFirst(AssuranceClaim)?.Value == Verified;
}

/// <summary>Lets a non-reader call this endpoint before completing the second factor (only "who am I").</summary>
[AttributeUsage(AttributeTargets.Method | AttributeTargets.Class)]
public sealed class AllowWithoutMfaAttribute : Attribute;

public sealed record MfaRequirement : IAuthorizationRequirement;

public sealed class MfaHandler : AuthorizationHandler<MfaRequirement>
{
    protected override Task HandleRequirementAsync(AuthorizationHandlerContext context, MfaRequirement requirement)
    {
        var roleClaim = context.User.FindFirst(AppClaims.Role)?.Value;
        var exempt = context.Resource is HttpContext http && http.GetEndpoint()?.Metadata.GetMetadata<AllowWithoutMfaAttribute>() is not null;
        if (Mfa.IsVerified(context.User) || exempt
            || (Enum.TryParse<UserRole>(roleClaim, out var role) && !Mfa.IsRequiredFor(role)))
            context.Succeed(requirement);
        return Task.CompletedTask;
    }
}

/// <summary>Returns a clear MFA_REQUIRED error (instead of a bare 403) so the app can ask for the code.</summary>
public sealed class MfaAwareResultHandler : Microsoft.AspNetCore.Authorization.IAuthorizationMiddlewareResultHandler
{
    private readonly Microsoft.AspNetCore.Authorization.Policy.AuthorizationMiddlewareResultHandler _default = new();

    public async Task HandleAsync(RequestDelegate next, HttpContext context, AuthorizationPolicy policy, Microsoft.AspNetCore.Authorization.Policy.PolicyAuthorizationResult authorizeResult)
    {
        if (authorizeResult.Forbidden && authorizeResult.AuthorizationFailure?.FailedRequirements.OfType<MfaRequirement>().Any() == true)
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            await context.Response.WriteAsJsonAsync(new Common.ApiResponse<object>(false,
                "Verify with your authenticator app to continue.", null, Mfa.ErrorCode), context.RequestAborted);
            return;
        }
        await _default.HandleAsync(next, context, policy, authorizeResult);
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

public sealed class PermissionRequirement(params string[] anyOf) : IAuthorizationRequirement
{
    public IReadOnlyList<string> AnyOf { get; } = anyOf;
}

public sealed class PermissionHandler(IAppUserContext current) : AuthorizationHandler<PermissionRequirement>
{
    protected override async Task HandleRequirementAsync(AuthorizationHandlerContext context, PermissionRequirement requirement)
    {
        if (!current.IsAuthenticated) return;
        var held = await current.GetPermissionsAsync();
        if (requirement.AnyOf.Any(held.Contains)) context.Succeed(requirement);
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
