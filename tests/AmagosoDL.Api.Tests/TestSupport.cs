using AmagosoDL.Api.Data;
using AmagosoDL.Api.Domain;
using AmagosoDL.Api.DTOs;
using AmagosoDL.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace AmagosoDL.Api.Tests;

/// <summary>Fixed clock so date-boundary rules are deterministic.</summary>
public sealed class TestClock(DateTimeOffset now) : TimeProvider
{
    public DateTimeOffset Now { get; set; } = now;
    public override DateTimeOffset GetUtcNow() => Now;
}

public sealed class NullAudit : IAuditService
{
    public List<string> Actions { get; } = [];
    public Task LogAsync(string action, string? resourceType, string? resourceId, string? description, Guid? libraryId = null,
        CancellationToken ct = default, Guid? actorOverride = null)
    {
        Actions.Add(action);
        return Task.CompletedTask;
    }
}

public sealed class NullNotifications : INotificationService
{
    public List<(Guid User, string Title)> Sent { get; } = [];
    public Task NotifyAsync(Guid userId, string title, string? body, string? link, CancellationToken ct = default)
    {
        Sent.Add((userId, title));
        return Task.CompletedTask;
    }
    public Task<IReadOnlyList<NotificationDto>> ListAsync(Guid userId, CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyList<NotificationDto>>([]);
    public Task MarkReadAsync(Guid userId, Guid? notificationId, CancellationToken ct = default) => Task.CompletedTask;
}

/// <summary>Builds an isolated in-memory model of the live schema plus helpers to seed it.</summary>
public sealed class TestData
{
    public static readonly DateTimeOffset Today = new(2026, 12, 20, 10, 0, 0, TimeSpan.Zero);

    public AppDbContext Db { get; }

    public TestData()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase($"amagoso-{Guid.NewGuid():N}")
            .Options;
        Db = new AppDbContext(options);
    }

    public AppUser User(UserRole role = UserRole.IndividualUser, UserStatus status = UserStatus.Active, string? email = null)
    {
        var u = new AppUser { Id = Guid.NewGuid(), Email = email ?? $"{Guid.NewGuid():N}@example.test", FirstName = "Test", Role = role, Status = status };
        Db.Users.Add(u);
        Db.SaveChanges();
        return u;
    }

    public Book Book(BookStatus status = BookStatus.Published, decimal? price = 99m)
    {
        var b = new Book { Id = Guid.NewGuid(), Title = $"Book {Guid.NewGuid():N}", AuthorName = "Author", Status = status, Price = price, BookFilePath = "books/x/file.pdf" };
        Db.Books.Add(b);
        Db.SaveChanges();
        return b;
    }

    public Plan Plan(decimal price = 500m, BillingInterval interval = BillingInterval.Monthly, int? maxUsers = 100)
    {
        var p = new Plan { Id = Guid.NewGuid(), Name = "Library", Type = PlanType.Library, Price = price, BillingInterval = interval, MaxUsers = maxUsers, IsActive = true };
        Db.Plans.Add(p);
        Db.SaveChanges();
        return p;
    }

    public Library Library(LibraryStatus status = LibraryStatus.Active)
    {
        var l = new Library { Id = Guid.NewGuid(), Name = $"Library {Guid.NewGuid():N}", Status = status };
        Db.Libraries.Add(l);
        Db.SaveChanges();
        return l;
    }

    public Subscription Subscribe(Library library, Plan plan, DateTime? start, DateTime? end, SubscriptionStatus status = SubscriptionStatus.Active)
    {
        var s = new Subscription { Id = Guid.NewGuid(), LibraryId = library.Id, PlanId = plan.Id, Status = status, StartDate = start, EndDate = end, Provider = "manual" };
        Db.Subscriptions.Add(s);
        Db.SaveChanges();
        return s;
    }

    public LibraryMember Member(Library library, AppUser user, MemberRole role = MemberRole.LibraryUser, UserStatus status = UserStatus.Active)
    {
        var m = new LibraryMember { Id = Guid.NewGuid(), LibraryId = library.Id, UserId = user.Id, Role = role, Status = status };
        Db.LibraryMembers.Add(m);
        Db.SaveChanges();
        return m;
    }

    public BookEntitlement Entitle(AppUser user, Book book, string status = EntitlementStatuses.Active, DateTime? expiresAt = null, DateTime? revokedAt = null)
    {
        var e = new BookEntitlement { Id = Guid.NewGuid(), UserId = user.Id, BookId = book.Id, Status = status, ExpiresAt = expiresAt, RevokedAt = revokedAt };
        Db.BookEntitlements.Add(e);
        Db.SaveChanges();
        return e;
    }
}
