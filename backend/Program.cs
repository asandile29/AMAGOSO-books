using System.Text;
using System.Security.Claims;
using AmagosoDL.Api.Configuration;
using AmagosoDL.Api.Data;
using AmagosoDL.Api.Repositories;
using AmagosoDL.Api.Security;
using AmagosoDL.Api.Services;
using AmagosoDL.Api.Models;
using AmagosoDL.Api.Middleware;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;

var builder = WebApplication.CreateBuilder(args);

// Demo/local mode: fall back to an in-memory database when no Postgres connection is configured,
// instead of failing to start. Set ConnectionStrings:DefaultConnection/DATABASE_URL/SupabaseDatabase to use real Postgres.
string? postgresConnectionString = null;
var postgresConnectionSource = "InMemory (demo mode)";
try
{
    (postgresConnectionString, postgresConnectionSource) = PostgresConnectionStringResolver.Resolve(builder.Configuration);
}
catch (InvalidOperationException)
{
    postgresConnectionString = null;
}

var useInMemoryDatabase = string.IsNullOrWhiteSpace(postgresConnectionString);

// Services
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new()
    {
        Title = "AMAGOSO Digital Library API",
        Version = "v1",
        Description = "ASP.NET Core Web API for the AMAGOSO HOLDINGS Digital Library Platform"
    });

    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Enter JWT token: Bearer {token}"
    });

    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
});

builder.Services.AddDbContext<AppDbContext>(options =>
{
    if (useInMemoryDatabase)
    {
        options.UseInMemoryDatabase("AmagosoDemo");
    }
    else
    {
        options.UseNpgsql(postgresConnectionString);
    }
});

builder.Services.AddScoped<IJwtTokenFactory, JwtTokenFactory>();
builder.Services.AddScoped<IPasswordHasher<AccountUser>, PasswordHasher<AccountUser>>();
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUserService, CurrentUserService>();

var jwtKey = builder.Configuration["Jwt:Key"];
var jwtIssuer = builder.Configuration["Jwt:Issuer"] ?? "amagoso.co.za";
var jwtAudience = builder.Configuration["Jwt:Audience"] ?? "amagoso-users";
var supabaseIssuer = builder.Configuration["SupabaseAuth:Issuer"];
var supabaseAudience = builder.Configuration["SupabaseAuth:Audience"] ?? "authenticated";

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        if (!string.IsNullOrWhiteSpace(supabaseIssuer))
        {
            options.Authority = supabaseIssuer;
            options.RequireHttpsMetadata = true;
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidIssuer = supabaseIssuer,
                ValidateAudience = !string.IsNullOrWhiteSpace(supabaseAudience),
                ValidAudience = supabaseAudience,
                ValidateLifetime = true,
                ClockSkew = TimeSpan.FromMinutes(1),
                NameClaimType = ClaimTypes.NameIdentifier,
                RoleClaimType = ClaimTypes.Role,
            };
            options.Events = new JwtBearerEvents
            {
                OnTokenValidated = context =>
                {
                    if (context.Principal?.Identity is not ClaimsIdentity identity)
                    {
                        return Task.CompletedTask;
                    }

                    // Supabase sets `sub` for user id and role claims under custom names.
                    if (identity.FindFirst(ClaimTypes.NameIdentifier) is null)
                    {
                        var sub = identity.FindFirst("sub")?.Value;
                        if (!string.IsNullOrWhiteSpace(sub))
                        {
                            identity.AddClaim(new Claim(ClaimTypes.NameIdentifier, sub));
                        }
                    }

                    if (identity.FindFirst(ClaimTypes.Role) is null)
                    {
                        var role = identity.FindFirst("app_role")?.Value
                            ?? identity.FindFirst("role")?.Value
                            ?? identity.FindFirst("user_role")?.Value;
                        if (!string.IsNullOrWhiteSpace(role))
                        {
                            identity.AddClaim(new Claim(ClaimTypes.Role, role));
                        }
                    }

                    return Task.CompletedTask;
                }
            };
            return;
        }

        if (string.IsNullOrWhiteSpace(jwtKey))
        {
            throw new InvalidOperationException("Missing Jwt:Key setting for fallback auth or set SupabaseAuth:Issuer.");
        }

        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateIssuerSigningKey = true,
            ValidateLifetime = true,
            ValidIssuer = jwtIssuer,
            ValidAudience = jwtAudience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ClockSkew = TimeSpan.FromMinutes(1)
        };
    });

builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("AuthenticatedUser", policy => policy.RequireAuthenticatedUser());
    options.AddPolicy("SuperAdminOnly", policy => policy.RequireAssertion(ctx => HasAnyRole(ctx.User, "super_admin", "SUPER_ADMIN")));
    options.AddPolicy("AmagosoStaff", policy => policy.RequireAssertion(ctx => HasAnyRole(ctx.User, "amagoso_staff", "AMAGOSO_STAFF", "super_admin", "SUPER_ADMIN")));
    options.AddPolicy("LibraryAdmin", policy => policy.RequireAssertion(ctx => HasAnyRole(ctx.User, "library_admin", "LIBRARY_ADMIN", "super_admin", "SUPER_ADMIN")));
    options.AddPolicy("LibraryUser", policy => policy.RequireAssertion(ctx => HasAnyRole(ctx.User, "library_user", "LIBRARY_USER", "library_admin", "LIBRARY_ADMIN", "super_admin", "SUPER_ADMIN")));
    options.AddPolicy("IndividualUser", policy => policy.RequireAssertion(ctx => HasAnyRole(ctx.User, "individual_user", "INDIVIDUAL_USER", "super_admin", "SUPER_ADMIN")));
});

// CORS - allow frontend dev server
builder.Services.AddCors(options =>
{
    options.AddPolicy("AmagosoCors", policy =>
    {
        var origins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
            ?? new[] { "http://localhost:5173", "http://localhost:3000" };

        policy
            .WithOrigins(origins)
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

// Dependency Injection - Repositories (in-memory, swap to MongoDB later)
builder.Services.AddSingleton<IBookRepository, InMemoryBookRepository>();
builder.Services.AddSingleton<ILibraryRepository, InMemoryLibraryRepository>();

// Services
builder.Services.AddScoped<IBookService, BookService>();
builder.Services.AddScoped<IBookCatalogueService, BookCatalogueService>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IUserAccountService, UserAccountService>();
builder.Services.AddScoped<ILibraryService, LibraryService>();

// Future: MongoDB
// builder.Services.Configure<MongoDbSettings>(builder.Configuration.GetSection("MongoDb"));
// builder.Services.AddSingleton<IMongoClient>(sp => new MongoClient(builder.Configuration["MongoDb:ConnectionString"]));

// Future: JWT Auth
// builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(...);

var app = builder.Build();

app.Logger.LogInformation("Configured PostgreSQL connection from {ConnectionSource}.", postgresConnectionSource);

app.UseMiddleware<ApiExceptionHandlingMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "AMAGOSO Digital Library API v1");
        c.RoutePrefix = "swagger";
    });
}

app.UseHttpsRedirection();
app.UseCors("AmagosoCors");
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

if (useInMemoryDatabase || builder.Configuration.GetValue<bool>("SeedOnStartup"))
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<AccountUser>>();
    await DatabaseSeeder.SeedAsync(db, hasher);
}

app.Run();

static bool HasAnyRole(ClaimsPrincipal user, params string[] roles)
{
    foreach (var role in roles)
    {
        if (user.IsInRole(role) || user.Claims.Any(c =>
            (c.Type == ClaimTypes.Role || c.Type == "role" || c.Type == "app_role" || c.Type == "user_role")
            && string.Equals(c.Value, role, StringComparison.OrdinalIgnoreCase)))
        {
            return true;
        }
    }

    return false;
}
