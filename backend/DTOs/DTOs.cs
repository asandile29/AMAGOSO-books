using System.ComponentModel.DataAnnotations;

namespace AmagosoDL.Api.DTOs;

// ---------------------------------------------------------------- catalogue (public)
public record BookSummaryDto(
    Guid Id, string Title, string? AuthorName, string? CoverUrl,
    Guid? LanguageId, string? Language, Guid? GenreId, string? Genre,
    int? PublicationYear, decimal? Price, string Currency,
    bool IsFeatured, bool IsNew, bool IsPopular, DateTime? PublishedAt);

public record BookDetailDto(
    Guid Id, string Title, string? AuthorName, string? Description, string? CoverUrl,
    string? Isbn, string? Publisher, int? PublicationYear,
    Guid? LanguageId, string? Language, Guid? GenreId, string? Genre,
    decimal? Price, string Currency, bool IsFeatured, bool IsNew, bool IsPopular,
    DateTime? PublishedAt, IReadOnlyList<CollectionRefDto> Collections, BookAccessDto? Access);

public record BookAccessDto(bool CanRead, string? Via, bool Owned);
public record CollectionRefDto(Guid Id, string Name);
public record LookupDto(Guid Id, string Name, string? Code, string? Description, bool IsActive, int BookCount);
public record CollectionDto(Guid Id, string Name, string? Description, string? CoverUrl, bool IsFeatured, bool IsActive, int BookCount);
public record PublicLibraryDto(Guid Id, string Name, string? City, string? Province, int MemberCount);
public record PlanDto(Guid Id, string Name, string? Description, string Type, decimal Price, string Currency, string BillingInterval, int? MaxUsers, bool IsActive);

public record CatalogueQuery(int Page = 1, int PageSize = 24, string? Search = null, Guid? LanguageId = null, Guid? GenreId = null,
    Guid? CollectionId = null, bool? Featured = null, string? Sort = null);

// ---------------------------------------------------------------- me / reader
public record MeDto(Guid Id, string Email, string? FirstName, string? LastName, string Name, string? Phone, string? AvatarUrl,
    string Role, string Status, IReadOnlyList<string> Permissions, MyLibraryAccessDto? LibraryAccess, Guid? AdministeredLibraryId);
public record MyLibraryAccessDto(Guid LibraryId, string LibraryName, DateTime? SubscriptionEndsOn);

public record UpdateProfileRequest(
    [property: StringLength(80)] string? FirstName,
    [property: StringLength(80)] string? LastName,
    [property: StringLength(30), RegularExpression(@"^[0-9+()\-\s]*$", ErrorMessage = "Phone may contain digits, spaces, + ( ) and - only.")] string? Phone);

public record MyBookDto(BookSummaryDto Book, string Via, DateTime? AcquiredAt, decimal ProgressPercentage, int? CurrentPage, int? TotalPages, DateTime? LastReadAt);
public record PurchaseDto(Guid PaymentId, string Reference, Guid? BookId, string? BookTitle, decimal Amount, string Currency, string Status, DateTime CreatedAt, DateTime? PaidAt);
public record ProgressDto(Guid BookId, decimal ProgressPercentage, int? CurrentPage, int? TotalPages, DateTime? LastReadAt);
public record SaveProgressRequest([property: Range(1, 100000)] int CurrentPage, [property: Range(1, 100000)] int TotalPages, [property: Range(0, 86400)] int? SecondsRead);
public record BookmarkDto(Guid Id, Guid BookId, string BookTitle, int? PageNumber, string? Note, DateTime CreatedAt);
public record CreateBookmarkRequest([property: Range(1, 100000)] int PageNumber, [property: StringLength(500)] string? Note);
public record HistoryDto(Guid Id, Guid BookId, string BookTitle, string? CoverUrl, DateTime StartedAt, DateTime? EndedAt, int DurationSeconds, bool Completed);
public record ReadSessionDto(Guid BookId, string Title, string Url, DateTime ExpiresAt, string Via, ProgressDto? Progress);
public record NotificationDto(Guid Id, string Title, string? Body, string? Link, DateTime? ReadAt, DateTime CreatedAt);

// ---------------------------------------------------------------- payments
public record StartBookPurchaseRequest([property: Required] Guid BookId);
public record StartSubscriptionRequest([property: Required] Guid PlanId);
public record DevCompleteRequest([property: Required] string Reference, [property: Required, RegularExpression("^(successful|failed|cancelled)$")] string Outcome);

// ---------------------------------------------------------------- library admin
public record LibraryProfileDto(Guid Id, string Name, string? Email, string? Phone, string? Province, string? City, string? Address, string Status, DateTime CreatedAt);
public record UpdateLibraryRequest(
    [property: Required, StringLength(160, MinimumLength = 2)] string Name,
    [property: EmailAddress, StringLength(160)] string? Email,
    [property: StringLength(30)] string? Phone,
    [property: StringLength(60)] string? Province,
    [property: StringLength(80)] string? City,
    [property: StringLength(250)] string? Address);
public record MemberDto(Guid MembershipId, Guid UserId, string Name, string Email, string Role, string Status, DateTime JoinedAt, DateTime? LastReadAt);
public record InviteMemberRequest([property: Required, EmailAddress, StringLength(160)] string Email,
    [property: StringLength(80)] string? FirstName, [property: StringLength(80)] string? LastName);
public record InvitationDto(Guid Id, string Email, string Status, DateTime ExpiresAt, DateTime CreatedAt);
public record SetStatusRequest([property: Required, RegularExpression("^(active|suspended|inactive)$")] string Status);
public record SubscriptionDto(Guid Id, string PlanName, string Status, DateTime? StartDate, DateTime? EndDate, int? MaxUsers, decimal Price, string Currency, string BillingInterval);
public record LibrarySubscriptionOverviewDto(SubscriptionDto? Current, int MemberCount, int? MemberLimit, IReadOnlyList<PurchaseDto> Payments, IReadOnlyList<PlanDto> AvailablePlans);
public record ActivityDto(Guid UserId, string MemberName, Guid BookId, string BookTitle, DateTime StartedAt, int DurationSeconds, bool Completed);
public record LibraryReportDto(int ActiveMembers, int TotalMembers, int ReadingSessions30d, int MinutesRead30d, int DistinctReaders30d, IReadOnlyList<TopBookDto> TopBooks);
public record TopBookDto(Guid BookId, string Title, int Sessions);
public record LibraryOverviewDto(LibraryProfileDto Library, SubscriptionDto? Subscription, LibraryReportDto Report, int PendingInvitations);

// ---------------------------------------------------------------- admin
public record AdminBookDto(Guid Id, string Title, string? AuthorName, string? Description, string? CoverUrl, bool HasFile,
    string? Isbn, string? Publisher, int? PublicationYear, Guid? LanguageId, string? Language, Guid? GenreId, string? Genre,
    decimal? Price, string Currency, string Status, bool IsFeatured, bool IsNew, bool IsPopular,
    IReadOnlyList<Guid> CollectionIds, DateTime CreatedAt, DateTime UpdatedAt, DateTime? PublishedAt);

public record UpsertBookRequest(
    [property: Required, StringLength(250, MinimumLength = 1)] string Title,
    [property: StringLength(200)] string? AuthorName,
    [property: StringLength(5000)] string? Description,
    [property: StringLength(20), RegularExpression(@"^[0-9Xx\-]*$", ErrorMessage = "ISBN may contain digits, X and hyphens only.")] string? Isbn,
    [property: StringLength(200)] string? Publisher,
    [property: Range(1000, 2100)] int? PublicationYear,
    Guid? LanguageId,
    Guid? GenreId,
    [property: Range(typeof(decimal), "0", "100000")] decimal? Price,
    bool IsFeatured,
    bool IsNew,
    bool IsPopular,
    IReadOnlyList<Guid>? CollectionIds);

public record SetBookStatusRequest([property: Required, RegularExpression("^(draft|published|archived)$")] string Status);
public record UpsertLookupRequest([property: Required, StringLength(80, MinimumLength = 1)] string Name, [property: StringLength(10)] string? Code,
    [property: StringLength(500)] string? Description, bool IsActive = true);
public record UpsertCollectionRequest([property: Required, StringLength(120, MinimumLength = 1)] string Name, [property: StringLength(1000)] string? Description,
    bool IsFeatured, bool IsActive, IReadOnlyList<Guid>? BookIds);

public record AdminUserDto(Guid Id, string Email, string Name, string Role, string Status, string? Phone, DateTime CreatedAt,
    IReadOnlyList<UserMembershipDto> Memberships, IReadOnlyList<string> Permissions);
public record UserMembershipDto(Guid LibraryId, string LibraryName, string Role, string Status);

public record AdminLibraryDto(Guid Id, string Name, string? Email, string? Phone, string? Province, string? City, string? Address, string Status,
    int MemberCount, SubscriptionDto? Subscription, DateTime CreatedAt);
public record CreateLibraryRequest(
    [property: Required, StringLength(160, MinimumLength = 2)] string Name,
    [property: EmailAddress, StringLength(160)] string? Email,
    [property: StringLength(30)] string? Phone,
    [property: StringLength(60)] string? Province,
    [property: StringLength(80)] string? City,
    [property: StringLength(250)] string? Address,
    [property: EmailAddress, StringLength(160)] string? AdminEmail,
    [property: StringLength(80)] string? AdminFirstName,
    [property: StringLength(80)] string? AdminLastName);
public record SetLibraryStatusRequest([property: Required, RegularExpression("^(active|suspended|pending|inactive|rejected)$")] string Status);
public record GrantSubscriptionRequest([property: Required] Guid PlanId, [property: Required] DateTime StartDate, [property: Required] DateTime EndDate);

public record TransactionDto(Guid Id, string? Reference, string? Purpose, string Status, decimal Amount, string Currency, string? Provider,
    string? ProviderPaymentId, string? FailureReason, Guid? UserId, string? UserEmail, Guid? LibraryId, string? LibraryName,
    Guid? BookId, string? BookTitle, DateTime CreatedAt, DateTime? PaidAt);
public record TransactionQuery(int Page = 1, int PageSize = 50, string? Status = null, string? Purpose = null, string? Search = null, DateTime? From = null, DateTime? To = null);

public record AuditLogDto(Guid Id, Guid? UserId, string? UserEmail, Guid? LibraryId, string Action, string? ResourceType, string? ResourceId, string? Description, DateTime CreatedAt);

public record PlatformReportDto(int TotalBooks, int PublishedBooks, int DraftBooks, int TotalUsers, int IndividualUsers, int ActiveLibraries,
    int ActiveSubscriptions, int BooksSold30d, decimal Revenue30d, decimal RevenueAllTime, int ReadingSessions30d, IReadOnlyList<TopBookDto> TopBooks,
    IReadOnlyList<RevenuePointDto> RevenueByMonth);
public record RevenuePointDto(string Month, decimal BookSales, decimal Subscriptions);

// ---------------------------------------------------------------- super admin
public record CreateStaffRequest([property: Required, EmailAddress, StringLength(160)] string Email,
    [property: Required, StringLength(80)] string FirstName, [property: StringLength(80)] string? LastName,
    [property: Required, RegularExpression("^(AMAGOSO_STAFF|SUPER_ADMIN)$")] string Role, IReadOnlyList<string>? Permissions);
public record SetRoleRequest([property: Required, RegularExpression("^(SUPER_ADMIN|AMAGOSO_STAFF|LIBRARY_ADMIN|LIBRARY_USER|INDIVIDUAL_USER)$")] string Role);
public record SetPermissionsRequest([property: Required] IReadOnlyList<string> Permissions);
public record UpsertPlanRequest([property: Required, StringLength(80, MinimumLength = 2)] string Name, [property: StringLength(500)] string? Description,
    [property: Required, RegularExpression("^(individual|library)$")] string Type, [property: Range(typeof(decimal), "0", "1000000")] decimal Price,
    [property: Required, RegularExpression("^(monthly|yearly)$")] string BillingInterval, [property: Range(1, 1000000)] int? MaxUsers, bool IsActive);
public record SettingDto(string Key, string Value, DateTime UpdatedAt);
public record UpsertSettingRequest([property: Required, StringLength(4000)] string Value);
public record SystemHealthDto(string Status, bool Database, bool StorageConfigured, string PaymentProvider, bool PaymentsConfigured, string Environment, DateTime ServerTimeUtc);
