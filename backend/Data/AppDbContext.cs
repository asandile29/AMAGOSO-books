using System.Reflection;
using System.Text.RegularExpressions;
using AmagosoDL.Api.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;

namespace AmagosoDL.Api.Data;

/// <summary>
/// Maps the live Supabase schema. Never call EnsureCreated/Migrate against it:
/// schema changes are SQL migrations in /supabase/migrations.
/// </summary>
public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<AppUser> Users => Set<AppUser>();
    public DbSet<Library> Libraries => Set<Library>();
    public DbSet<LibraryMember> LibraryMembers => Set<LibraryMember>();
    public DbSet<Language> Languages => Set<Language>();
    public DbSet<Genre> Genres => Set<Genre>();
    public DbSet<Book> Books => Set<Book>();
    public DbSet<Collection> Collections => Set<Collection>();
    public DbSet<CollectionBook> CollectionBooks => Set<CollectionBook>();
    public DbSet<Plan> Plans => Set<Plan>();
    public DbSet<Subscription> Subscriptions => Set<Subscription>();
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<BookEntitlement> BookEntitlements => Set<BookEntitlement>();
    public DbSet<ReadingProgress> ReadingProgress => Set<ReadingProgress>();
    public DbSet<Bookmark> Bookmarks => Set<Bookmark>();
    public DbSet<ReadingHistory> ReadingHistory => Set<ReadingHistory>();
    public DbSet<LibraryInvitation> LibraryInvitations => Set<LibraryInvitation>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<StaffPermission> StaffPermissions => Set<StaffPermission>();
    public DbSet<PlatformSetting> PlatformSettings => Set<PlatformSetting>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<Invoice> Invoices => Set<Invoice>();
    public DbSet<Refund> Refunds => Set<Refund>();
    public DbSet<LibraryApplication> LibraryApplications => Set<LibraryApplication>();
    public DbSet<SupportTicket> SupportTickets => Set<SupportTicket>();
    public DbSet<SupportMessage> SupportMessages => Set<SupportMessage>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        var npgsql = Database.IsNpgsql();
        if (npgsql)
        {
            b.HasPostgresEnum<UserRole>("public", "user_role");
            b.HasPostgresEnum<UserStatus>("public", "user_status");
            b.HasPostgresEnum<BookStatus>("public", "book_status");
            b.HasPostgresEnum<LibraryStatus>("public", "library_status");
            b.HasPostgresEnum<MemberRole>("public", "member_role");
            b.HasPostgresEnum<SubscriptionStatus>("public", "subscription_status");
            b.HasPostgresEnum<PaymentStatus>("public", "payment_status");
            b.HasPostgresEnum<PlanType>("public", "plan_type");
            b.HasPostgresEnum<BillingInterval>("public", "billing_interval");
            b.HasPostgresEnum<InvoiceStatus>("public", "invoice_status");
            b.HasPostgresEnum<SupportStatus>("public", "support_status");
            b.HasPostgresEnum<SupportPriority>("public", "support_priority");
        }

        b.Entity<AppUser>(e =>
        {
            e.ToTable("users", "public");
            e.Ignore(x => x.FullName);
            e.HasMany(x => x.Memberships).WithOne(x => x.User).HasForeignKey(x => x.UserId);
        });
        b.Entity<Library>(e =>
        {
            e.ToTable("libraries", "public");
            e.HasMany(x => x.Members).WithOne(x => x.Library).HasForeignKey(x => x.LibraryId);
            e.HasMany(x => x.Subscriptions).WithOne(x => x.Library).HasForeignKey(x => x.LibraryId);
        });
        b.Entity<LibraryMember>().ToTable("library_members", "public");
        b.Entity<Language>().ToTable("languages", "public");
        b.Entity<Genre>().ToTable("genres", "public");
        b.Entity<Book>(e =>
        {
            e.ToTable("books", "public");
            e.Property(x => x.Price).HasPrecision(10, 2);
            e.Ignore(x => x.HasFile);
            e.HasOne(x => x.Language).WithMany().HasForeignKey(x => x.LanguageId);
            e.HasOne(x => x.Genre).WithMany().HasForeignKey(x => x.GenreId);
        });
        b.Entity<Collection>(e =>
        {
            e.ToTable("collections", "public");
            e.HasMany(x => x.Books).WithOne(x => x.Collection).HasForeignKey(x => x.CollectionId);
        });
        b.Entity<CollectionBook>(e =>
        {
            e.ToTable("collection_books", "public");
            e.HasOne(x => x.Book).WithMany(x => x.CollectionBooks).HasForeignKey(x => x.BookId);
        });
        b.Entity<Plan>(e =>
        {
            e.ToTable("plans", "public");
            e.Property(x => x.Price).HasPrecision(10, 2);
        });
        b.Entity<Subscription>(e =>
        {
            e.ToTable("subscriptions", "public");
            e.HasOne(x => x.Plan).WithMany().HasForeignKey(x => x.PlanId);
        });
        b.Entity<Payment>(e =>
        {
            e.ToTable("payments", "public");
            e.Property(x => x.Amount).HasPrecision(10, 2);
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId);
            e.HasOne(x => x.Library).WithMany().HasForeignKey(x => x.LibraryId);
            e.HasOne(x => x.Book).WithMany().HasForeignKey(x => x.BookId);
            e.HasOne<Invoice>().WithMany().HasForeignKey(x => x.InvoiceId);
            e.HasOne<Subscription>().WithMany().HasForeignKey(x => x.SubscriptionId);
        });
        b.Entity<BookEntitlement>(e =>
        {
            e.ToTable("book_entitlements", "public");
            e.HasIndex(x => new { x.UserId, x.BookId }).IsUnique();
            e.HasOne(x => x.Book).WithMany().HasForeignKey(x => x.BookId);
        });
        b.Entity<ReadingProgress>(e =>
        {
            e.ToTable("reading_progress", "public");
            e.HasOne(x => x.Book).WithMany().HasForeignKey(x => x.BookId);
        });
        b.Entity<Bookmark>(e =>
        {
            e.ToTable("bookmarks", "public");
            e.HasOne(x => x.Book).WithMany().HasForeignKey(x => x.BookId);
        });
        b.Entity<ReadingHistory>(e =>
        {
            e.ToTable("reading_history", "public");
            e.HasOne(x => x.Book).WithMany().HasForeignKey(x => x.BookId);
        });
        b.Entity<LibraryInvitation>().ToTable("library_invitations", "public");
        b.Entity<Notification>().ToTable("notifications", "public");
        b.Entity<StaffPermission>(e =>
        {
            e.ToTable("staff_permissions", "public");
            e.HasKey(x => new { x.UserId, x.Permission });
        });
        b.Entity<PlatformSetting>(e =>
        {
            e.ToTable("platform_settings", "public");
            e.HasKey(x => x.Key);
            if (npgsql) e.Property(x => x.Value).HasColumnType("jsonb");
        });
        b.Entity<AuditLog>(e =>
        {
            e.ToTable("audit_logs", "public");
            // ip_address is inet; the API does not write it (proxied client IPs are not trustworthy here).
            e.Ignore(x => x.IpAddress);
        });
        b.Entity<Invoice>(e =>
        {
            e.ToTable("invoices", "public");
            e.Property(x => x.Amount).HasPrecision(10, 2);
            e.HasIndex(x => x.InvoiceNumber).IsUnique();
            e.HasOne(x => x.Library).WithMany().HasForeignKey(x => x.LibraryId);
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId);
            e.HasOne<Payment>().WithMany().HasForeignKey(x => x.PaymentId);
            e.HasOne<Subscription>().WithMany().HasForeignKey(x => x.SubscriptionId);
        });
        b.Entity<Refund>(e =>
        {
            e.ToTable("refunds", "public");
            e.Property(x => x.Amount).HasPrecision(10, 2);
            e.HasOne(x => x.Payment).WithMany().HasForeignKey(x => x.PaymentId);
        });
        b.Entity<LibraryApplication>().ToTable("library_applications", "public");
        b.Entity<SupportTicket>(e =>
        {
            e.ToTable("support_tickets", "public");
            e.HasIndex(x => x.TicketNumber).IsUnique();
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId);
            e.HasOne(x => x.Library).WithMany().HasForeignKey(x => x.LibraryId);
            e.HasMany(x => x.Messages).WithOne(x => x.Ticket).HasForeignKey(x => x.TicketId);
        });
        b.Entity<SupportMessage>().ToTable("support_messages", "public");

        ApplySnakeCaseColumnNames(b);
    }

    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        StampTimestamps();
        return base.SaveChangesAsync(cancellationToken);
    }

    public override int SaveChanges()
    {
        StampTimestamps();
        return base.SaveChanges();
    }

    /// <summary>DB defaults exist, but EF sends explicit values, so stamp them in UTC here.</summary>
    private void StampTimestamps()
    {
        var now = DateTime.UtcNow;
        foreach (var entry in ChangeTracker.Entries())
        {
            if (entry.State == EntityState.Added)
            {
                SetIfDefault(entry, "CreatedAt", now);
                SetIfDefault(entry, "UpdatedAt", now);
                SetIfDefault(entry, "GrantedAt", now);
                SetIfDefault(entry, "StartedAt", now);
                SetIfDefault(entry, "JoinedAt", now);
                SetIfDefault(entry, "LastSentAt", now);
            }
            else if (entry.State == EntityState.Modified && entry.Metadata.FindProperty("UpdatedAt") is not null)
            {
                entry.Property("UpdatedAt").CurrentValue = now;
            }
        }
    }

    private static void SetIfDefault(Microsoft.EntityFrameworkCore.ChangeTracking.EntityEntry entry, string name, DateTime value)
    {
        if (entry.Metadata.FindProperty(name) is null) return;
        var prop = entry.Property(name);
        if (prop.CurrentValue is DateTime dt && dt == default) prop.CurrentValue = value;
    }

    private static void ApplySnakeCaseColumnNames(ModelBuilder b)
    {
        foreach (var entity in b.Model.GetEntityTypes())
        {
            foreach (var property in entity.GetProperties())
            {
                property.SetColumnName(ToSnake(property.Name));
            }
        }
    }

    private static string ToSnake(string name) => Regex.Replace(name, "([a-z0-9])([A-Z])", "$1_$2").ToLowerInvariant();
}
