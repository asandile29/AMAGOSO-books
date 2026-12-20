using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using AmagosoDL.Api.Domain;
using Microsoft.IdentityModel.Tokens;

namespace AmagosoDL.Api.Tests;

/// <summary>Role, isolation and payment rules exercised through the HTTP pipeline.</summary>
public class ApiSecurityTests : IClassFixture<ApiFactory>
{
    private readonly ApiFactory _api;

    public ApiSecurityTests(ApiFactory api) => _api = api;

    private AppUser AddUser(UserRole role, UserStatus status = UserStatus.Active, params string[] permissions)
    {
        var u = new AppUser { Id = Guid.NewGuid(), Email = $"{Guid.NewGuid():N}@example.test", FirstName = role.ToString(), Role = role, Status = status };
        _api.Seed(db =>
        {
            db.Users.Add(u);
            foreach (var p in permissions) db.StaffPermissions.Add(new StaffPermission { UserId = u.Id, Permission = p });
        });
        return u;
    }

    private (Library Library, AppUser Admin, LibraryMember Member) AddLibrary(bool subscribed = true)
    {
        var lib = new Library { Id = Guid.NewGuid(), Name = $"Lib {Guid.NewGuid():N}", Status = LibraryStatus.Active };
        var admin = new AppUser { Id = Guid.NewGuid(), Email = $"admin-{Guid.NewGuid():N}@example.test", Role = UserRole.LibraryAdmin, Status = UserStatus.Active };
        var reader = new AppUser { Id = Guid.NewGuid(), Email = $"member-{Guid.NewGuid():N}@example.test", Role = UserRole.IndividualUser, Status = UserStatus.Active };
        var member = new LibraryMember { Id = Guid.NewGuid(), LibraryId = lib.Id, UserId = reader.Id, Role = MemberRole.LibraryUser, Status = UserStatus.Active };
        _api.Seed(db =>
        {
            db.Libraries.Add(lib);
            db.Users.AddRange(admin, reader);
            db.LibraryMembers.Add(new LibraryMember { Id = Guid.NewGuid(), LibraryId = lib.Id, UserId = admin.Id, Role = MemberRole.LibraryAdmin, Status = UserStatus.Active });
            db.LibraryMembers.Add(member);
            if (subscribed)
            {
                var plan = new Plan { Id = Guid.NewGuid(), Name = "Library", Type = PlanType.Library, Price = 0, BillingInterval = BillingInterval.Monthly, MaxUsers = 100 };
                db.Plans.Add(plan);
                db.Subscriptions.Add(new Subscription
                {
                    Id = Guid.NewGuid(), LibraryId = lib.Id, PlanId = plan.Id, Status = SubscriptionStatus.Active,
                    StartDate = DateTime.UtcNow.Date.AddDays(-1), EndDate = DateTime.UtcNow.Date.AddDays(30), Provider = "manual",
                });
            }
        });
        return (lib, admin, member);
    }

    private Book AddBook(BookStatus status = BookStatus.Published, decimal? price = 75m)
    {
        var b = new Book { Id = Guid.NewGuid(), Title = $"Book {Guid.NewGuid():N}", AuthorName = "A", Status = status, Price = price, BookFilePath = "books/test/file.pdf" };
        _api.Seed(db => db.Books.Add(b));
        return b;
    }

    private async Task Expect(HttpStatusCode expected, HttpResponseMessage r)
    {
        if (r.StatusCode == expected) return;
        var body = await r.Content.ReadAsStringAsync();
        Assert.Fail($"{r.RequestMessage?.Method} {r.RequestMessage?.RequestUri?.PathAndQuery}: expected {expected}, got {r.StatusCode}. Body: {body}. Server errors: {string.Join(" | ", _api.Logs.Errors.TakeLast(2))}");
    }

    private static async Task<JsonElement> Data(HttpResponseMessage r)
    {
        var json = await r.Content.ReadFromJsonAsync<JsonElement>();
        return json.GetProperty("data");
    }

    // ---------------------------------------------------------------- authentication

    private static readonly Dictionary<string, object> PasswordOnly = new() { ["aal"] = "aal1" };

    [Theory]
    [InlineData(UserRole.SuperAdmin, "/api/admin/books")]
    [InlineData(UserRole.AmagosoStaff, "/api/admin/books")]
    [InlineData(UserRole.LibraryOperationsAdmin, "/api/me/library")]
    public async Task Employees_need_an_authenticator_app_session(UserRole role, string path)
    {
        var u = AddUser(role, UserStatus.Active, Permissions.BooksManage);
        var passwordOnly = _api.ClientFor(u.Id, u.Email, PasswordOnly);
        var r = await passwordOnly.GetAsync(path);
        await Expect(HttpStatusCode.Forbidden, r);
        Assert.Equal("MFA_REQUIRED", (await r.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("code").GetString());
        // "Who am I" still answers, so the app knows to ask for the code.
        await Expect(HttpStatusCode.OK, await passwordOnly.GetAsync("/api/me"));
        // Once the second factor is verified (aal2), the same request is allowed.
        await Expect(HttpStatusCode.OK, await _api.ClientFor(u.Id, u.Email).GetAsync(path));
    }

    [Fact]
    public async Task Library_admins_need_an_authenticator_app_session()
    {
        var (_, admin, _) = AddLibrary();
        await Expect(HttpStatusCode.Forbidden, await _api.ClientFor(admin.Id, admin.Email, PasswordOnly).GetAsync("/api/library-admin/overview"));
        await Expect(HttpStatusCode.OK, await _api.ClientFor(admin.Id, admin.Email).GetAsync("/api/library-admin/overview"));
    }

    [Fact]
    public async Task Readers_do_not_need_an_authenticator_app()
    {
        var reader = AddUser(UserRole.IndividualUser);
        var client = _api.ClientFor(reader.Id, reader.Email, PasswordOnly);
        await Expect(HttpStatusCode.OK, await client.GetAsync("/api/me"));
        await Expect(HttpStatusCode.OK, await client.GetAsync("/api/me/library"));
        // A verified second factor never grants staff access on its own.
        await Expect(HttpStatusCode.Forbidden, await _api.ClientFor(reader.Id, reader.Email).GetAsync("/api/admin/books"));
    }

    [Fact]
    public async Task Public_catalogue_is_anonymous_but_account_endpoints_are_not()
    {
        var anon = _api.CreateClient();
        await Expect(HttpStatusCode.OK, await anon.GetAsync("/api/catalogue/books"));
        await Expect(HttpStatusCode.Unauthorized, await anon.GetAsync("/api/me"));
        await Expect(HttpStatusCode.Unauthorized, await anon.GetAsync("/api/admin/books"));
    }

    [Fact]
    public async Task Token_signed_with_another_key_or_issuer_is_rejected()
    {
        var user = AddUser(UserRole.SuperAdmin);
        var client = _api.CreateClient();

        var foreignKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes("some-other-signing-key-0123456789-abcdef!!"));
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", ApiFactory.Token(user.Id, key: foreignKey));
        await Expect(HttpStatusCode.Unauthorized, await client.GetAsync("/api/me"));

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", ApiFactory.Token(user.Id, issuer: "https://evil.example/auth/v1"));
        await Expect(HttpStatusCode.Unauthorized, await client.GetAsync("/api/me"));
    }

    [Theory]
    [InlineData(UserStatus.Suspended)]
    [InlineData(UserStatus.Inactive)]
    public async Task Inactive_accounts_are_rejected(UserStatus status)
    {
        var user = AddUser(UserRole.IndividualUser, status);
        await Expect(HttpStatusCode.Unauthorized, await _api.ClientFor(user.Id).GetAsync("/api/me"));
    }

    [Fact]
    public async Task First_sign_in_provisions_a_reader_profile_regardless_of_token_claims()
    {
        var id = Guid.NewGuid();
        var client = _api.ClientFor(id, "new.reader@example.test", new Dictionary<string, object>
        {
            ["amagoso_role"] = "SuperAdmin",
            ["user_metadata"] = new Dictionary<string, object> { ["first_name"] = "New", ["role"] = "SUPER_ADMIN" },
        });

        var r = await client.GetAsync("/api/me");
        await Expect(HttpStatusCode.OK, r);
        Assert.Equal(UserRole.IndividualUser, _api.Query(db => db.Users.Single(u => u.Id == id).Role));
        await Expect(HttpStatusCode.Forbidden, await client.GetAsync("/api/super-admin/plans"));
    }

    [Fact]
    public async Task Role_claims_in_the_token_are_ignored()
    {
        var reader = AddUser(UserRole.IndividualUser);
        var client = _api.ClientFor(reader.Id, extra: new Dictionary<string, object> { ["amagoso_role"] = "SuperAdmin", ["app_role"] = "SuperAdmin" });
        await Expect(HttpStatusCode.Forbidden, await client.GetAsync("/api/super-admin/plans"));
        await Expect(HttpStatusCode.Forbidden, await client.GetAsync("/api/admin/users"));
    }

    // ---------------------------------------------------------------- role policies

    [Theory]
    [InlineData("/api/admin/books")]
    [InlineData("/api/admin/users")]
    [InlineData("/api/operations/libraries")]
    [InlineData("/api/admin/transactions")]
    [InlineData("/api/admin/reports")]
    [InlineData("/api/super-admin/plans")]
    [InlineData("/api/super-admin/settings")]
    [InlineData("/api/health/system")]
    [InlineData("/api/library-admin/overview")]
    [InlineData("/api/library-admin/members")]
    public async Task Individual_reader_cannot_reach_admin_endpoints(string path)
    {
        var reader = AddUser(UserRole.IndividualUser);
        await Expect(HttpStatusCode.Forbidden, await _api.ClientFor(reader.Id).GetAsync(path));
    }

    [Fact]
    public async Task Library_member_cannot_use_library_admin_endpoints()
    {
        var (_, _, member) = AddLibrary();
        await Expect(HttpStatusCode.Forbidden, await _api.ClientFor(member.UserId).GetAsync("/api/library-admin/members"));
    }

    [Fact]
    public async Task Library_admin_role_without_active_admin_membership_is_forbidden()
    {
        var orphan = AddUser(UserRole.LibraryAdmin);
        await Expect(HttpStatusCode.Forbidden, await _api.ClientFor(orphan.Id).GetAsync("/api/library-admin/overview"));
    }

    [Theory]
    [InlineData("/api/admin/books")]
    [InlineData("/api/admin/users")]
    [InlineData("/api/super-admin/plans")]
    public async Task Library_admin_cannot_reach_staff_endpoints(string path)
    {
        var (_, admin, _) = AddLibrary();
        await Expect(HttpStatusCode.Forbidden, await _api.ClientFor(admin.Id).GetAsync(path));
    }

    [Fact]
    public async Task Staff_access_follows_granted_permissions()
    {
        var staff = AddUser(UserRole.AmagosoStaff, UserStatus.Active, Permissions.BooksManage);
        var client = _api.ClientFor(staff.Id);

        await Expect(HttpStatusCode.OK, await client.GetAsync("/api/admin/books"));
        await Expect(HttpStatusCode.Forbidden, await client.GetAsync("/api/admin/users"));
        await Expect(HttpStatusCode.Forbidden, await client.GetAsync("/api/admin/transactions"));
        await Expect(HttpStatusCode.Forbidden, await client.GetAsync("/api/super-admin/plans"));
        await Expect(HttpStatusCode.Forbidden, await client.GetAsync("/api/health/system"));
    }

    [Fact]
    public async Task Staff_without_publish_permission_cannot_publish()
    {
        var staff = AddUser(UserRole.AmagosoStaff, UserStatus.Active, Permissions.BooksManage);
        var book = AddBook(BookStatus.Draft);
        var r = await _api.ClientFor(staff.Id).PutAsJsonAsync($"/api/admin/books/{book.Id}/status", new { status = "published" });
        await Expect(HttpStatusCode.Forbidden, r);
        Assert.Equal(BookStatus.Draft, _api.Query(db => db.Books.Single(b => b.Id == book.Id).Status));
    }

    [Fact]
    public async Task Super_admin_reaches_every_area()
    {
        var sa = AddUser(UserRole.SuperAdmin);
        var client = _api.ClientFor(sa.Id);
        foreach (var path in new[] { "/api/admin/books", "/api/admin/users", "/api/admin/transactions", "/api/super-admin/plans", "/api/super-admin/settings" })
            await Expect(HttpStatusCode.OK, await client.GetAsync(path));
    }

    [Fact]
    public async Task Super_admin_cannot_change_own_role()
    {
        var sa = AddUser(UserRole.SuperAdmin);
        var r = await _api.ClientFor(sa.Id).PutAsJsonAsync($"/api/super-admin/users/{sa.Id}/role", new { role = "INDIVIDUAL_USER" });
        await Expect(HttpStatusCode.BadRequest, r);
        Assert.Equal(UserRole.SuperAdmin, _api.Query(db => db.Users.Single(u => u.Id == sa.Id).Role));
    }

    // ---------------------------------------------------------------- library isolation

    [Fact]
    public async Task Library_admin_only_sees_own_members()
    {
        var a = AddLibrary();
        var b = AddLibrary();
        var r = await _api.ClientFor(a.Admin.Id).GetAsync("/api/library-admin/members");
        await Expect(HttpStatusCode.OK, r);
        var body = await r.Content.ReadAsStringAsync();
        var memberEmail = _api.Query(db => db.Users.Single(u => u.Id == a.Member.UserId).Email);
        var otherEmail = _api.Query(db => db.Users.Single(u => u.Id == b.Member.UserId).Email);
        Assert.Contains(memberEmail, body);
        Assert.DoesNotContain(otherEmail, body);
    }

    [Fact]
    public async Task Library_admin_cannot_change_or_remove_another_librarys_member()
    {
        var a = AddLibrary();
        var b = AddLibrary();
        var client = _api.ClientFor(a.Admin.Id);

        var put = await client.PutAsJsonAsync($"/api/library-admin/members/{b.Member.Id}/status", new { status = "suspended" });
        await Expect(HttpStatusCode.NotFound, put);
        var del = await client.DeleteAsync($"/api/library-admin/members/{b.Member.Id}");
        await Expect(HttpStatusCode.NotFound, del);
        Assert.Equal(UserStatus.Active, _api.Query(db => db.LibraryMembers.Single(m => m.Id == b.Member.Id).Status));
    }

    [Fact]
    public async Task Suspending_a_member_removes_their_library_access()
    {
        var a = AddLibrary();
        var book = AddBook();
        var memberClient = _api.ClientFor(a.Member.UserId);
        await Expect(HttpStatusCode.OK, await memberClient.PostAsync($"/api/reader/{book.Id}/open", null));

        var put = await _api.ClientFor(a.Admin.Id).PutAsJsonAsync($"/api/library-admin/members/{a.Member.Id}/status", new { status = "suspended" });
        await Expect(HttpStatusCode.OK, put);
        await Expect(HttpStatusCode.PaymentRequired, await memberClient.PostAsync($"/api/reader/{book.Id}/open", null));
    }

    // ---------------------------------------------------------------- purchase → read

    [Fact]
    public async Task Book_is_readable_only_after_verified_payment()
    {
        var reader = AddUser(UserRole.IndividualUser);
        var book = AddBook(price: 75m);
        var client = _api.ClientFor(reader.Id);

        await Expect(HttpStatusCode.PaymentRequired, await client.PostAsync($"/api/reader/{book.Id}/open", null));

        var start = await client.PostAsJsonAsync("/api/payments/book", new { bookId = book.Id });
        await Expect(HttpStatusCode.OK, start);
        var reference = (await Data(start)).GetProperty("reference").GetString()!;

        // Pending payment still grants nothing.
        await Expect(HttpStatusCode.PaymentRequired, await client.PostAsync($"/api/reader/{book.Id}/open", null));

        // Another user cannot complete or inspect this payment.
        var stranger = AddUser(UserRole.IndividualUser);
        var hijack = await _api.ClientFor(stranger.Id).PostAsJsonAsync("/api/payments/dev/complete", new { reference, outcome = "successful" });
        await Expect(HttpStatusCode.NotFound, hijack);

        var failed = await client.PostAsJsonAsync("/api/payments/dev/complete", new { reference, outcome = "failed" });
        await Expect(HttpStatusCode.OK, failed);
        await Expect(HttpStatusCode.PaymentRequired, await client.PostAsync($"/api/reader/{book.Id}/open", null));

        var start2 = await client.PostAsJsonAsync("/api/payments/book", new { bookId = book.Id });
        var reference2 = (await Data(start2)).GetProperty("reference").GetString()!;
        var ok = await client.PostAsJsonAsync("/api/payments/dev/complete", new { reference = reference2, outcome = "successful" });
        await Expect(HttpStatusCode.OK, ok);

        var open = await client.PostAsync($"/api/reader/{book.Id}/open", null);
        await Expect(HttpStatusCode.OK, open);
        Assert.Contains("storage.test/signed/books/test/file.pdf", await open.Content.ReadAsStringAsync());

        // The private storage path itself is never part of the public catalogue.
        var detail = await _api.CreateClient().GetStringAsync($"/api/catalogue/books/{book.Id}");
        Assert.DoesNotContain("books/test/file.pdf", detail);
    }

    [Fact]
    public async Task Client_supplied_price_is_ignored()
    {
        var reader = AddUser(UserRole.IndividualUser);
        var book = AddBook(price: 75m);
        var r = await _api.ClientFor(reader.Id).PostAsJsonAsync("/api/payments/book", new { bookId = book.Id, amount = 0.01m });
        await Expect(HttpStatusCode.OK, r);
        var reference = (await Data(r)).GetProperty("reference").GetString();
        Assert.Equal(75m, _api.Query(db => db.Payments.Single(p => p.Reference == reference).Amount));
    }

    [Fact]
    public async Task Draft_books_are_hidden_from_the_public_catalogue()
    {
        var draft = AddBook(BookStatus.Draft);
        var r = await _api.CreateClient().GetAsync($"/api/catalogue/books/{draft.Id}");
        await Expect(HttpStatusCode.NotFound, r);
    }
}
