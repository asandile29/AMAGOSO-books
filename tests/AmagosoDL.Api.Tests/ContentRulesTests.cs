using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using AmagosoDL.Api.Domain;

namespace AmagosoDL.Api.Tests;

public class ContentRulesTests : IClassFixture<ApiFactory>
{
    private readonly ApiFactory _api;
    public ContentRulesTests(ApiFactory api) => _api = api;

    private AppUser AddUser(UserRole role, params string[] permissions)
    {
        var u = new AppUser { Id = Guid.NewGuid(), Email = $"{Guid.NewGuid():N}@example.test", Role = role, Status = UserStatus.Active };
        _api.Seed(db =>
        {
            db.Users.Add(u);
            foreach (var p in permissions) db.StaffPermissions.Add(new StaffPermission { UserId = u.Id, Permission = p });
        });
        return u;
    }

    private Book AddBook(BookStatus status = BookStatus.Published)
    {
        var b = new Book { Id = Guid.NewGuid(), Title = "T", Status = status, Price = 50m, BookFilePath = "books/x/y.pdf" };
        _api.Seed(db => db.Books.Add(b));
        return b;
    }

    [Fact]
    public async Task Book_detail_reports_how_the_viewer_can_read()
    {
        var reader = AddUser(UserRole.IndividualUser);
        var staff = AddUser(UserRole.AmagosoStaff);
        var book = AddBook();
        _api.Seed(db => db.BookEntitlements.Add(new BookEntitlement { Id = Guid.NewGuid(), UserId = reader.Id, BookId = book.Id }));

        async Task<JsonElement> Access(Guid user) =>
            (await (await _api.ClientFor(user).GetAsync($"/api/catalogue/books/{book.Id}")).Content.ReadFromJsonAsync<JsonElement>())
                .GetProperty("data").GetProperty("access");

        var r = await Access(reader.Id);
        Assert.True(r.GetProperty("canRead").GetBoolean());
        Assert.Equal("purchase", r.GetProperty("via").GetString());
        Assert.True(r.GetProperty("owned").GetBoolean());
        Assert.Equal("staff", (await Access(staff.Id)).GetProperty("via").GetString());

        var other = AddUser(UserRole.IndividualUser);
        var denied = await Access(other.Id);
        Assert.False(denied.GetProperty("canRead").GetBoolean());
        Assert.Equal(JsonValueKind.Null, denied.GetProperty("via").ValueKind);
    }

    [Fact]
    public async Task Only_pdf_book_files_are_accepted()
    {
        var staff = AddUser(UserRole.AmagosoStaff, Permissions.BooksManage);
        var book = AddBook(BookStatus.Draft);

        async Task<HttpStatusCode> Upload(string name, byte[] bytes, string type)
        {
            using var form = new MultipartFormDataContent();
            var file = new ByteArrayContent(bytes);
            file.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue(type);
            form.Add(file, "file", name);
            return (await _api.ClientFor(staff.Id).PostAsync($"/api/admin/books/{book.Id}/file", form)).StatusCode;
        }

        Assert.Equal(HttpStatusCode.BadRequest, await Upload("book.epub", "PK\u0003\u0004"u8.ToArray(), "application/epub+zip"));
        Assert.Equal(HttpStatusCode.BadRequest, await Upload("fake.pdf", "not a pdf"u8.ToArray(), "application/pdf"));
        Assert.Equal(HttpStatusCode.OK, await Upload("real.pdf", "%PDF-1.4 minimal"u8.ToArray(), "application/pdf"));
        Assert.EndsWith(".pdf", _api.Query(db => db.Books.Single(b => b.Id == book.Id).BookFilePath));
    }

    [Fact]
    public async Task Publishing_requires_complete_metadata()
    {
        var staff = AddUser(UserRole.AmagosoStaff, Permissions.BooksManage, Permissions.BooksPublish);
        var incomplete = new Book { Id = Guid.NewGuid(), Title = "Incomplete", Status = BookStatus.Draft };
        _api.Seed(db => db.Books.Add(incomplete));

        var r = await _api.ClientFor(staff.Id).PutAsJsonAsync($"/api/admin/books/{incomplete.Id}/status", new { status = "published" });
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal(BookStatus.Draft, _api.Query(db => db.Books.Single(b => b.Id == incomplete.Id).Status));
    }
}
