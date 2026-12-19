namespace AmagosoDL.Api.Domain;

// Entities mirror the live Supabase tables. Only confirmed columns are mapped (docs/AUDIT.md §1.1)
// plus the columns/tables added by supabase/migrations/20261220000100_commerce_access.sql.

public class AppUser
{
    public Guid Id { get; set; }                       // = auth.users.id
    public string Email { get; set; } = string.Empty;
    public string? FirstName { get; set; }
    public string? LastName { get; set; }
    public string? Phone { get; set; }
    public string? AvatarUrl { get; set; }
    public UserRole Role { get; set; } = UserRole.IndividualUser;
    public UserStatus Status { get; set; } = UserStatus.Active;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public List<LibraryMember> Memberships { get; set; } = new();

    public string FullName => string.Join(' ', new[] { FirstName, LastName }.Where(s => !string.IsNullOrWhiteSpace(s))) is { Length: > 0 } n
        ? n : Email.Split('@')[0];
}

public class Library
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public string? Province { get; set; }
    public string? City { get; set; }
    public string? Address { get; set; }
    public LibraryStatus Status { get; set; } = LibraryStatus.Pending;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public List<LibraryMember> Members { get; set; } = new();
    public List<Subscription> Subscriptions { get; set; } = new();
}

public class LibraryMember
{
    public Guid Id { get; set; }
    public Guid LibraryId { get; set; }
    public Guid UserId { get; set; }
    public MemberRole Role { get; set; } = MemberRole.LibraryUser;
    public UserStatus Status { get; set; } = UserStatus.Active;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public Library Library { get; set; } = null!;
    public AppUser User { get; set; } = null!;
}

public class Language
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Code { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; }
}

public class Genre
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; }
}

public class Book
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? AuthorName { get; set; }
    public string? Description { get; set; }
    public string? CoverUrl { get; set; }
    public string? BookFilePath { get; set; }          // object path in the private book-files bucket
    public string? Isbn { get; set; }
    public string? Publisher { get; set; }
    public int? PublicationYear { get; set; }
    public Guid? LanguageId { get; set; }
    public Guid? GenreId { get; set; }
    public BookStatus Status { get; set; } = BookStatus.Draft;
    public bool IsFeatured { get; set; }
    public bool IsNew { get; set; }
    public bool IsPopular { get; set; }
    public decimal? Price { get; set; }
    public string Currency { get; set; } = "ZAR";
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public DateTime? PublishedAt { get; set; }

    public Language? Language { get; set; }
    public Genre? Genre { get; set; }
    public List<CollectionBook> CollectionBooks { get; set; } = new();
}

public class Collection
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? CoverUrl { get; set; }
    public bool IsFeatured { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public List<CollectionBook> Books { get; set; } = new();
}

public class CollectionBook
{
    public Guid Id { get; set; }
    public Guid CollectionId { get; set; }
    public Guid BookId { get; set; }
    public DateTime CreatedAt { get; set; }

    public Collection Collection { get; set; } = null!;
    public Book Book { get; set; } = null!;
}

public class Plan
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public PlanType Type { get; set; }
    public decimal Price { get; set; }
    public string Currency { get; set; } = "ZAR";
    public BillingInterval BillingInterval { get; set; }
    public int? MaxUsers { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class Subscription
{
    public Guid Id { get; set; }
    public Guid? UserId { get; set; }
    public Guid? LibraryId { get; set; }
    public Guid PlanId { get; set; }
    public SubscriptionStatus Status { get; set; }
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public string? Provider { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public Plan Plan { get; set; } = null!;
    public Library? Library { get; set; }
}

public class Payment
{
    public Guid Id { get; set; }
    public Guid? UserId { get; set; }
    public Guid? LibraryId { get; set; }
    public Guid? SubscriptionId { get; set; }
    public Guid? BookId { get; set; }
    public Guid? PlanId { get; set; }
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "ZAR";
    public PaymentStatus Status { get; set; } = PaymentStatus.Pending;
    public string? Provider { get; set; }
    public string? ProviderPaymentId { get; set; }
    public string? Purpose { get; set; }
    public string? Reference { get; set; }             // our merchant reference, unique
    public string? FailureReason { get; set; }
    public DateTime? PaidAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public AppUser? User { get; set; }
    public Library? Library { get; set; }
    public Book? Book { get; set; }
}

public class BookEntitlement
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public Guid BookId { get; set; }
    public Guid? PaymentId { get; set; }
    public string Source { get; set; } = "purchase";
    public string Status { get; set; } = EntitlementStatuses.Active;
    public DateTime GrantedAt { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public DateTime? RevokedAt { get; set; }
    public DateTime CreatedAt { get; set; }

    public Book Book { get; set; } = null!;
}

public class ReadingProgress
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public Guid BookId { get; set; }
    public decimal ProgressPercentage { get; set; }
    public int? CurrentPage { get; set; }
    public int? TotalPages { get; set; }
    public DateTime? LastReadAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public Book Book { get; set; } = null!;
}

public class Bookmark
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public Guid BookId { get; set; }
    public int? PageNumber { get; set; }
    public string? Location { get; set; }
    public string? Note { get; set; }
    public DateTime CreatedAt { get; set; }

    public Book Book { get; set; } = null!;
}

public class ReadingHistory
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public Guid BookId { get; set; }
    public DateTime StartedAt { get; set; }
    public DateTime? EndedAt { get; set; }
    public int DurationSeconds { get; set; }
    public bool Completed { get; set; }
    public DateTime CreatedAt { get; set; }

    public Book Book { get; set; } = null!;
}

public class LibraryInvitation
{
    public Guid Id { get; set; }
    public Guid LibraryId { get; set; }
    public string Email { get; set; } = string.Empty;
    public Guid? InvitedBy { get; set; }
    public string Status { get; set; } = "pending";
    public DateTime ExpiresAt { get; set; }
    public DateTime? AcceptedAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class Notification
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Body { get; set; }
    public string? Link { get; set; }
    public DateTime? ReadAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class StaffPermission
{
    public Guid UserId { get; set; }
    public string Permission { get; set; } = string.Empty;
    public Guid? GrantedBy { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class PlatformSetting
{
    public string Key { get; set; } = string.Empty;
    public string Value { get; set; } = "null";        // jsonb
    public Guid? UpdatedBy { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class AuditLog
{
    public Guid Id { get; set; }
    public Guid? UserId { get; set; }
    public Guid? LibraryId { get; set; }
    public string Action { get; set; } = string.Empty;
    public string? ResourceType { get; set; }
    public string? ResourceId { get; set; }
    public string? Description { get; set; }
    public string? IpAddress { get; set; }
    public string? UserAgent { get; set; }
    public DateTime CreatedAt { get; set; }
}
