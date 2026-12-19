using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace AmagosoDL.Api.Models.Supabase;

public enum UserRole { SuperAdmin, AmagosoStaff, LibraryAdmin, LibraryUser, IndividualUser }
public enum UserStatus { Active, Disabled }
public enum LibraryStatus { Active, Suspended, Pending }
public enum MemberRole { LibraryAdmin, LibraryUser }
public enum PlanType { Individual, Library }
public enum BillingInterval { Monthly, Annual }
public enum SubscriptionStatus { Pending, Active, Cancelled, Expired, PastDue }
public enum PaymentStatus { Pending, Successful, Failed, Refunded, Cancelled }
public enum InvoiceStatus { Pending, Paid, Overdue, Cancelled }
public enum BookStatus { Draft, Published, Archived }
public enum LicenceStatus { Pending, Active, Expired, Revoked }
public enum SupportPriority { Low, Medium, High, Urgent }
public enum SupportStatus { Open, InProgress, Resolved, Closed }

public static class EnumConverters
{
    public static ValueConverter<TEnum, string> SnakeCaseEnum<TEnum>() where TEnum : struct, Enum
    {
        return new ValueConverter<TEnum, string>(
            v => ToSnakeCase(v.ToString()),
            v => ParseSnakeCase<TEnum>(v));
    }

    private static string ToSnakeCase(string value)
    {
        return Regex.Replace(value, "([a-z0-9])([A-Z])", "$1_$2").ToLowerInvariant();
    }

    private static TEnum ParseSnakeCase<TEnum>(string value) where TEnum : struct, Enum
    {
        var normalized = value.Replace("_", string.Empty, StringComparison.Ordinal).ToLowerInvariant();
        foreach (var item in Enum.GetNames(typeof(TEnum)))
        {
            if (item.ToLowerInvariant() == normalized)
            {
                return (TEnum)Enum.Parse(typeof(TEnum), item);
            }
        }

        throw new InvalidOperationException($"Cannot map enum value '{value}' to {typeof(TEnum).Name}.");
    }
}

public class UserEntity
{
    public Guid Id { get; set; }
    public string Email { get; set; } = string.Empty;
    public string? FirstName { get; set; }
    public string? LastName { get; set; }
    public UserRole Role { get; set; } = UserRole.IndividualUser;
    public UserStatus Status { get; set; } = UserStatus.Active;
    public Guid? LibraryId { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public LibraryEntity? Library { get; set; }
    public List<LibraryMemberEntity> LibraryMembers { get; set; } = new();
    public List<SubscriptionEntity> Subscriptions { get; set; } = new();
    public List<PaymentEntity> Payments { get; set; } = new();
    public List<InvoiceEntity> Invoices { get; set; } = new();
    public List<ReadingProgressEntity> ReadingProgress { get; set; } = new();
    public List<BookmarkEntity> Bookmarks { get; set; } = new();
    public List<ReadingHistoryEntity> ReadingHistory { get; set; } = new();
    public List<SupportTicketEntity> SupportTickets { get; set; } = new();
}

public class LibraryEntity
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Location { get; set; }
    public string? Province { get; set; }
    public LibraryStatus Status { get; set; } = LibraryStatus.Active;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public List<UserEntity> Users { get; set; } = new();
    public List<LibraryMemberEntity> LibraryMembers { get; set; } = new();
    public List<SubscriptionEntity> Subscriptions { get; set; } = new();
    public List<PaymentEntity> Payments { get; set; } = new();
    public List<InvoiceEntity> Invoices { get; set; } = new();
    public List<SupportTicketEntity> SupportTickets { get; set; } = new();
}

public class LibraryMemberEntity
{
    public Guid Id { get; set; }
    public Guid LibraryId { get; set; }
    public Guid UserId { get; set; }
    public MemberRole Role { get; set; } = MemberRole.LibraryUser;
    public UserStatus Status { get; set; } = UserStatus.Active;
    public DateTime CreatedAt { get; set; }

    public LibraryEntity Library { get; set; } = null!;
    public UserEntity User { get; set; } = null!;
}

public class PlanEntity
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public PlanType PlanType { get; set; } = PlanType.Individual;
    public BillingInterval BillingInterval { get; set; } = BillingInterval.Monthly;
    public decimal Price { get; set; }
    public bool IsActive { get; set; }
    public DateTime CreatedAt { get; set; }

    public List<SubscriptionEntity> Subscriptions { get; set; } = new();
}

public class SubscriptionEntity
{
    public Guid Id { get; set; }
    public Guid? UserId { get; set; }
    public Guid? LibraryId { get; set; }
    public Guid PlanId { get; set; }
    public SubscriptionStatus Status { get; set; } = SubscriptionStatus.Pending;
    public DateTime? StartsAt { get; set; }
    public DateTime? EndsAt { get; set; }
    public DateTime CreatedAt { get; set; }

    public UserEntity? User { get; set; }
    public LibraryEntity? Library { get; set; }
    public PlanEntity Plan { get; set; } = null!;
}

public class PaymentEntity
{
    public Guid Id { get; set; }
    public Guid? UserId { get; set; }
    public Guid? LibraryId { get; set; }
    public Guid? SubscriptionId { get; set; }
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "ZAR";
    public PaymentStatus Status { get; set; } = PaymentStatus.Pending;
    public string? ProviderPaymentId { get; set; }
    public DateTime CreatedAt { get; set; }

    public UserEntity? User { get; set; }
    public LibraryEntity? Library { get; set; }
    public SubscriptionEntity? Subscription { get; set; }
}

public class InvoiceEntity
{
    public Guid Id { get; set; }
    public Guid? UserId { get; set; }
    public Guid? LibraryId { get; set; }
    public Guid? SubscriptionId { get; set; }
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "ZAR";
    public InvoiceStatus Status { get; set; } = InvoiceStatus.Pending;
    public DateTime IssuedAt { get; set; }
    public DateTime? PaidAt { get; set; }

    public UserEntity? User { get; set; }
    public LibraryEntity? Library { get; set; }
    public SubscriptionEntity? Subscription { get; set; }
}

public class LanguageEntity
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Code { get; set; }
    public DateTime CreatedAt { get; set; }

    public List<BookEntity> Books { get; set; } = new();
}

public class GenreEntity
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }

    public List<BookEntity> Books { get; set; } = new();
}

public class BookEntity
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? AuthorName { get; set; }
    public string? Description { get; set; }
    public string? CoverUrl { get; set; }
    public string? BookFilePath { get; set; }
    public string? Isbn { get; set; }
    public string? Publisher { get; set; }
    public int? PublicationYear { get; set; }
    public Guid? LanguageId { get; set; }
    public Guid? GenreId { get; set; }
    public BookStatus Status { get; set; } = BookStatus.Draft;
    public bool IsFeatured { get; set; }
    public bool IsNew { get; set; }
    public bool IsPopular { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public DateTime? PublishedAt { get; set; }

    public LanguageEntity? Language { get; set; }
    public GenreEntity? Genre { get; set; }
    public List<CollectionBookEntity> CollectionBooks { get; set; } = new();
    public List<BookLicenceEntity> BookLicences { get; set; } = new();
    public List<ReadingProgressEntity> ReadingProgress { get; set; } = new();
    public List<BookmarkEntity> Bookmarks { get; set; } = new();
    public List<ReadingHistoryEntity> ReadingHistory { get; set; } = new();
}

public class CollectionEntity
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public bool IsActive { get; set; }
    public int SortOrder { get; set; }
    public DateTime CreatedAt { get; set; }

    public List<CollectionBookEntity> CollectionBooks { get; set; } = new();
}

public class CollectionBookEntity
{
    public Guid CollectionId { get; set; }
    public Guid BookId { get; set; }
    public int SortOrder { get; set; }
    public DateTime CreatedAt { get; set; }

    public CollectionEntity Collection { get; set; } = null!;
    public BookEntity Book { get; set; } = null!;
}

public class BookLicenceEntity
{
    public Guid Id { get; set; }
    public Guid BookId { get; set; }
    public Guid? LibraryId { get; set; }
    public DateTime StartsAt { get; set; }
    public DateTime EndsAt { get; set; }
    public LicenceStatus Status { get; set; } = LicenceStatus.Pending;
    public DateTime CreatedAt { get; set; }

    public BookEntity Book { get; set; } = null!;
    public LibraryEntity? Library { get; set; }
}

public class ReadingProgressEntity
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public Guid BookId { get; set; }
    public decimal ProgressPercentage { get; set; }
    public int? CurrentPage { get; set; }
    public int? TotalPages { get; set; }
    public DateTime UpdatedAt { get; set; }

    public UserEntity User { get; set; } = null!;
    public BookEntity Book { get; set; } = null!;
}

public class BookmarkEntity
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public Guid BookId { get; set; }
    public string? Label { get; set; }
    public int? PageNumber { get; set; }
    public string? Location { get; set; }
    public DateTime CreatedAt { get; set; }

    public UserEntity User { get; set; } = null!;
    public BookEntity Book { get; set; } = null!;
}

public class ReadingHistoryEntity
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public Guid BookId { get; set; }
    public DateTime StartedAt { get; set; }
    public DateTime? EndedAt { get; set; }
    public int DurationSeconds { get; set; }
    public bool Completed { get; set; }
    public DateTime CreatedAt { get; set; }

    public UserEntity User { get; set; } = null!;
    public BookEntity Book { get; set; } = null!;
}

public class SupportTicketEntity
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public Guid? LibraryId { get; set; }
    public string Subject { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public SupportPriority Priority { get; set; } = SupportPriority.Medium;
    public SupportStatus Status { get; set; } = SupportStatus.Open;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public UserEntity User { get; set; } = null!;
    public LibraryEntity? Library { get; set; }
}

public class AuditLogEntity
{
    public Guid Id { get; set; }
    public Guid? ActorUserId { get; set; }
    public string Action { get; set; } = string.Empty;
    public string? ResourceType { get; set; }
    public string? ResourceId { get; set; }
    public string? MetadataJson { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class BooksPublicViewEntity
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? AuthorName { get; set; }
    public string? Description { get; set; }
    public string? CoverUrl { get; set; }
    public string? Isbn { get; set; }
    public string? Publisher { get; set; }
    public int? PublicationYear { get; set; }
    public string? Language { get; set; }
    public string? Genre { get; set; }
    public string Status { get; set; } = string.Empty;
    public bool IsFeatured { get; set; }
    public bool IsNew { get; set; }
    public bool IsPopular { get; set; }
    public DateTime? PublishedAt { get; set; }
    public DateTime CreatedAt { get; set; }
}
