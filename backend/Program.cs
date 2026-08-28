using System.Text;
using AmagosoDL.Api.Data;
using AmagosoDL.Api.Repositories;
using AmagosoDL.Api.Security;
using AmagosoDL.Api.Services;
using AmagosoDL.Api.Models;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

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
});

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("DefaultConnection") ?? "Data Source=amagoso.db"));

builder.Services.AddScoped<IJwtTokenFactory, JwtTokenFactory>();
builder.Services.AddScoped<IPasswordHasher<AccountUser>, PasswordHasher<AccountUser>>();

var jwtKey = builder.Configuration["Jwt:Key"] ?? throw new InvalidOperationException("Missing Jwt:Key setting.");
var jwtIssuer = builder.Configuration["Jwt:Issuer"] ?? "amagoso.co.za";
var jwtAudience = builder.Configuration["Jwt:Audience"] ?? "amagoso-users";

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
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

builder.Services.AddAuthorization();

// CORS - allow frontend dev server
builder.Services.AddCors(options =>
{
    options.AddPolicy("AmagosoCors", policy =>
    {
        policy
            .WithOrigins("http://localhost:5173", "http://localhost:3000")
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

// Dependency Injection - Repositories (in-memory, swap to MongoDB later)
builder.Services.AddSingleton<IBookRepository, InMemoryBookRepository>();
builder.Services.AddSingleton<ILibraryRepository, InMemoryLibraryRepository>();
builder.Services.AddSingleton<IAuthorRepository, InMemoryAuthorRepository>();

// Services
builder.Services.AddScoped<IBookService, BookService>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IUserAccountService, UserAccountService>();
builder.Services.AddScoped<ILibraryService, LibraryService>();
builder.Services.AddScoped<IAuthorService, AuthorService>();

// Future: MongoDB
// builder.Services.Configure<MongoDbSettings>(builder.Configuration.GetSection("MongoDb"));
// builder.Services.AddSingleton<IMongoClient>(sp => new MongoClient(builder.Configuration["MongoDb:ConnectionString"]));

// Future: JWT Auth
// builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(...);

var app = builder.Build();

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

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<AccountUser>>();
    await DatabaseSeeder.SeedAsync(db, hasher);
}

app.Run();
