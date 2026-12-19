using AmagosoDL.Api.Models;
using AmagosoDL.Api.Models.Supabase;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace AmagosoDL.Api.Data;

public static class DatabaseSeeder
{
    public static async Task SeedAsync(AppDbContext db, IPasswordHasher<AccountUser> hasher)
    {
        await db.Database.EnsureCreatedAsync();

        if (await db.AccountUsers.AnyAsync())
        {
            return;
        }

        var amagosoOrg = new Organisation
        {
            Name = "Amagoso Books",
            Type = "INTERNAL",
            Status = "ACTIVE",
        };

        var umlaziOrg = new Organisation
        {
            Name = "Umlazi Community Library",
            Type = "PUBLIC_LIBRARY",
            Status = "ACTIVE",
        };

        var capeTownOrg = new Organisation
        {
            Name = "Cape Town Public Library",
            Type = "PUBLIC_LIBRARY",
            Status = "ACTIVE",
        };

        db.Organisations.AddRange(amagosoOrg, umlaziOrg, capeTownOrg);
        await db.SaveChangesAsync();

        var users = new List<AccountUser>
        {
            new()
            {
                FirstName = "Andiso",
                LastName = "Magoso",
                Email = "andisomagoso@gmail.com",
                Username = "andiso.magoso",
                Role = UserRoles.SuperAdmin,
                OrganisationId = amagosoOrg.Id,
                Status = UserStatuses.Active,
            },
            new()
            {
                FirstName = "Nomsa",
                LastName = "Khoza",
                Email = "nomsa.khoza@durban.gov.za",
                Username = "nomsa.khoza",
                Role = UserRoles.LibraryAdmin,
                OrganisationId = umlaziOrg.Id,
                Status = UserStatuses.Active,
            },
            new()
            {
                FirstName = "Siphamandla",
                LastName = "Ndlovu",
                Email = "sipho.ndlovu@student.ukzn.ac.za",
                Username = "sipho.ndlovu",
                Role = UserRoles.LibraryUser,
                OrganisationId = umlaziOrg.Id,
                Status = UserStatuses.Active,
                ReferenceNumber = "UKZN-2026-001",
            },
            new()
            {
                FirstName = "Lerato",
                LastName = "Molefe",
                Email = "lerato.reader@gmail.com",
                Username = "lerato.reader",
                Role = UserRoles.IndividualUser,
                Status = UserStatuses.Active,
            },
        };

        foreach (var user in users)
        {
            user.PasswordHash = hasher.HashPassword(user, "demo1234");
        }

        db.AccountUsers.AddRange(users);
        await db.SaveChangesAsync();

        // Real Postgres populates books_public from the Books table via a DB view; the InMemory
        // demo fallback has no view support, so seed the same rows directly for local/offline use.
        if (!db.Database.IsNpgsql() && !await db.BooksPublic.AnyAsync())
        {
            var demoBooks = SeedData.Books.Select(book => new BooksPublicViewEntity
            {
                Id = Guid.NewGuid(),
                Title = book.Title,
                AuthorName = book.Author,
                Description = book.Description,
                CoverUrl = $"/book-covers/{book.Id}.svg",
                Isbn = book.Isbn,
                Publisher = book.Publisher,
                PublicationYear = book.PublicationYear,
                Language = book.Language,
                Genre = book.Genre,
                Status = "published",
                IsFeatured = book.Featured,
                IsNew = book.PublicationYear >= 2022,
                IsPopular = book.RatingCount >= 200,
                PublishedAt = new DateTime(book.PublicationYear, 1, 1, 0, 0, 0, DateTimeKind.Utc),
                CreatedAt = new DateTime(book.PublicationYear, 1, 1, 0, 0, 0, DateTimeKind.Utc),
            });

            db.BooksPublic.AddRange(demoBooks);
            await db.SaveChangesAsync();
        }
    }
}
