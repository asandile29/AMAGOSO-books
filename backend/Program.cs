using System.Text.Json.Serialization;
using AmagosoDL.Api.Auth;
using AmagosoDL.Api.Common;
using AmagosoDL.Api.Configuration;
using AmagosoDL.Api.Data;
using AmagosoDL.Api.Domain;
using AmagosoDL.Api.Integrations;
using AmagosoDL.Api.Middleware;
using AmagosoDL.Api.Services;
using System.Threading.RateLimiting;
using AmagosoDL.Api.Controllers;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.OpenApi.Models;
using Npgsql;

var builder = WebApplication.CreateBuilder(args);
var config = builder.Configuration;
var env = builder.Environment;

// ------------------------------------------------------------------ database (Supabase Postgres)
// No in-memory fallback: the API must run against the real database. Schema changes are SQL
// migrations in /supabase/migrations — EnsureCreated/Migrate are never called.
var (connectionString, connectionSource) = PostgresConnectionStringResolver.Resolve(config);
var dataSourceBuilder = new NpgsqlDataSourceBuilder(connectionString);
dataSourceBuilder.MapEnum<UserRole>("user_role");
dataSourceBuilder.MapEnum<UserStatus>("user_status");
dataSourceBuilder.MapEnum<BookStatus>("book_status");
dataSourceBuilder.MapEnum<LibraryStatus>("library_status");
dataSourceBuilder.MapEnum<MemberRole>("member_role");
dataSourceBuilder.MapEnum<SubscriptionStatus>("subscription_status");
dataSourceBuilder.MapEnum<PaymentStatus>("payment_status");
dataSourceBuilder.MapEnum<PlanType>("plan_type");
dataSourceBuilder.MapEnum<BillingInterval>("billing_interval");
dataSourceBuilder.MapEnum<InvoiceStatus>("invoice_status");
dataSourceBuilder.MapEnum<SupportStatus>("support_status");
dataSourceBuilder.MapEnum<SupportPriority>("support_priority");
var dataSource = dataSourceBuilder.Build();

void ConfigureDb(DbContextOptionsBuilder o) =>
    o.UseNpgsql(dataSource, npg => npg.EnableRetryOnFailure(3)).UseQueryTrackingBehavior(QueryTrackingBehavior.TrackAll);
builder.Services.AddDbContext<AppDbContext>(ConfigureDb);
builder.Services.AddDbContextFactory<AppDbContext>(ConfigureDb, ServiceLifetime.Scoped);

// ------------------------------------------------------------------ options
builder.Services.Configure<SupabaseOptions>(config.GetSection("Supabase"));
builder.Services.Configure<PaymentOptions>(config.GetSection("Payments"));
var paymentProvider = config["Payments:Provider"] ?? "PayFast";
if (paymentProvider.Equals("Dev", StringComparison.OrdinalIgnoreCase) && !env.IsDevelopment())
    throw new InvalidOperationException("Payments:Provider=Dev is only allowed in the Development environment.");

// ------------------------------------------------------------------ auth
builder.Services.AddHttpContextAccessor();
builder.Services.AddSupabaseAuthentication(config, env);
builder.Services.AddAmagosoAuthorization();
builder.Services.AddScoped<IAppUserContext, AppUserContext>();

// ------------------------------------------------------------------ application services
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddScoped<IBookAccessService, BookAccessService>();
builder.Services.AddScoped<ICatalogueService, CatalogueService>();
builder.Services.AddScoped<IReaderService, ReaderService>();
builder.Services.AddScoped<IPaymentService, PaymentService>();
builder.Services.AddScoped<ILibraryAdminService, LibraryAdminService>();
builder.Services.AddScoped<IAdminContentService, AdminContentService>();
builder.Services.AddScoped<IAdminPlatformService, AdminPlatformService>();
builder.Services.AddScoped<ISuperAdminService, SuperAdminService>();
builder.Services.AddScoped<IAuditService, AuditService>();
builder.Services.AddScoped<INotificationService, NotificationService>();
builder.Services.AddScoped<IInvitationService, InvitationService>();
builder.Services.AddScoped<IBillingService, BillingService>();
builder.Services.AddScoped<IOperationsService, OperationsService>();
builder.Services.AddScoped<ISupportService, SupportService>();
if (config.GetValue("Billing:MaintenanceEnabled", true)) builder.Services.AddHostedService<BillingMaintenanceService>();

builder.Services.AddHttpClient<SupabaseHttp>(c => c.Timeout = TimeSpan.FromSeconds(60));
builder.Services.AddScoped<IStorageService>(sp => sp.GetRequiredService<SupabaseHttp>());
builder.Services.AddScoped<ISupabaseAuthAdmin>(sp => sp.GetRequiredService<SupabaseHttp>());
if (paymentProvider.Equals("Dev", StringComparison.OrdinalIgnoreCase))
{
    builder.Services.AddScoped<IPaymentGateway, DevPaymentGateway>();
}
else
{
    builder.Services.AddHttpClient<PayFastGateway>(c => c.Timeout = TimeSpan.FromSeconds(20));
    builder.Services.AddScoped<IPaymentGateway>(sp => sp.GetRequiredService<PayFastGateway>());
}

// ------------------------------------------------------------------ web
builder.Services.AddControllers()
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()))
    .ConfigureApiBehaviorOptions(o =>
    {
        // Consistent envelope for model validation failures.
        o.InvalidModelStateResponseFactory = ctx =>
        {
            var message = string.Join(" ", ctx.ModelState.Values.SelectMany(v => v.Errors).Select(e => e.ErrorMessage).Where(m => !string.IsNullOrWhiteSpace(m)).Distinct());
            return new BadRequestObjectResult(new ApiResponse<object>(false, string.IsNullOrWhiteSpace(message) ? "The request is invalid." : message, null, "VALIDATION_FAILED"));
        };
    });
builder.Services.AddProblemDetails();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo { Title = "Amagoso Books API", Version = "v1", Description = "Catalogue, reading, payments and administration for Amagoso Books." });
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization", Type = SecuritySchemeType.Http, Scheme = "bearer", BearerFormat = "JWT", In = ParameterLocation.Header,
        Description = "Supabase access token",
    });
    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        { new OpenApiSecurityScheme { Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" } }, Array.Empty<string>() },
    });
});

// ------------------------------------------------------------------ rate limiting (abuse protection)
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.OnRejected = async (ctx, ct) =>
    {
        ctx.HttpContext.Response.ContentType = "application/json";
        await ctx.HttpContext.Response.WriteAsJsonAsync(new ApiResponse<object>(false, "Too many requests. Please wait a moment and try again.", null, "RATE_LIMITED"), ct);
    };
    // Anonymous forms: per client IP. Signed-in actions: per user id.
    static string Partition(HttpContext c) => AppUserContext.TryGetUserId(c.User, out var id) ? $"u:{id}" : $"ip:{c.Connection.RemoteIpAddress}";
    o.AddPolicy(RateLimits.PublicForms, c => RateLimitPartition.GetFixedWindowLimiter(Partition(c),
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 5, Window = TimeSpan.FromMinutes(10), QueueLimit = 0 }));
    o.AddPolicy(RateLimits.Payments, c => RateLimitPartition.GetFixedWindowLimiter(Partition(c),
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
});

builder.Services.AddCors(o => o.AddPolicy("frontend", p =>
{
    var origins = config.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? ["http://localhost:5173"];
    p.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod();
}));
builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    o.KnownNetworks.Clear();
    o.KnownProxies.Clear();
});

var app = builder.Build();

app.Logger.LogInformation("Database connection from {Source}. Payment provider: {Provider}.", connectionSource, paymentProvider);

app.UseForwardedHeaders();
app.UseMiddleware<ApiExceptionHandlingMiddleware>();
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(c => c.SwaggerEndpoint("/swagger/v1/swagger.json", "Amagoso Books API v1"));
}
else
{
    app.UseHsts();
    app.UseHttpsRedirection();
}
app.UseCors("frontend");
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
app.MapControllers();

app.Run();

public partial class Program;
