namespace AmagosoDL.Api.Models;

public class Book
{
    public string Id { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Author { get; set; } = string.Empty;
    public string AuthorId { get; set; } = string.Empty;
    public string Language { get; set; } = string.Empty;
    public string Genre { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string CoverColor { get; set; } = "#1a1a1a";
    public int PublicationYear { get; set; }
    public int Pages { get; set; }
    public double Rating { get; set; }
    public int RatingCount { get; set; }
    public bool Featured { get; set; }
    public string Isbn { get; set; } = string.Empty;
    public string Publisher { get; set; } = string.Empty;
    public List<string> Tags { get; set; } = new();
    // Future: ObjectId for MongoDB
}

public class Author
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Bio { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public List<string> Languages { get; set; } = new();
    public int BookCount { get; set; }
}

public class Library
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public string Province { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public int MemberCount { get; set; }
    public string PartnerSince { get; set; } = string.Empty;
    public string Contact { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
}

public class User
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Role { get; set; } = "reader"; // reader | librarian | admin | author
    public string? Institution { get; set; }
    public DateTime JoinedAt { get; set; }
    public List<string> SavedBooks { get; set; } = new();
    public List<string> ReadingHistory { get; set; } = new();
    // Future: PasswordHash, Salt for real auth
}

public class ManuscriptSubmission
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string AuthorName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Language { get; set; } = string.Empty;
    public string Genre { get; set; } = string.Empty;
    public string Synopsis { get; set; } = string.Empty;
    public string Status { get; set; } = "pending"; // pending | review | approved | rejected
    public DateTime SubmittedAt { get; set; } = DateTime.UtcNow;
}
