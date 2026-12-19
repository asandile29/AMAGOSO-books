using AmagosoDL.Api.Domain;
using AmagosoDL.Api.Services;

namespace AmagosoDL.Api.Tests;

public class BookAccessServiceTests
{
    private readonly TestData _t = new();
    private readonly TestClock _clock = new(TestData.Today);
    private BookAccessService Sut => new(_t.Db, _clock);
    private static DateTime Day(int offset) => TestData.Today.UtcDateTime.Date.AddDays(offset);

    [Fact]
    public async Task Reader_without_purchase_or_library_is_denied()
    {
        var user = _t.User();
        var book = _t.Book();
        var d = await Sut.CheckAsync(user.Id, book.Id);
        Assert.False(d.Allowed);
        Assert.Equal(DenialReason.NoEntitlement, d.Denial);
    }

    [Fact]
    public async Task Purchased_book_is_allowed()
    {
        var user = _t.User();
        var book = _t.Book();
        _t.Entitle(user, book);
        var d = await Sut.CheckAsync(user.Id, book.Id);
        Assert.True(d.Allowed);
        Assert.Equal(AccessReason.Purchase, d.Reason);
    }

    [Fact]
    public async Task Purchase_does_not_grant_other_books()
    {
        var user = _t.User();
        _t.Entitle(user, _t.Book());
        var other = _t.Book();
        Assert.False((await Sut.CheckAsync(user.Id, other.Id)).Allowed);
    }

    [Fact]
    public async Task Another_users_purchase_does_not_grant_access()
    {
        var buyer = _t.User();
        var other = _t.User();
        var book = _t.Book();
        _t.Entitle(buyer, book);
        Assert.False((await Sut.CheckAsync(other.Id, book.Id)).Allowed);
    }

    [Theory]
    [InlineData(EntitlementStatuses.Revoked, false, false)]
    [InlineData(EntitlementStatuses.Expired, false, false)]
    [InlineData(EntitlementStatuses.Active, true, false)]   // revoked_at set
    [InlineData(EntitlementStatuses.Active, false, true)]   // expires_at in the past
    public async Task Revoked_or_expired_entitlement_is_denied(string status, bool revoked, bool expired)
    {
        var user = _t.User();
        var book = _t.Book();
        _t.Entitle(user, book, status, expiresAt: expired ? Day(-1) : null, revokedAt: revoked ? Day(-1) : null);
        Assert.False((await Sut.CheckAsync(user.Id, book.Id)).Allowed);
    }

    [Theory]
    [InlineData(BookStatus.Draft)]
    [InlineData(BookStatus.Archived)]
    public async Task Unpublished_book_is_denied_even_when_purchased(BookStatus status)
    {
        var user = _t.User();
        var book = _t.Book(status);
        _t.Entitle(user, book);
        var d = await Sut.CheckAsync(user.Id, book.Id);
        Assert.False(d.Allowed);
        Assert.Equal(DenialReason.BookNotPublished, d.Denial);
    }

    [Theory]
    [InlineData(UserStatus.Suspended)]
    [InlineData(UserStatus.Inactive)]
    [InlineData(UserStatus.Pending)]
    public async Task Inactive_user_is_denied_even_when_purchased(UserStatus status)
    {
        var user = _t.User(status: status);
        var book = _t.Book();
        _t.Entitle(user, book);
        var d = await Sut.CheckAsync(user.Id, book.Id);
        Assert.False(d.Allowed);
        Assert.Equal(DenialReason.UserInactive, d.Denial);
    }

    [Fact]
    public async Task Unknown_user_or_book_is_denied()
    {
        var user = _t.User();
        Assert.Equal(DenialReason.UserNotFound, (await Sut.CheckAsync(Guid.NewGuid(), _t.Book().Id)).Denial);
        Assert.Equal(DenialReason.BookNotFound, (await Sut.CheckAsync(user.Id, Guid.NewGuid())).Denial);
    }

    [Fact]
    public async Task Active_member_of_subscribed_library_is_allowed()
    {
        var lib = _t.Library();
        _t.Subscribe(lib, _t.Plan(), Day(-10), Day(20));
        var user = _t.User();
        _t.Member(lib, user);
        var d = await Sut.CheckAsync(user.Id, _t.Book().Id);
        Assert.True(d.Allowed);
        Assert.Equal(AccessReason.LibraryMembership, d.Reason);
        Assert.Equal(lib.Id, d.LibraryId);
    }

    [Fact]
    public async Task Subscription_is_valid_through_its_end_date()
    {
        var lib = _t.Library();
        _t.Subscribe(lib, _t.Plan(), Day(-30), Day(0));
        var user = _t.User();
        _t.Member(lib, user);
        Assert.True((await Sut.CheckAsync(user.Id, _t.Book().Id)).Allowed);
    }

    [Fact]
    public async Task Expired_subscription_is_denied()
    {
        var lib = _t.Library();
        _t.Subscribe(lib, _t.Plan(), Day(-30), Day(-1));
        var user = _t.User();
        _t.Member(lib, user);
        Assert.False((await Sut.CheckAsync(user.Id, _t.Book().Id)).Allowed);
    }

    [Fact]
    public async Task Future_subscription_is_denied_until_it_starts()
    {
        var lib = _t.Library();
        _t.Subscribe(lib, _t.Plan(), Day(1), Day(30));
        var user = _t.User();
        _t.Member(lib, user);
        Assert.False((await Sut.CheckAsync(user.Id, _t.Book().Id)).Allowed);
    }

    [Theory]
    [InlineData(SubscriptionStatus.Cancelled)]
    [InlineData(SubscriptionStatus.Expired)]
    [InlineData(SubscriptionStatus.PastDue)]
    public async Task Non_active_subscription_is_denied(SubscriptionStatus status)
    {
        var lib = _t.Library();
        _t.Subscribe(lib, _t.Plan(), Day(-1), Day(30), status);
        var user = _t.User();
        _t.Member(lib, user);
        Assert.False((await Sut.CheckAsync(user.Id, _t.Book().Id)).Allowed);
    }

    [Theory]
    [InlineData(UserStatus.Suspended)]
    [InlineData(UserStatus.Inactive)]
    [InlineData(UserStatus.Pending)]
    public async Task Deactivated_member_is_denied(UserStatus memberStatus)
    {
        var lib = _t.Library();
        _t.Subscribe(lib, _t.Plan(), Day(-1), Day(30));
        var user = _t.User();
        _t.Member(lib, user, status: memberStatus);
        Assert.False((await Sut.CheckAsync(user.Id, _t.Book().Id)).Allowed);
    }

    [Theory]
    [InlineData(LibraryStatus.Suspended)]
    [InlineData(LibraryStatus.Pending)]
    [InlineData(LibraryStatus.Inactive)]
    [InlineData(LibraryStatus.Rejected)]
    public async Task Member_of_non_active_library_is_denied(LibraryStatus libraryStatus)
    {
        var lib = _t.Library(libraryStatus);
        _t.Subscribe(lib, _t.Plan(), Day(-1), Day(30));
        var user = _t.User();
        _t.Member(lib, user);
        Assert.False((await Sut.CheckAsync(user.Id, _t.Book().Id)).Allowed);
    }

    [Fact]
    public async Task Subscription_of_another_library_does_not_grant_access()
    {
        var paid = _t.Library();
        _t.Subscribe(paid, _t.Plan(), Day(-1), Day(30));
        var unpaid = _t.Library();
        var user = _t.User();
        _t.Member(unpaid, user);
        Assert.False((await Sut.CheckAsync(user.Id, _t.Book().Id)).Allowed);
    }

    [Fact]
    public async Task Library_member_cannot_read_unpublished_book()
    {
        var lib = _t.Library();
        _t.Subscribe(lib, _t.Plan(), Day(-1), Day(30));
        var user = _t.User();
        _t.Member(lib, user);
        Assert.False((await Sut.CheckAsync(user.Id, _t.Book(BookStatus.Draft).Id)).Allowed);
    }

    [Theory]
    [InlineData(UserRole.AmagosoStaff)]
    [InlineData(UserRole.SuperAdmin)]
    public async Task Staff_can_preview_any_book_including_drafts(UserRole role)
    {
        var staff = _t.User(role);
        var d = await Sut.CheckAsync(staff.Id, _t.Book(BookStatus.Draft).Id);
        Assert.True(d.Allowed);
        Assert.Equal(AccessReason.StaffPreview, d.Reason);
    }

    [Fact]
    public async Task Suspended_staff_cannot_preview()
    {
        var staff = _t.User(UserRole.AmagosoStaff, UserStatus.Suspended);
        Assert.False((await Sut.CheckAsync(staff.Id, _t.Book().Id)).Allowed);
    }

    [Fact]
    public async Task Readable_ids_match_individual_checks()
    {
        var user = _t.User();
        var owned = _t.Book();
        var ownedDraft = _t.Book(BookStatus.Draft);
        var notOwned = _t.Book();
        _t.Entitle(user, owned);
        _t.Entitle(user, ownedDraft);

        var ids = await Sut.ReadableBookIdsAsync(user.Id, [owned.Id, ownedDraft.Id, notOwned.Id]);
        Assert.Equal([owned.Id], ids);
    }

    [Fact]
    public async Task Readable_ids_for_library_member_cover_published_catalogue()
    {
        var lib = _t.Library();
        _t.Subscribe(lib, _t.Plan(), Day(-1), Day(30));
        var user = _t.User();
        _t.Member(lib, user);
        var a = _t.Book();
        var b = _t.Book();
        var draft = _t.Book(BookStatus.Draft);

        var ids = await Sut.ReadableBookIdsAsync(user.Id, [a.Id, b.Id, draft.Id]);
        Assert.Equal(new HashSet<Guid> { a.Id, b.Id }, ids);
    }
}
