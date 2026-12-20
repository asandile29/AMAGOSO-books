using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using AmagosoDL.Api.Domain;
using AmagosoDL.Api.Services;

namespace AmagosoDL.Api.Tests;

/// <summary>
/// The five role experiences end to end through the HTTP pipeline: what each role can do, what it is
/// refused, and the business rules (four-eyes payments, refunds, consented memberships, support privacy).
/// </summary>
public class PlatformRolesTests : IClassFixture<ApiFactory>
{
    private readonly ApiFactory _api;
    public PlatformRolesTests(ApiFactory api) => _api = api;

    // ---------------------------------------------------------------- helpers
    private AppUser AddUser(UserRole role, params string[] permissions)
    {
        var u = new AppUser { Id = Guid.NewGuid(), Email = $"{role.ToString().ToLower()}-{Guid.NewGuid():N}@example.test", FirstName = role.ToString(), Role = role, Status = UserStatus.Active };
        _api.Seed(db =>
        {
            db.Users.Add(u);
            foreach (var p in permissions) db.StaffPermissions.Add(new StaffPermission { UserId = u.Id, Permission = p });
        });
        return u;
    }

    private HttpClient As(AppUser u) => _api.ClientFor(u.Id, u.Email);

    private (Library Lib, AppUser Admin, Plan Plan) AddLibrary(SubscriptionStatus? sub = SubscriptionStatus.Active, int days = 30, decimal price = 500m)
    {
        var lib = new Library { Id = Guid.NewGuid(), Name = $"Lib {Guid.NewGuid():N}", Status = LibraryStatus.Active };
        var admin = new AppUser { Id = Guid.NewGuid(), Email = $"librarian-{Guid.NewGuid():N}@example.test", Role = UserRole.LibraryAdmin, Status = UserStatus.Active };
        var plan = new Plan { Id = Guid.NewGuid(), Name = $"Plan {Guid.NewGuid():N}"[..12], Type = PlanType.Library, Price = price, BillingInterval = BillingInterval.Monthly, MaxUsers = 50, IsActive = true };
        _api.Seed(db =>
        {
            db.Libraries.Add(lib);
            db.Users.Add(admin);
            db.Plans.Add(plan);
            db.LibraryMembers.Add(new LibraryMember { Id = Guid.NewGuid(), LibraryId = lib.Id, UserId = admin.Id, Role = MemberRole.LibraryAdmin, Status = UserStatus.Active });
            if (sub is { } st)
                db.Subscriptions.Add(new Subscription { Id = Guid.NewGuid(), LibraryId = lib.Id, PlanId = plan.Id, Status = st,
                    StartDate = DateTime.UtcNow.Date.AddDays(-days), EndDate = DateTime.UtcNow.Date.AddDays(days), Provider = "test" });
        });
        return (lib, admin, plan);
    }

    private Book AddBook(bool libraryEligible = true, decimal? price = 80m)
    {
        var b = new Book { Id = Guid.NewGuid(), Title = $"Book {Guid.NewGuid():N}", AuthorName = "A", Status = BookStatus.Published, Price = price,
            BookFilePath = "books/t/f.pdf", LibraryEligible = libraryEligible };
        _api.Seed(db => db.Books.Add(b));
        return b;
    }

    private async Task Expect(HttpStatusCode expected, HttpResponseMessage r)
    {
        if (r.StatusCode == expected) return;
        var body = await r.Content.ReadAsStringAsync();
        Assert.Fail($"{r.RequestMessage?.Method} {r.RequestMessage?.RequestUri?.PathAndQuery}: expected {expected}, got {r.StatusCode}. Body: {body}. Errors: {string.Join(" | ", _api.Logs.Errors.TakeLast(2))}");
    }

    private static async Task<JsonElement> Data(HttpResponseMessage r) => (await r.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("data");

    // ---------------------------------------------------------------- 1. individual user
    [Theory]
    [InlineData("GET", "/api/operations/dashboard")]
    [InlineData("GET", "/api/operations/libraries")]
    [InlineData("GET", "/api/billing/invoices")]
    [InlineData("GET", "/api/billing/refunds")]
    [InlineData("GET", "/api/support/queue")]
    [InlineData("GET", "/api/admin/books")]
    [InlineData("GET", "/api/admin/users")]
    [InlineData("GET", "/api/super-admin/plans")]
    [InlineData("GET", "/api/library-admin/overview")]
    public async Task Individual_user_cannot_reach_any_administration_route(string method, string path)
    {
        var reader = AddUser(UserRole.IndividualUser);
        await Expect(HttpStatusCode.Forbidden, await As(reader).SendAsync(new HttpRequestMessage(new HttpMethod(method), path)));
    }

    [Fact]
    public async Task Individual_user_cannot_read_unpaid_books_but_can_after_purchase_entitlement()
    {
        var reader = AddUser(UserRole.IndividualUser);
        var book = AddBook();
        await Expect(HttpStatusCode.PaymentRequired, await As(reader).PostAsync($"/api/reader/{book.Id}/open", null));
        _api.Seed(db => db.BookEntitlements.Add(new BookEntitlement { Id = Guid.NewGuid(), UserId = reader.Id, BookId = book.Id, Status = EntitlementStatuses.Active }));
        await Expect(HttpStatusCode.OK, await As(reader).PostAsync($"/api/reader/{book.Id}/open", null));
    }

    // ---------------------------------------------------------------- 2. librarian
    [Fact]
    public async Task Librarian_cannot_upload_books_or_reach_operations_or_billing()
    {
        var (_, librarian, _) = AddLibrary();
        var c = As(librarian);
        await Expect(HttpStatusCode.Forbidden, await c.PostAsJsonAsync("/api/admin/books", new { title = "X", isFeatured = false, isNew = false, isPopular = false }));
        await Expect(HttpStatusCode.Forbidden, await c.GetAsync("/api/operations/libraries"));
        await Expect(HttpStatusCode.Forbidden, await c.GetAsync("/api/billing/payments"));
        await Expect(HttpStatusCode.Forbidden, await c.PutAsJsonAsync($"/api/super-admin/users/{librarian.Id}/role", new { role = "SUPER_ADMIN" }));
    }

    [Fact]
    public async Task Librarian_cannot_see_or_change_another_librarys_members()
    {
        var (_, librarianA, _) = AddLibrary();
        var (libB, _, _) = AddLibrary();
        var stranger = AddUser(UserRole.IndividualUser);
        var membershipB = Guid.NewGuid();
        _api.Seed(db => db.LibraryMembers.Add(new LibraryMember { Id = membershipB, LibraryId = libB.Id, UserId = stranger.Id, Status = UserStatus.Active }));

        var c = As(librarianA);
        await Expect(HttpStatusCode.NotFound, await c.GetAsync($"/api/library-admin/members/{membershipB}"));
        await Expect(HttpStatusCode.NotFound, await c.PutAsJsonAsync($"/api/library-admin/members/{membershipB}/status", new { status = "suspended" }));
        await Expect(HttpStatusCode.NotFound, await c.DeleteAsync($"/api/library-admin/members/{membershipB}"));
        Assert.Equal(UserStatus.Active, _api.Query(db => db.LibraryMembers.Single(m => m.Id == membershipB).Status));
    }

    [Fact]
    public async Task Membership_needs_consent_and_removing_it_keeps_the_account_but_ends_library_access()
    {
        var (lib, librarian, _) = AddLibrary();
        var reader = AddUser(UserRole.IndividualUser);
        var book = AddBook();

        var invite = await As(librarian).PostAsJsonAsync("/api/library-admin/members/invite", new { email = reader.Email });
        await Expect(HttpStatusCode.OK, invite);
        var invitationId = (await Data(invite)).GetProperty("id").GetGuid();
        // Not a member until they accept.
        await Expect(HttpStatusCode.PaymentRequired, await As(reader).PostAsync($"/api/reader/{book.Id}/open", null));

        var mine = await Data(await As(reader).GetAsync("/api/me/invitations"));
        Assert.Contains(mine.EnumerateArray(), i => i.GetProperty("id").GetGuid() == invitationId);
        await Expect(HttpStatusCode.OK, await As(reader).PostAsync($"/api/me/invitations/{invitationId}/accept", null));
        await Expect(HttpStatusCode.OK, await As(reader).PostAsync($"/api/reader/{book.Id}/open", null));

        var membershipId = _api.Query(db => db.LibraryMembers.Single(m => m.LibraryId == lib.Id && m.UserId == reader.Id).Id);
        await Expect(HttpStatusCode.OK, await As(librarian).DeleteAsync($"/api/library-admin/members/{membershipId}"));

        Assert.True(_api.Query(db => db.Users.Any(u => u.Id == reader.Id && u.Status == UserStatus.Active)));
        Assert.Equal(UserRole.IndividualUser, _api.Query(db => db.Users.Single(u => u.Id == reader.Id).Role));
        await Expect(HttpStatusCode.PaymentRequired, await As(reader).PostAsync($"/api/reader/{book.Id}/open", null));
    }

    [Fact]
    public async Task Someone_else_cannot_accept_an_invitation_addressed_to_another_email()
    {
        var (_, librarian, _) = AddLibrary();
        var invitee = AddUser(UserRole.IndividualUser);
        var thief = AddUser(UserRole.IndividualUser);
        var id = (await Data(await As(librarian).PostAsJsonAsync("/api/library-admin/members/invite", new { email = invitee.Email }))).GetProperty("id").GetGuid();
        await Expect(HttpStatusCode.NotFound, await As(thief).PostAsync($"/api/me/invitations/{id}/accept", null));
    }

    [Fact]
    public async Task Library_members_cannot_read_books_that_are_not_library_eligible()
    {
        var (lib, _, _) = AddLibrary();
        var reader = AddUser(UserRole.IndividualUser);
        _api.Seed(db => db.LibraryMembers.Add(new LibraryMember { Id = Guid.NewGuid(), LibraryId = lib.Id, UserId = reader.Id, Status = UserStatus.Active }));
        await Expect(HttpStatusCode.OK, await As(reader).PostAsync($"/api/reader/{AddBook(libraryEligible: true).Id}/open", null));
        await Expect(HttpStatusCode.PaymentRequired, await As(reader).PostAsync($"/api/reader/{AddBook(libraryEligible: false).Id}/open", null));
    }

    // ---------------------------------------------------------------- 3. library operations
    [Fact]
    public async Task Operations_admin_onboards_a_library_from_a_public_application()
    {
        var ops = AddUser(UserRole.LibraryOperationsAdmin, Permissions.LibrariesManage);
        var applicant = AddUser(UserRole.IndividualUser);
        var name = $"Township Library {Guid.NewGuid():N}"[..28];

        var submitted = await As(applicant).PostAsJsonAsync("/api/public/library-applications",
            new { organisationName = name, contactPerson = "N. Dlamini", email = applicant.Email, city = "Durban", province = "KwaZulu-Natal" });
        await Expect(HttpStatusCode.OK, submitted);
        var appId = (await Data(submitted)).GetProperty("id").GetGuid();

        await Expect(HttpStatusCode.OK, await As(ops).PutAsJsonAsync($"/api/operations/applications/{appId}/review", new { decision = "approved", notes = "Verified" }));
        var libraryId = _api.Query(db => db.LibraryApplications.Single(a => a.Id == appId).LibraryId);
        Assert.NotNull(libraryId);

        var invitation = Assert.Single((await Data(await As(applicant).GetAsync("/api/me/invitations"))).EnumerateArray());
        Assert.Equal("library_admin", invitation.GetProperty("role").GetString());
        await Expect(HttpStatusCode.OK, await As(applicant).PostAsync($"/api/me/invitations/{invitation.GetProperty("id").GetGuid()}/accept", null));
        Assert.Equal(UserRole.LibraryAdmin, _api.Query(db => db.Users.Single(u => u.Id == applicant.Id).Role));
        await Expect(HttpStatusCode.OK, await As(applicant).GetAsync("/api/library-admin/overview"));
    }

    [Fact]
    public async Task Operations_admin_cannot_grant_themselves_super_admin_or_manage_books()
    {
        var ops = AddUser(UserRole.LibraryOperationsAdmin, Permissions.LibrariesManage, Permissions.SubscriptionsManage, Permissions.BillingManage);
        var c = As(ops);
        await Expect(HttpStatusCode.Forbidden, await c.PutAsJsonAsync($"/api/super-admin/users/{ops.Id}/role", new { role = "SUPER_ADMIN" }));
        await Expect(HttpStatusCode.Forbidden, await c.PutAsJsonAsync($"/api/super-admin/users/{ops.Id}/permissions", new { permissions = Permissions.All }));
        await Expect(HttpStatusCode.Forbidden, await c.GetAsync("/api/admin/books"));
        await Expect(HttpStatusCode.Forbidden, await c.PostAsJsonAsync($"/api/operations/libraries/{Guid.NewGuid()}/complimentary",
            new { planId = Guid.NewGuid(), startDate = DateTime.UtcNow, endDate = DateTime.UtcNow.AddDays(30), reason = "self-service" }));
        Assert.Equal(UserRole.LibraryOperationsAdmin, _api.Query(db => db.Users.Single(u => u.Id == ops.Id).Role));
    }

    [Fact]
    public async Task Operations_role_without_the_permission_is_refused()
    {
        var ops = AddUser(UserRole.LibraryOperationsAdmin); // no permissions granted
        await Expect(HttpStatusCode.Forbidden, await As(ops).GetAsync("/api/operations/dashboard"));
        await Expect(HttpStatusCode.Forbidden, await As(ops).GetAsync("/api/billing/invoices"));
    }

    [Fact]
    public async Task Manual_payment_needs_a_second_person_and_only_then_activates_the_subscription()
    {
        var (lib, _, plan) = AddLibrary(sub: null);
        var recorder = AddUser(UserRole.LibraryOperationsAdmin, Permissions.BillingManage, Permissions.PaymentsVerify);
        var verifier = AddUser(UserRole.LibraryOperationsAdmin, Permissions.PaymentsVerify);

        var inv = await As(recorder).PostAsJsonAsync("/api/billing/invoices", new { libraryId = lib.Id, planId = plan.Id });
        await Expect(HttpStatusCode.OK, inv);
        var invoice = await Data(inv);
        Assert.Equal(500m, invoice.GetProperty("amount").GetDecimal()); // priced from the plan, never typed in

        var rec = await As(recorder).PostAsJsonAsync("/api/billing/manual-payments",
            new { invoiceId = invoice.GetProperty("id").GetGuid(), manualReference = $"EFT-{Guid.NewGuid():N}"[..14], paidOn = DateTime.UtcNow.Date });
        await Expect(HttpStatusCode.OK, rec);
        var paymentId = (await Data(rec)).GetProperty("payment").GetProperty("id").GetGuid();
        Assert.False(_api.Query(db => db.Subscriptions.Any(s => s.LibraryId == lib.Id)));

        // Four eyes: the recorder cannot verify their own entry.
        await Expect(HttpStatusCode.Forbidden, await As(recorder).PostAsJsonAsync($"/api/billing/manual-payments/{paymentId}/verify", new { decision = "approve" }));
        await Expect(HttpStatusCode.OK, await As(verifier).PostAsJsonAsync($"/api/billing/manual-payments/{paymentId}/verify", new { decision = "approve" }));

        Assert.Equal(PaymentStatus.Successful, _api.Query(db => db.Payments.Single(p => p.Id == paymentId).Status));
        Assert.Equal(InvoiceStatus.Paid, _api.Query(db => db.Invoices.Single(i => i.Id == invoice.GetProperty("id").GetGuid()).Status));
        Assert.True(_api.Query(db => db.Subscriptions.Any(s => s.LibraryId == lib.Id && s.Status == SubscriptionStatus.Active)));
        // A decided payment cannot be decided again.
        await Expect(HttpStatusCode.Conflict, await As(verifier).PostAsJsonAsync($"/api/billing/manual-payments/{paymentId}/verify", new { decision = "reject" }));
    }

    [Fact]
    public async Task Suspended_subscription_cannot_be_reinstated_after_its_paid_period()
    {
        var (lib, _, _) = AddLibrary(SubscriptionStatus.Suspended, days: -5); // ended 5 days ago
        var ops = AddUser(UserRole.LibraryOperationsAdmin, Permissions.SubscriptionsManage);
        var subId = _api.Query(db => db.Subscriptions.Single(s => s.LibraryId == lib.Id).Id);
        await Expect(HttpStatusCode.BadRequest, await As(ops).PutAsJsonAsync($"/api/operations/subscriptions/{subId}/status", new { status = "active", reason = "customer asked" }));
    }

    [Fact]
    public async Task Expired_and_trial_subscriptions_are_handled_by_dates()
    {
        var reader = AddUser(UserRole.IndividualUser);
        var book = AddBook();
        var (expired, _, _) = AddLibrary(SubscriptionStatus.Active, days: -2);
        _api.Seed(db => db.LibraryMembers.Add(new LibraryMember { Id = Guid.NewGuid(), LibraryId = expired.Id, UserId = reader.Id, Status = UserStatus.Active }));
        await Expect(HttpStatusCode.PaymentRequired, await As(reader).PostAsync($"/api/reader/{book.Id}/open", null));

        var trialReader = AddUser(UserRole.IndividualUser);
        var (trial, _, _) = AddLibrary(SubscriptionStatus.Trial, days: 10);
        _api.Seed(db => db.LibraryMembers.Add(new LibraryMember { Id = Guid.NewGuid(), LibraryId = trial.Id, UserId = trialReader.Id, Status = UserStatus.Active }));
        await Expect(HttpStatusCode.OK, await As(trialReader).PostAsync($"/api/reader/{book.Id}/open", null));
    }

    // ---------------------------------------------------------------- refunds
    [Fact]
    public async Task Refund_requires_super_admin_approval_and_processing_revokes_the_purchase()
    {
        var reader = AddUser(UserRole.IndividualUser);
        var book = AddBook();
        var paymentId = Guid.NewGuid();
        _api.Seed(db =>
        {
            db.Payments.Add(new Payment { Id = paymentId, UserId = reader.Id, BookId = book.Id, Amount = 80m, Status = PaymentStatus.Successful,
                Purpose = PaymentPurposes.BookPurchase, Provider = "Dev", Reference = $"AMG-{Guid.NewGuid():N}"[..20], PaidAt = DateTime.UtcNow });
            db.BookEntitlements.Add(new BookEntitlement { Id = Guid.NewGuid(), UserId = reader.Id, BookId = book.Id, PaymentId = paymentId, Status = EntitlementStatuses.Active });
        });
        var ops = AddUser(UserRole.LibraryOperationsAdmin, Permissions.RefundsRequest, Permissions.BillingManage);
        var boss = AddUser(UserRole.SuperAdmin);

        await Expect(HttpStatusCode.BadRequest, await As(ops).PostAsJsonAsync("/api/billing/refunds", new { paymentId, amount = 81m, reason = "More than paid" }));
        var req = await As(ops).PostAsJsonAsync("/api/billing/refunds", new { paymentId, amount = 80m, reason = "Duplicate purchase" });
        await Expect(HttpStatusCode.OK, req);
        var refundId = (await Data(req)).GetProperty("id").GetGuid();

        await Expect(HttpStatusCode.Forbidden, await As(ops).PostAsJsonAsync($"/api/billing/refunds/{refundId}/decide", new { decision = "approve" }));
        await Expect(HttpStatusCode.BadRequest, await As(ops).PostAsJsonAsync($"/api/billing/refunds/{refundId}/process", new { providerReference = "PF-REF-1" }));
        await Expect(HttpStatusCode.OK, await As(boss).PostAsJsonAsync($"/api/billing/refunds/{refundId}/decide", new { decision = "approve" }));
        await Expect(HttpStatusCode.OK, await As(ops).PostAsJsonAsync($"/api/billing/refunds/{refundId}/process", new { providerReference = "PF-REF-1" }));

        Assert.Equal(PaymentStatus.Refunded, _api.Query(db => db.Payments.Single(p => p.Id == paymentId).Status));
        await Expect(HttpStatusCode.PaymentRequired, await As(reader).PostAsync($"/api/reader/{book.Id}/open", null));
    }

    // ---------------------------------------------------------------- 4. company staff
    [Fact]
    public async Task Staff_manage_books_only_within_their_permissions()
    {
        var editor = AddUser(UserRole.AmagosoStaff, Permissions.BooksManage);
        var c = As(editor);
        var created = await c.PostAsJsonAsync("/api/admin/books", new { title = "Izinganekwane", price = 120m, isFeatured = false, isNew = true, isPopular = false, pageCount = 180 });
        await Expect(HttpStatusCode.OK, created);
        var book = await Data(created);
        Assert.Equal(JsonValueKind.Null, book.GetProperty("price").ValueKind); // no books.pricing: price ignored
        Assert.Equal(180, book.GetProperty("pageCount").GetInt32());
        Assert.Equal("draft", book.GetProperty("status").GetString());

        // No books.publish permission.
        await Expect(HttpStatusCode.Forbidden, await c.PutAsJsonAsync($"/api/admin/books/{book.GetProperty("id").GetGuid()}/status", new { status = "published" }));
        // Staff are not library operations.
        await Expect(HttpStatusCode.Forbidden, await c.GetAsync("/api/operations/dashboard"));
    }

    [Fact]
    public async Task Publishing_requires_a_complete_book()
    {
        var publisher = AddUser(UserRole.AmagosoStaff, Permissions.BooksManage, Permissions.BooksPublish, Permissions.BooksPricing);
        var c = As(publisher);
        var id = (await Data(await c.PostAsJsonAsync("/api/admin/books", new { title = "Draft only", price = 50m, isFeatured = false, isNew = false, isPopular = false })))
            .GetProperty("id").GetGuid();
        var r = await c.PutAsJsonAsync($"/api/admin/books/{id}/status", new { status = "published" });
        await Expect(HttpStatusCode.BadRequest, r);
        Assert.Contains("book file", await r.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Super_admin_cannot_give_staff_operations_permissions()
    {
        var boss = AddUser(UserRole.SuperAdmin);
        var staff = AddUser(UserRole.AmagosoStaff);
        await Expect(HttpStatusCode.BadRequest, await As(boss).PutAsJsonAsync($"/api/super-admin/users/{staff.Id}/permissions", new { permissions = new[] { Permissions.BillingManage } }));
        await Expect(HttpStatusCode.OK, await As(boss).PutAsJsonAsync($"/api/super-admin/users/{staff.Id}/permissions", new { permissions = new[] { Permissions.BooksManage, Permissions.ReportsView } }));
    }

    [Fact]
    public async Task Stale_permission_rows_from_another_role_grant_nothing()
    {
        // A staff member holding an operations permission row (e.g. left over from a previous role).
        var staff = AddUser(UserRole.AmagosoStaff, Permissions.LibrariesManage);
        await Expect(HttpStatusCode.Forbidden, await As(staff).PostAsJsonAsync("/api/operations/libraries", new { name = "Sneaky library" }));
    }

    // ---------------------------------------------------------------- 5. super admin
    [Fact]
    public async Task Only_super_admin_assigns_roles_and_the_last_super_admin_is_protected()
    {
        var boss = AddUser(UserRole.SuperAdmin);
        var target = AddUser(UserRole.IndividualUser);
        await Expect(HttpStatusCode.OK, await As(boss).PutAsJsonAsync($"/api/super-admin/users/{target.Id}/role", new { role = "LIBRARY_OPERATIONS_ADMIN" }));
        Assert.Equal(UserRole.LibraryOperationsAdmin, _api.Query(db => db.Users.Single(u => u.Id == target.Id).Role));
        // Defaults are granted, and only from the operations set.
        var granted = _api.Query(db => db.StaffPermissions.Where(p => p.UserId == target.Id).Select(p => p.Permission).ToList());
        Assert.NotEmpty(granted);
        Assert.All(granted, p => Assert.Contains(p, Permissions.GrantableTo(UserRole.LibraryOperationsAdmin)));
        await Expect(HttpStatusCode.BadRequest, await As(boss).PutAsJsonAsync($"/api/super-admin/users/{boss.Id}/role", new { role = "INDIVIDUAL_USER" }));
    }

    // ---------------------------------------------------------------- support
    [Fact]
    public async Task Support_tickets_are_private_and_internal_notes_stay_internal()
    {
        var requester = AddUser(UserRole.IndividualUser);
        var other = AddUser(UserRole.IndividualUser);
        var agent = AddUser(UserRole.LibraryOperationsAdmin, Permissions.SupportManage);
        var contentAgent = AddUser(UserRole.AmagosoStaff, Permissions.SupportContent);

        var created = await As(requester).PostAsJsonAsync("/api/support/tickets",
            new { subject = "Subscription question", description = "When does our library plan renew?", category = "subscription" });
        await Expect(HttpStatusCode.OK, created);
        var ticket = await Data(created);
        var id = ticket.GetProperty("id").GetGuid();
        Assert.Equal("library_operations", ticket.GetProperty("team").GetString());

        await Expect(HttpStatusCode.NotFound, await As(other).GetAsync($"/api/support/tickets/{id}"));
        await Expect(HttpStatusCode.NotFound, await As(contentAgent).GetAsync($"/api/support/tickets/{id}")); // not their team
        await Expect(HttpStatusCode.Forbidden, await As(requester).PostAsJsonAsync($"/api/support/tickets/{id}/messages", new { body = "sneaky", isInternal = true }));

        await Expect(HttpStatusCode.OK, await As(agent).PostAsJsonAsync($"/api/support/tickets/{id}/messages", new { body = "Check the billing history first.", isInternal = true }));
        await Expect(HttpStatusCode.OK, await As(agent).PostAsJsonAsync($"/api/support/tickets/{id}/messages", new { body = "It renews on the 1st.", isInternal = false }));

        var seen = await Data(await As(requester).GetAsync($"/api/support/tickets/{id}"));
        var bodies = seen.GetProperty("messages").EnumerateArray().Select(m => m.GetProperty("body").GetString()).ToList();
        Assert.Contains("It renews on the 1st.", bodies);
        Assert.DoesNotContain("Check the billing history first.", bodies);

        // Resolving requires resolution notes.
        await Expect(HttpStatusCode.BadRequest, await As(agent).PutAsJsonAsync($"/api/support/tickets/{id}", new { status = "RESOLVED" }));
        await Expect(HttpStatusCode.OK, await As(agent).PutAsJsonAsync($"/api/support/tickets/{id}", new { status = "RESOLVED", resolutionNotes = "Explained renewal date." }));
    }

    [Fact]
    public async Task Public_contact_form_creates_an_enquiry_and_rejects_bots()
    {
        var anon = _api.CreateClient();
        var ok = await anon.PostAsJsonAsync("/api/support/contact", new { name = "Visitor", email = "visitor@example.test", subject = "Hello there", message = "I would like to know more about libraries." });
        await Expect(HttpStatusCode.OK, ok);
        await Expect(HttpStatusCode.BadRequest, await anon.PostAsJsonAsync("/api/support/contact",
            new { name = "Bot", email = "bot@example.test", subject = "Buy now", message = "Cheap things for sale today!!!", website = "http://spam.test" }));
    }
}
