using AmagosoDL.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace AmagosoDL.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<Organisation> Organisations => Set<Organisation>();
    public DbSet<AccountUser> AccountUsers => Set<AccountUser>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Organisation>()
            .HasIndex(x => x.Name)
            .IsUnique();

        modelBuilder.Entity<AccountUser>()
            .HasIndex(x => x.Email)
            .IsUnique();

        modelBuilder.Entity<AccountUser>()
            .HasIndex(x => x.Username)
            .IsUnique();

        modelBuilder.Entity<AccountUser>()
            .HasIndex(x => new { x.OrganisationId, x.Role });

        modelBuilder.Entity<AccountUser>()
            .Property(x => x.Email)
            .UseCollation("NOCASE");

        modelBuilder.Entity<AccountUser>()
            .Property(x => x.Username)
            .UseCollation("NOCASE");
    }
}
