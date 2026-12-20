using System.Net.Http.Headers;
using System.Security.Claims;
using AmagosoDL.Api.Auth;
using AmagosoDL.Api.Data;
using AmagosoDL.Api.Domain;
using AmagosoDL.Api.Integrations;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.Routing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Npgsql;

namespace AmagosoDL.Api.Tests;

/// <summary>
/// The in-memory provider used by the other API tests accepts LINQ that PostgreSQL cannot run.
/// This sweep calls every GET endpoint against a real PostgreSQL database in a READ-ONLY session
/// (default_transaction_read_only=on, so nothing can be written) and fails on any server error.
/// It runs only when AMAGOSO_SWEEP_CONNECTION is set (an Npgsql connection string); otherwise it
/// returns immediately. Never point it at a database you are not allowed to read.
/// </summary>
public class SqlTranslationTests : IClassFixture<SqlTranslationTests.NpgsqlFactory>
{
    private readonly NpgsqlFactory _api;
    public SqlTranslationTests(NpgsqlFactory api) => _api = api;

    [Fact]
    public async Task Every_GET_endpoint_runs_on_PostgreSQL()
    {
        if (NpgsqlFactory.Connection is null) return; // opt-in: needs AMAGOSO_SWEEP_CONNECTION
        var routes = _api.Services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>()
            .Where(e => e.Metadata.GetMetadata<Microsoft.AspNetCore.Routing.HttpMethodMetadata>()?.HttpMethods.Contains("GET") == true)
            .Select(e => e.RoutePattern.RawText!)
            .Where(r => r.StartsWith("api/", StringComparison.OrdinalIgnoreCase))
            .Distinct().ToList();
        Assert.NotEmpty(routes);

        var client = _api.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", ApiFactory.Token(NpgsqlFactory.UserId));
        var failures = new List<string>();
        foreach (var route in routes)
        {
            var path = "/" + System.Text.RegularExpressions.Regex.Replace(route, @"\{([^}:]+)(:[^}]*)?\}", m =>
                m.Groups[2].Value.Contains("int") ? "1" : m.Groups[2].Value.Contains("guid") ? Guid.Empty.ToString() : "x");
            while (_api.Logs.Errors.TryDequeue(out _)) { }
            var response = await client.GetAsync(path);
            if ((int)response.StatusCode >= 500)
            {
                var error = _api.Logs.Errors.FirstOrDefault() ?? await response.Content.ReadAsStringAsync();
                failures.Add($"GET {path} -> {(int)response.StatusCode}: {error[..Math.Min(600, error.Length)]}");
            }
        }
        Assert.True(failures.Count == 0, $"{failures.Count} endpoint(s) failed on PostgreSQL:\n" + string.Join("\n\n", failures));
    }

    public sealed class NpgsqlFactory : WebApplicationFactory<Program>
    {
        public static readonly Guid UserId = Guid.TryParse(Environment.GetEnvironmentVariable("AMAGOSO_SWEEP_USER_ID"), out var u) ? u : Guid.Parse("11111111-1111-1111-1111-111111111111");
        public static readonly Guid LibraryId = Guid.TryParse(Environment.GetEnvironmentVariable("AMAGOSO_SWEEP_LIBRARY_ID"), out var l) ? l : Guid.Parse("22222222-2222-2222-2222-222222222222");
        public static readonly string? Connection = Environment.GetEnvironmentVariable("AMAGOSO_SWEEP_CONNECTION") is { Length: > 0 } c
            ? new NpgsqlConnectionStringBuilder(c) { Options = "-c default_transaction_read_only=on" }.ConnectionString : null;
        public ErrorLogCollector Logs { get; } = new();

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.UseEnvironment("Development");
            builder.UseSetting("ConnectionStrings:DefaultConnection", "Host=127.0.0.1;Port=1;Database=unused;Username=unused;Password=unused;Timeout=1");
            builder.UseSetting("SupabaseAuth:Issuer", ApiFactory.Issuer);
            builder.UseSetting("Payments:Provider", "Dev");
            builder.UseSetting("Billing:MaintenanceEnabled", "false");
            builder.UseSetting("Payments:FrontendBaseUrl", "http://localhost:5173");
            builder.ConfigureLogging(l => l.AddProvider(Logs));
            builder.ConfigureTestServices(services =>
            {
                // Same provider and enum mappings as production, minus connection retries.
                foreach (var d in services.Where(d => d.ServiceType == typeof(DbContextOptions<AppDbContext>) || d.ServiceType == typeof(DbContextOptions)
                             || d.ServiceType == typeof(IDbContextFactory<AppDbContext>)).ToList())
                    services.Remove(d);
                var ds = new NpgsqlDataSourceBuilder(Connection ?? "Host=127.0.0.1;Port=1;Database=unused;Username=unused;Password=unused;Timeout=1");
                ds.MapEnum<UserRole>("user_role"); ds.MapEnum<UserStatus>("user_status"); ds.MapEnum<BookStatus>("book_status");
                ds.MapEnum<LibraryStatus>("library_status"); ds.MapEnum<MemberRole>("member_role"); ds.MapEnum<SubscriptionStatus>("subscription_status");
                ds.MapEnum<PaymentStatus>("payment_status"); ds.MapEnum<PlanType>("plan_type"); ds.MapEnum<BillingInterval>("billing_interval");
                ds.MapEnum<InvoiceStatus>("invoice_status"); ds.MapEnum<SupportStatus>("support_status"); ds.MapEnum<SupportPriority>("support_priority");
                var dataSource = ds.Build();
                services.AddDbContext<AppDbContext>(o => o.UseNpgsql(dataSource));
                services.AddDbContextFactory<AppDbContext>(o => o.UseNpgsql(dataSource), ServiceLifetime.Scoped);

                services.AddScoped<IStorageService>(_ => new FakeStorage());
                services.AddScoped<ISupabaseAuthAdmin>(_ => new FakeAuthAdmin());
                // Identity without a database: a super administrator who also runs a library and passed MFA.
                services.AddScoped<IAppUserContext, SuperAdminContext>();
                services.PostConfigure<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme, o =>
                {
                    var oidc = new OpenIdConnectConfiguration { Issuer = ApiFactory.Issuer };
                    oidc.SigningKeys.Add(ApiFactory.SigningKey);
                    o.Configuration = oidc;
                    o.ConfigurationManager = new StaticConfigurationManager<OpenIdConnectConfiguration>(oidc);
                    o.TokenValidationParameters.IssuerSigningKey = ApiFactory.SigningKey;
                    o.Events = new JwtBearerEvents
                    {
                        OnTokenValidated = ctx =>
                        {
                            ((ClaimsIdentity)ctx.Principal!.Identity!).AddClaim(new Claim(AppClaims.Role, nameof(UserRole.SuperAdmin)));
                            return Task.CompletedTask;
                        },
                    };
                });
            });
        }
    }

    private sealed class SuperAdminContext : IAppUserContext
    {
        private static readonly AppUser User = new() { Id = NpgsqlFactory.UserId, Email = "sweep@example.test", Role = UserRole.SuperAdmin, Status = UserStatus.Active };
        public bool IsAuthenticated => true;
        public Guid UserId => User.Id;
        public Task<AppUser> GetUserAsync(CancellationToken ct = default) => Task.FromResult(User);
        public Task<bool> HasPermissionAsync(string permission, CancellationToken ct = default) => Task.FromResult(true);
        public Task<IReadOnlyList<string>> GetPermissionsAsync(CancellationToken ct = default) => Task.FromResult<IReadOnlyList<string>>(Permissions.All);
        public Task<Guid?> GetAdministeredLibraryIdAsync(CancellationToken ct = default) => Task.FromResult<Guid?>(NpgsqlFactory.LibraryId);
    }
}
