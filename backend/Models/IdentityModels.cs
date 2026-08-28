using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace AmagosoDL.Api.Models;

public static class UserRoles
{
    public const string SuperAdmin = "SUPER_ADMIN";
    public const string AmagosoStaff = "AMAGOSO_STAFF";
    public const string LibraryAdmin = "LIBRARY_ADMIN";
    public const string LibraryUser = "LIBRARY_USER";
    public const string IndividualUser = "INDIVIDUAL_USER";

    public static readonly string[] All =
    {
        SuperAdmin,
        AmagosoStaff,
        LibraryAdmin,
        LibraryUser,
        IndividualUser,
    };
}

public static class UserStatuses
{
    public const string Active = "ACTIVE";
    public const string Disabled = "DISABLED";
}

public class Organisation
{
    [Key]
    public Guid Id { get; set; } = Guid.NewGuid();

    [MaxLength(200)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(80)]
    public string Type { get; set; } = "LIBRARY";

    [MaxLength(30)]
    public string Status { get; set; } = "ACTIVE";

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;

    public List<AccountUser> Users { get; set; } = new();
}

public class AccountUser
{
    [Key]
    public Guid Id { get; set; } = Guid.NewGuid();

    [MaxLength(120)]
    public string FirstName { get; set; } = string.Empty;

    [MaxLength(120)]
    public string LastName { get; set; } = string.Empty;

    [NotMapped]
    public string FullName => $"{FirstName} {LastName}".Trim();

    [MaxLength(200)]
    public string Email { get; set; } = string.Empty;

    [MaxLength(120)]
    public string Username { get; set; } = string.Empty;

    [MaxLength(200)]
    public string PasswordHash { get; set; } = string.Empty;

    [MaxLength(40)]
    public string Role { get; set; } = UserRoles.IndividualUser;

    [MaxLength(30)]
    public string Status { get; set; } = UserStatuses.Active;

    [MaxLength(120)]
    public string? ReferenceNumber { get; set; }

    [MaxLength(40)]
    public string? PhoneNumber { get; set; }

    public Guid? OrganisationId { get; set; }
    public Organisation? Organisation { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}
