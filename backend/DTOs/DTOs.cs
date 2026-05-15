namespace AmagosoDL.Api.DTOs;

// Auth
public record LoginRequest(string Email, string Password);
public record RegisterRequest(string Name, string Email, string Password, string Role, string? Institution);
public record AuthResponse(string UserId, string Name, string Email, string Role, string Token);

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

// Authors
public record AuthorDto(string Id, string Name, string Bio, string Location, List<string> Languages, int BookCount);
public record ManuscriptSubmissionRequest(string AuthorName, string Email, string Title, string Language, string Genre, string Synopsis);

// Libraries
public record LibraryDto(string Id, string Name, string Location, string Province, string Type, int MemberCount, string PartnerSince);

// Pagination
public record PagedResult<T>(List<T> Items, int TotalCount, int Page, int PageSize, int TotalPages);

// Generic response
public record ApiResponse<T>(bool Success, string? Message, T? Data);
