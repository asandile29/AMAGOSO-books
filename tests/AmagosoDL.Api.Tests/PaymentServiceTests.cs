using System.Net;
using AmagosoDL.Api.Common;
using AmagosoDL.Api.Domain;
using AmagosoDL.Api.Integrations;
using AmagosoDL.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace AmagosoDL.Api.Tests;

public class PaymentServiceTests
{
    private sealed class FakeGateway : IPaymentGateway
    {
        public string Name => "payfast";
        public CheckoutSession CreateCheckout(CheckoutRequest r) =>
            new(Name, r.Reference, "POST", "https://sandbox.payfast.co.za/eng/process", new Dictionary<string, string> { ["m_payment_id"] = r.Reference }, null);
        public Task<VerifiedNotification?> VerifyNotificationAsync(IReadOnlyList<KeyValuePair<string, string>> form, IPAddress? remoteIp,
            Func<string, decimal?> expectedAmount, CancellationToken ct) => Task.FromResult<VerifiedNotification?>(null);
    }

    private readonly TestData _t = new();
    private readonly TestClock _clock = new(TestData.Today);
    private readonly NullAudit _audit = new();
    private readonly NullNotifications _notes = new();
    private PaymentService Sut => new(_t.Db, new FakeGateway(), _audit, _notes, _clock, NullLogger<PaymentService>.Instance);
    private static DateTime Day(int offset) => TestData.Today.UtcDateTime.Date.AddDays(offset);

    private static VerifiedNotification Paid(string reference, decimal amount, GatewayOutcome outcome = GatewayOutcome.Successful) =>
        new(reference, "pf-123", amount, outcome, null);

    // ---------------------------------------------------------------- book purchase

    [Fact]
    public async Task Starting_a_purchase_creates_a_pending_payment_and_grants_nothing()
    {
        var user = _t.User();
        var book = _t.Book(price: 120m);

        var session = await Sut.StartBookPurchaseAsync(user.Id, book.Id);

        var payment = await _t.Db.Payments.SingleAsync();
        Assert.Equal(session.Reference, payment.Reference);
        Assert.StartsWith("AMG-", payment.Reference);
        Assert.Equal(PaymentStatus.Pending, payment.Status);
        Assert.Equal(120m, payment.Amount);   // price comes from the server, not the client
        Assert.Equal(PaymentPurposes.BookPurchase, payment.Purpose);
        Assert.Empty(_t.Db.BookEntitlements);
    }

    [Theory]
    [InlineData(BookStatus.Draft, 50)]
    [InlineData(BookStatus.Archived, 50)]
    [InlineData(BookStatus.Published, 0)]
    public async Task Unpurchasable_books_are_rejected(BookStatus status, int price)
    {
        var user = _t.User();
        var book = _t.Book(status, price);
        await Assert.ThrowsAsync<ValidationException>(() => Sut.StartBookPurchaseAsync(user.Id, book.Id));
        Assert.Empty(_t.Db.Payments);
    }

    [Fact]
    public async Task Book_without_price_is_rejected()
    {
        var user = _t.User();
        var book = _t.Book(price: null);
        await Assert.ThrowsAsync<ValidationException>(() => Sut.StartBookPurchaseAsync(user.Id, book.Id));
    }

    [Fact]
    public async Task Buying_an_owned_book_is_a_conflict()
    {
        var user = _t.User();
        var book = _t.Book();
        _t.Entitle(user, book);
        await Assert.ThrowsAsync<ConflictException>(() => Sut.StartBookPurchaseAsync(user.Id, book.Id));
    }

    [Fact]
    public async Task Successful_payment_grants_the_book()
    {
        var user = _t.User();
        var book = _t.Book(price: 80m);
        var session = await Sut.StartBookPurchaseAsync(user.Id, book.Id);

        var payment = await Sut.CompleteAsync(Paid(session.Reference, 80m), "payfast");

        Assert.Equal(PaymentStatus.Successful, payment.Status);
        Assert.NotNull(payment.PaidAt);
        var e = await _t.Db.BookEntitlements.SingleAsync();
        Assert.Equal((user.Id, book.Id, EntitlementStatuses.Active, payment.Id), (e.UserId, e.BookId, e.Status, e.PaymentId));
        Assert.True((await new BookAccessService(_t.Db, _clock).CheckAsync(user.Id, book.Id)).Allowed);
    }

    [Fact]
    public async Task Repeated_notifications_are_idempotent()
    {
        var user = _t.User();
        var book = _t.Book(price: 80m);
        var session = await Sut.StartBookPurchaseAsync(user.Id, book.Id);

        await Sut.CompleteAsync(Paid(session.Reference, 80m), "payfast");
        await Sut.CompleteAsync(Paid(session.Reference, 80m), "payfast");
        // A late "failed" replay must not undo a completed payment.
        var p = await Sut.CompleteAsync(Paid(session.Reference, 80m, GatewayOutcome.Failed), "payfast");

        Assert.Equal(PaymentStatus.Successful, p.Status);
        Assert.Single(_t.Db.BookEntitlements);
        Assert.Single(_notes.Sent);
    }

    [Theory]
    [InlineData(GatewayOutcome.Failed, PaymentStatus.Failed)]
    [InlineData(GatewayOutcome.Cancelled, PaymentStatus.Cancelled)]
    [InlineData(GatewayOutcome.Pending, PaymentStatus.Pending)]
    public async Task Unsuccessful_payment_grants_nothing(GatewayOutcome outcome, PaymentStatus expected)
    {
        var user = _t.User();
        var book = _t.Book(price: 80m);
        var session = await Sut.StartBookPurchaseAsync(user.Id, book.Id);

        var p = await Sut.CompleteAsync(Paid(session.Reference, 80m, outcome), "payfast");

        Assert.Equal(expected, p.Status);
        Assert.Empty(_t.Db.BookEntitlements);
    }

    [Fact]
    public async Task Amount_mismatch_is_rejected_and_grants_nothing()
    {
        var user = _t.User();
        var book = _t.Book(price: 80m);
        var session = await Sut.StartBookPurchaseAsync(user.Id, book.Id);

        await Assert.ThrowsAsync<ValidationException>(() => Sut.CompleteAsync(Paid(session.Reference, 1m), "payfast"));

        _t.Db.ChangeTracker.Clear();
        Assert.Equal(PaymentStatus.Pending, (await _t.Db.Payments.SingleAsync()).Status);
        Assert.Empty(_t.Db.BookEntitlements);
    }

    [Fact]
    public async Task Provider_mismatch_is_rejected()
    {
        var user = _t.User();
        var book = _t.Book(price: 80m);
        var session = await Sut.StartBookPurchaseAsync(user.Id, book.Id);
        await Assert.ThrowsAsync<ValidationException>(() => Sut.CompleteAsync(Paid(session.Reference, 80m), "dev"));
        Assert.Empty(_t.Db.BookEntitlements);
    }

    [Fact]
    public async Task Unknown_reference_is_not_found()
    {
        await Assert.ThrowsAsync<NotFoundException>(() => Sut.CompleteAsync(Paid("AMG-nope", 1m), "payfast"));
    }

    [Fact]
    public async Task Purchase_after_revocation_reactivates_the_entitlement()
    {
        var user = _t.User();
        var book = _t.Book(price: 80m);
        _t.Entitle(user, book, EntitlementStatuses.Revoked, revokedAt: Day(-2));
        var session = await Sut.StartBookPurchaseAsync(user.Id, book.Id);

        await Sut.CompleteAsync(Paid(session.Reference, 80m), "payfast");

        var e = await _t.Db.BookEntitlements.SingleAsync();
        Assert.Equal(EntitlementStatuses.Active, e.Status);
        Assert.Null(e.RevokedAt);
    }

    [Fact]
    public async Task Payment_status_is_only_visible_to_the_payer()
    {
        var user = _t.User();
        var stranger = _t.User();
        var session = await Sut.StartBookPurchaseAsync(user.Id, _t.Book().Id);

        Assert.Equal("Pending", (await Sut.GetStatusAsync(user.Id, session.Reference)).Status, ignoreCase: true);
        await Assert.ThrowsAsync<NotFoundException>(() => Sut.GetStatusAsync(stranger.Id, session.Reference));
    }

    // ---------------------------------------------------------------- library subscription

    [Fact]
    public async Task Plan_without_price_cannot_be_bought_online()
    {
        var admin = _t.User(UserRole.LibraryAdmin);
        var lib = _t.Library(LibraryStatus.Pending);
        var plan = _t.Plan(price: 0m);
        await Assert.ThrowsAsync<ValidationException>(() => Sut.StartLibrarySubscriptionAsync(admin.Id, lib.Id, plan.Id));
    }

    [Fact]
    public async Task Successful_subscription_payment_activates_library_for_one_interval()
    {
        var admin = _t.User(UserRole.LibraryAdmin);
        var lib = _t.Library(LibraryStatus.Pending);
        var plan = _t.Plan(price: 500m);
        var session = await Sut.StartLibrarySubscriptionAsync(admin.Id, lib.Id, plan.Id);

        await Sut.CompleteAsync(Paid(session.Reference, 500m), "payfast");

        var sub = await _t.Db.Subscriptions.SingleAsync();
        Assert.Equal(SubscriptionStatus.Active, sub.Status);
        Assert.Equal(Day(0), sub.StartDate);
        Assert.Equal(Day(0).AddMonths(1), sub.EndDate);
        Assert.Equal(LibraryStatus.Active, (await _t.Db.Libraries.SingleAsync()).Status);
        Assert.Equal(sub.Id, (await _t.Db.Payments.SingleAsync()).SubscriptionId);
    }

    [Fact]
    public async Task Renewal_extends_from_the_current_end_date()
    {
        var admin = _t.User(UserRole.LibraryAdmin);
        var lib = _t.Library();
        var plan = _t.Plan(price: 500m, interval: BillingInterval.Yearly);
        var existing = _t.Subscribe(lib, plan, Day(-300), Day(65));
        var session = await Sut.StartLibrarySubscriptionAsync(admin.Id, lib.Id, plan.Id);

        await Sut.CompleteAsync(Paid(session.Reference, 500m), "payfast");

        var sub = await _t.Db.Subscriptions.SingleAsync();
        Assert.Equal(existing.Id, sub.Id);
        Assert.Equal(Day(65).AddYears(1), sub.EndDate);
    }

    [Fact]
    public async Task Failed_subscription_payment_does_not_activate()
    {
        var admin = _t.User(UserRole.LibraryAdmin);
        var lib = _t.Library(LibraryStatus.Pending);
        var plan = _t.Plan(price: 500m);
        var session = await Sut.StartLibrarySubscriptionAsync(admin.Id, lib.Id, plan.Id);

        await Sut.CompleteAsync(Paid(session.Reference, 500m, GatewayOutcome.Failed), "payfast");

        Assert.Empty(_t.Db.Subscriptions);
        Assert.Equal(LibraryStatus.Pending, (await _t.Db.Libraries.SingleAsync()).Status);
    }
}
