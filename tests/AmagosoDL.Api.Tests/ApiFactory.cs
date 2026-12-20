using System.Net.Http.Headers;
using System.Security.Claims;
using System.Text;
using AmagosoDL.Api.Data;
using AmagosoDL.Api.Integrations;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Tokens;

namespace AmagosoDL.Api.Tests;

/// <summary>
/// Runs the real API pipeline (routing, authentication events, policies, controllers) with:
/// an in-memory database, a locally signed JWT in place of Supabase's JWKS, and fakes for
/// Supabase Storage/Auth admin. The production token-validated hook still loads the role from the DB.
/// </summary>
public sealed class ApiFactory : WebApplicationFactory<Program>
{
    public const string Issuer = "https://test-project.supabase.local/auth/v1";
    public static readonly SymmetricSecurityKey SigningKey = new(Encoding.UTF8.GetBytes("amagoso-tests-signing-key-0123456789-abcdef"));
    private readonly string _dbName = $"api-{Guid.NewGuid():N}";

    public FakeStorage Storage { get; } = new();
    public FakeAuthAdmin AuthAdmin { get; } = new();
    public ErrorLogCollector Logs { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        // Placeholder only: Npgsql never connects because the DbContext is replaced below.
        builder.UseSetting("ConnectionStrings:DefaultConnection", "Host=127.0.0.1;Port=1;Database=unused;Username=unused;Password=unused");
        builder.UseSetting("SupabaseAuth:Issuer", Issuer);
        builder.UseSetting("Payments:Provider", "Dev");
        builder.UseSetting("Billing:MaintenanceEnabled", "false");
        builder.UseSetting("Payments:FrontendBaseUrl", "http://localhost:5173");

        builder.ConfigureLogging(l => l.AddProvider(Logs));
        builder.ConfigureTestServices(services =>
        {
            foreach (var d in services.Where(d =>
                         d.ServiceType == typeof(DbContextOptions<AppDbContext>) ||
                         d.ServiceType == typeof(DbContextOptions) ||
                         d.ServiceType == typeof(IDbContextFactory<AppDbContext>)).ToList())
                services.Remove(d);
            services.AddDbContext<AppDbContext>(o => o.UseInMemoryDatabase(_dbName));
            services.AddDbContextFactory<AppDbContext>(o => o.UseInMemoryDatabase(_dbName), ServiceLifetime.Scoped);

            services.AddScoped<IStorageService>(_ => Storage);
            services.AddScoped<ISupabaseAuthAdmin>(_ => AuthAdmin);

            services.PostConfigure<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme, o =>
            {
                var oidc = new OpenIdConnectConfiguration { Issuer = Issuer };
                oidc.SigningKeys.Add(SigningKey);
                o.Configuration = oidc;
                o.ConfigurationManager = new StaticConfigurationManager<OpenIdConnectConfiguration>(oidc);
                o.TokenValidationParameters.IssuerSigningKey = SigningKey;
            });
        });
    }

    public void Seed(Action<AppDbContext> seed)
    {
        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        seed(db);
        db.SaveChanges();
    }

    public T Query<T>(Func<AppDbContext, T> query)
    {
        using var scope = Services.CreateScope();
        return query(scope.ServiceProvider.GetRequiredService<AppDbContext>());
    }

    public static string Token(Guid userId, string? email = null, IDictionary<string, object>? extra = null, string? issuer = null, SecurityKey? key = null)
    {
        var claims = new Dictionary<string, object>
        {
            ["sub"] = userId.ToString(),
            ["email"] = email ?? $"{userId:N}@example.test",
            ["role"] = "authenticated",
            // Supabase sets aal2 after an authenticator-app check; tests default to that and
            // override with ["aal"] = "aal1" to exercise the second-factor rule.
            ["aal"] = "aal2",
        };
        if (extra is not null) foreach (var kv in extra) claims[kv.Key] = kv.Value;

        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = issuer ?? Issuer,
            Audience = "authenticated",
            Claims = claims,
            Expires = DateTime.UtcNow.AddMinutes(10),
            SigningCredentials = new SigningCredentials(key ?? SigningKey, SecurityAlgorithms.HmacSha256),
        });
    }

    public HttpClient ClientFor(Guid userId, string? email = null, IDictionary<string, object>? extra = null)
    {
        var client = CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", Token(userId, email, extra));
        return client;
    }
}

public sealed class FakeStorage : IStorageService
{
    public Task<string> CreateSignedUrlAsync(string objectPath, CancellationToken ct = default) =>
        Task.FromResult($"https://storage.test/signed/{objectPath}?token=short-lived");
    public Task UploadBookFileAsync(string objectPath, Stream content, string contentType, CancellationToken ct = default) => Task.CompletedTask;
    public Task<string> UploadCoverAsync(string objectPath, Stream content, string contentType, CancellationToken ct = default) =>
        Task.FromResult($"https://storage.test/public/{objectPath}");
}

public sealed class FakeAuthAdmin : ISupabaseAuthAdmin
{
    public Dictionary<string, Guid> Users { get; } = new(StringComparer.OrdinalIgnoreCase);
    public List<(Guid, bool)> Bans { get; } = [];

    public Task<Guid> InviteUserAsync(string email, IDictionary<string, string?> metadata, CancellationToken ct = default)
    {
        if (!Users.TryGetValue(email, out var id)) Users[email] = id = Guid.NewGuid();
        return Task.FromResult(id);
    }
    public Task<Guid?> FindUserIdByEmailAsync(string email, CancellationToken ct = default) =>
        Task.FromResult(Users.TryGetValue(email, out var id) ? id : (Guid?)null);
    public Task SetBannedAsync(Guid userId, bool banned, CancellationToken ct = default)
    {
        Bans.Add((userId, banned));
        return Task.CompletedTask;
    }
}

/// <summary>Collects server-side error logs so a failing test can show the real exception behind a 500.</summary>
public sealed class ErrorLogCollector : Microsoft.Extensions.Logging.ILoggerProvider
{
    public System.Collections.Concurrent.ConcurrentQueue<string> Errors { get; } = new();
    public Microsoft.Extensions.Logging.ILogger CreateLogger(string categoryName) => new Logger(this);
    public void Dispose() { }

    private sealed class Logger(ErrorLogCollector owner) : Microsoft.Extensions.Logging.ILogger
    {
        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
        public bool IsEnabled(Microsoft.Extensions.Logging.LogLevel logLevel) => logLevel >= Microsoft.Extensions.Logging.LogLevel.Error;
        public void Log<TState>(Microsoft.Extensions.Logging.LogLevel logLevel, Microsoft.Extensions.Logging.EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
        {
            if (IsEnabled(logLevel)) owner.Errors.Enqueue($"{formatter(state, exception)} {exception}");
        }
    }
}
