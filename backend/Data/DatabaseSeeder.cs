using AmagosoDL.Api.Models;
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
    }
}
