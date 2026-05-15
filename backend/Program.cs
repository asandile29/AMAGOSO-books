using AmagosoDL.Api.Repositories;
using AmagosoDL.Api.Services;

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
builder.Services.AddSingleton<IUserRepository, InMemoryUserRepository>();
builder.Services.AddSingleton<ILibraryRepository, InMemoryLibraryRepository>();
builder.Services.AddSingleton<IAuthorRepository, InMemoryAuthorRepository>();

// Services
builder.Services.AddScoped<IBookService, BookService>();
builder.Services.AddScoped<IAuthService, AuthService>();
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
app.UseAuthorization();
app.MapControllers();

app.Run();
