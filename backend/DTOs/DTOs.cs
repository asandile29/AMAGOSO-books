namespace AmagosoDL.Api.DTOs;

// Auth
public record LoginRequest(string Email, string Password);
public record RegisterRequest(string Name, string Email, string Password, string Role, string? Institution);
public record AuthResponse(
    string UserId,
    string Name,
    string Email,
    string Role,
    string Token,
    string? OrganisationId = null,
    string? OrganisationName = null
);

public record CurrentUserDto(
    string UserId,
    string Name,
    string Email,
    string Role,
    string? OrganisationId,
    string? OrganisationName
);

public record CreateLibraryUserRequest(
    string FirstName,
    string LastName,
    string Email,
    string Username,
    string? TemporaryPassword,
    bool GeneratePassword,
    string? ReferenceNumber,
    string? PhoneNumber,
    string Role
);

public record LibraryUserDto(
    string UserId,
    string FirstName,
    string LastName,
    string Email,
    string Username,
    string Role,
    string Status,
    string? ReferenceNumber,
    string? PhoneNumber,
    string CreatedAtUtc
);

public record CreatedLibraryUserResponse(
    LibraryUserDto User,
    string TemporaryPassword
);

// Books
public record BookDto(
    string Id, string Title, string Author, string Language, string Genre,
    string Description, string CoverColor, int PublicationYear, int Pages,
    double Rating, int RatingCount, bool Featured, string Isbn, string Publisher,
    List<string> Tags
);

public record BookSummaryDto(
    string Id, string Title, string Author, string Language,
    string Genre, double Rating, bool Featured, string CoverColor
);

public record BookPublicDto(
    Guid Id,
    string Title,
    string? AuthorName,
    string? Description,
    string? CoverUrl,
    string? Isbn,
    string? Publisher,
    int? PublicationYear,
    string? Language,
    string? Genre,
    string Status,
    bool IsFeatured,
    bool IsNew,
    bool IsPopular,
    DateTime? PublishedAt,
    DateTime CreatedAt
);

// Libraries
public record LibraryDto(string Id, string Name, string Location, string Province, string Type, int MemberCount, string PartnerSince);

// Pagination
public record PagedResult<T>(List<T> Items, int TotalCount, int Page, int PageSize, int TotalPages);

// Generic response
public record ApiResponse<T>(bool Success, string? Message, T? Data);
