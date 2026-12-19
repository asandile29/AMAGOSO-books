using AmagosoDL.Api.Models;
using AmagosoDL.Api.Models.Supabase;
using Microsoft.EntityFrameworkCore;

namespace AmagosoDL.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<Organisation> Organisations => Set<Organisation>();
    public DbSet<AccountUser> AccountUsers => Set<AccountUser>();

    public DbSet<UserEntity> Users => Set<UserEntity>();
    public DbSet<LibraryEntity> Libraries => Set<LibraryEntity>();
    public DbSet<LibraryMemberEntity> LibraryMembers => Set<LibraryMemberEntity>();
    public DbSet<PlanEntity> Plans => Set<PlanEntity>();
    public DbSet<SubscriptionEntity> Subscriptions => Set<SubscriptionEntity>();
    public DbSet<PaymentEntity> Payments => Set<PaymentEntity>();
    public DbSet<InvoiceEntity> Invoices => Set<InvoiceEntity>();
    public DbSet<LanguageEntity> Languages => Set<LanguageEntity>();
    public DbSet<GenreEntity> Genres => Set<GenreEntity>();
    public DbSet<BookEntity> Books => Set<BookEntity>();
    public DbSet<CollectionEntity> Collections => Set<CollectionEntity>();
    public DbSet<CollectionBookEntity> CollectionBooks => Set<CollectionBookEntity>();
    public DbSet<BookLicenceEntity> BookLicences => Set<BookLicenceEntity>();
    public DbSet<ReadingProgressEntity> ReadingProgress => Set<ReadingProgressEntity>();
    public DbSet<BookmarkEntity> Bookmarks => Set<BookmarkEntity>();
    public DbSet<ReadingHistoryEntity> ReadingHistory => Set<ReadingHistoryEntity>();
    public DbSet<SupportTicketEntity> SupportTickets => Set<SupportTicketEntity>();
    public DbSet<AuditLogEntity> AuditLogs => Set<AuditLogEntity>();
    public DbSet<BooksPublicViewEntity> BooksPublic => Set<BooksPublicViewEntity>();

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

        modelBuilder.Entity<UserEntity>(entity =>
        {
            entity.ToTable("users", "public");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasColumnName("id");
            entity.Property(x => x.Email).HasColumnName("email");
            entity.Property(x => x.FirstName).HasColumnName("first_name");
            entity.Property(x => x.LastName).HasColumnName("last_name");
            entity.Property(x => x.Role).HasColumnName("role").HasConversion(EnumConverters.SnakeCaseEnum<UserRole>());
            entity.Property(x => x.Status).HasColumnName("status").HasConversion(EnumConverters.SnakeCaseEnum<UserStatus>());
            entity.Property(x => x.LibraryId).HasColumnName("library_id");
            entity.Property(x => x.CreatedAt).HasColumnName("created_at");
            entity.Property(x => x.UpdatedAt).HasColumnName("updated_at");
        });

        modelBuilder.Entity<LibraryEntity>(entity =>
        {
            entity.ToTable("libraries", "public");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasColumnName("id");
            entity.Property(x => x.Name).HasColumnName("name");
            entity.Property(x => x.Location).HasColumnName("location");
            entity.Property(x => x.Province).HasColumnName("province");
            entity.Property(x => x.Status).HasColumnName("status").HasConversion(EnumConverters.SnakeCaseEnum<LibraryStatus>());
            entity.Property(x => x.CreatedAt).HasColumnName("created_at");
            entity.Property(x => x.UpdatedAt).HasColumnName("updated_at");
        });

        modelBuilder.Entity<LibraryMemberEntity>(entity =>
        {
            entity.ToTable("library_members", "public");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasColumnName("id");
            entity.Property(x => x.LibraryId).HasColumnName("library_id");
            entity.Property(x => x.UserId).HasColumnName("user_id");
            entity.Property(x => x.Role).HasColumnName("role").HasConversion(EnumConverters.SnakeCaseEnum<MemberRole>());
            entity.Property(x => x.Status).HasColumnName("status").HasConversion(EnumConverters.SnakeCaseEnum<UserStatus>());
            entity.Property(x => x.CreatedAt).HasColumnName("created_at");
            entity.HasOne(x => x.Library).WithMany(x => x.LibraryMembers).HasForeignKey(x => x.LibraryId);
            entity.HasOne(x => x.User).WithMany(x => x.LibraryMembers).HasForeignKey(x => x.UserId);
        });

        modelBuilder.Entity<PlanEntity>(entity =>
        {
            entity.ToTable("plans", "public");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasColumnName("id");
            entity.Property(x => x.Name).HasColumnName("name");
            entity.Property(x => x.PlanType).HasColumnName("plan_type").HasConversion(EnumConverters.SnakeCaseEnum<PlanType>());
            entity.Property(x => x.BillingInterval).HasColumnName("billing_interval").HasConversion(EnumConverters.SnakeCaseEnum<BillingInterval>());
            entity.Property(x => x.Price).HasColumnName("price");
            entity.Property(x => x.IsActive).HasColumnName("is_active");
            entity.Property(x => x.CreatedAt).HasColumnName("created_at");
        });

        modelBuilder.Entity<SubscriptionEntity>(entity =>
        {
            entity.ToTable("subscriptions", "public");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasColumnName("id");
            entity.Property(x => x.UserId).HasColumnName("user_id");
            entity.Property(x => x.LibraryId).HasColumnName("library_id");
            entity.Property(x => x.PlanId).HasColumnName("plan_id");
            entity.Property(x => x.Status).HasColumnName("status").HasConversion(EnumConverters.SnakeCaseEnum<SubscriptionStatus>());
            entity.Property(x => x.StartsAt).HasColumnName("starts_at");
            entity.Property(x => x.EndsAt).HasColumnName("ends_at");
            entity.Property(x => x.CreatedAt).HasColumnName("created_at");
            entity.HasOne(x => x.User).WithMany(x => x.Subscriptions).HasForeignKey(x => x.UserId);
            entity.HasOne(x => x.Library).WithMany(x => x.Subscriptions).HasForeignKey(x => x.LibraryId);
            entity.HasOne(x => x.Plan).WithMany(x => x.Subscriptions).HasForeignKey(x => x.PlanId);
        });

        modelBuilder.Entity<PaymentEntity>(entity =>
        {
            entity.ToTable("payments", "public");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasColumnName("id");
            entity.Property(x => x.UserId).HasColumnName("user_id");
            entity.Property(x => x.LibraryId).HasColumnName("library_id");
            entity.Property(x => x.SubscriptionId).HasColumnName("subscription_id");
            entity.Property(x => x.Amount).HasColumnName("amount");
            entity.Property(x => x.Currency).HasColumnName("currency");
            entity.Property(x => x.Status).HasColumnName("status").HasConversion(EnumConverters.SnakeCaseEnum<PaymentStatus>());
            entity.Property(x => x.ProviderPaymentId).HasColumnName("provider_payment_id");
            entity.Property(x => x.CreatedAt).HasColumnName("created_at");
            entity.HasOne(x => x.User).WithMany(x => x.Payments).HasForeignKey(x => x.UserId);
            entity.HasOne(x => x.Library).WithMany(x => x.Payments).HasForeignKey(x => x.LibraryId);
            entity.HasOne(x => x.Subscription).WithMany().HasForeignKey(x => x.SubscriptionId);
        });

        modelBuilder.Entity<InvoiceEntity>(entity =>
        {
            entity.ToTable("invoices", "public");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasColumnName("id");
            entity.Property(x => x.UserId).HasColumnName("user_id");
            entity.Property(x => x.LibraryId).HasColumnName("library_id");
            entity.Property(x => x.SubscriptionId).HasColumnName("subscription_id");
            entity.Property(x => x.Amount).HasColumnName("amount");
            entity.Property(x => x.Currency).HasColumnName("currency");
            entity.Property(x => x.Status).HasColumnName("status").HasConversion(EnumConverters.SnakeCaseEnum<InvoiceStatus>());
            entity.Property(x => x.IssuedAt).HasColumnName("issued_at");
            entity.Property(x => x.PaidAt).HasColumnName("paid_at");
            entity.HasOne(x => x.User).WithMany(x => x.Invoices).HasForeignKey(x => x.UserId);
            entity.HasOne(x => x.Library).WithMany(x => x.Invoices).HasForeignKey(x => x.LibraryId);
            entity.HasOne(x => x.Subscription).WithMany().HasForeignKey(x => x.SubscriptionId);
        });

        modelBuilder.Entity<LanguageEntity>(entity =>
        {
            entity.ToTable("languages", "public");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasColumnName("id");
            entity.Property(x => x.Name).HasColumnName("name");
            entity.Property(x => x.Code).HasColumnName("code");
            entity.Property(x => x.CreatedAt).HasColumnName("created_at");
        });

        modelBuilder.Entity<GenreEntity>(entity =>
        {
            entity.ToTable("genres", "public");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasColumnName("id");
            entity.Property(x => x.Name).HasColumnName("name");
            entity.Property(x => x.CreatedAt).HasColumnName("created_at");
        });

        modelBuilder.Entity<BookEntity>(entity =>
        {
            entity.ToTable("books", "public");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasColumnName("id");
            entity.Property(x => x.Title).HasColumnName("title");
            entity.Property(x => x.AuthorName).HasColumnName("author_name");
            entity.Property(x => x.Description).HasColumnName("description");
            entity.Property(x => x.CoverUrl).HasColumnName("cover_url");
            entity.Property(x => x.BookFilePath).HasColumnName("book_file_path");
            entity.Property(x => x.Isbn).HasColumnName("isbn");
            entity.Property(x => x.Publisher).HasColumnName("publisher");
            entity.Property(x => x.PublicationYear).HasColumnName("publication_year");
            entity.Property(x => x.LanguageId).HasColumnName("language_id");
            entity.Property(x => x.GenreId).HasColumnName("genre_id");
            entity.Property(x => x.Status).HasColumnName("status").HasConversion(EnumConverters.SnakeCaseEnum<BookStatus>());
            entity.Property(x => x.IsFeatured).HasColumnName("is_featured");
            entity.Property(x => x.IsNew).HasColumnName("is_new");
            entity.Property(x => x.IsPopular).HasColumnName("is_popular");
            entity.Property(x => x.CreatedAt).HasColumnName("created_at");
            entity.Property(x => x.UpdatedAt).HasColumnName("updated_at");
            entity.Property(x => x.PublishedAt).HasColumnName("published_at");
            entity.HasOne(x => x.Language).WithMany(x => x.Books).HasForeignKey(x => x.LanguageId);
            entity.HasOne(x => x.Genre).WithMany(x => x.Books).HasForeignKey(x => x.GenreId);
        });

        modelBuilder.Entity<CollectionEntity>(entity =>
        {
            entity.ToTable("collections", "public");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasColumnName("id");
            entity.Property(x => x.Name).HasColumnName("name");
            entity.Property(x => x.Description).HasColumnName("description");
            entity.Property(x => x.IsActive).HasColumnName("is_active");
            entity.Property(x => x.SortOrder).HasColumnName("sort_order");
            entity.Property(x => x.CreatedAt).HasColumnName("created_at");
        });

        modelBuilder.Entity<CollectionBookEntity>(entity =>
        {
            entity.ToTable("collection_books", "public");
            entity.HasKey(x => new { x.CollectionId, x.BookId });
            entity.Property(x => x.CollectionId).HasColumnName("collection_id");
            entity.Property(x => x.BookId).HasColumnName("book_id");
            entity.Property(x => x.SortOrder).HasColumnName("sort_order");
            entity.Property(x => x.CreatedAt).HasColumnName("created_at");
            entity.HasOne(x => x.Collection).WithMany(x => x.CollectionBooks).HasForeignKey(x => x.CollectionId);
            entity.HasOne(x => x.Book).WithMany(x => x.CollectionBooks).HasForeignKey(x => x.BookId);
        });

        modelBuilder.Entity<BookLicenceEntity>(entity =>
        {
            entity.ToTable("book_licences", "public");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasColumnName("id");
            entity.Property(x => x.BookId).HasColumnName("book_id");
            entity.Property(x => x.LibraryId).HasColumnName("library_id");
            entity.Property(x => x.StartsAt).HasColumnName("starts_at");
            entity.Property(x => x.EndsAt).HasColumnName("ends_at");
            entity.Property(x => x.Status).HasColumnName("status").HasConversion(EnumConverters.SnakeCaseEnum<LicenceStatus>());
            entity.Property(x => x.CreatedAt).HasColumnName("created_at");
            entity.HasOne(x => x.Book).WithMany(x => x.BookLicences).HasForeignKey(x => x.BookId);
            entity.HasOne(x => x.Library).WithMany().HasForeignKey(x => x.LibraryId);
        });

        modelBuilder.Entity<ReadingProgressEntity>(entity =>
        {
            entity.ToTable("reading_progress", "public");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasColumnName("id");
            entity.Property(x => x.UserId).HasColumnName("user_id");
            entity.Property(x => x.BookId).HasColumnName("book_id");
            entity.Property(x => x.ProgressPercentage).HasColumnName("progress_percentage");
            entity.Property(x => x.CurrentPage).HasColumnName("current_page");
            entity.Property(x => x.TotalPages).HasColumnName("total_pages");
            entity.Property(x => x.UpdatedAt).HasColumnName("updated_at");
            entity.HasOne(x => x.User).WithMany(x => x.ReadingProgress).HasForeignKey(x => x.UserId);
            entity.HasOne(x => x.Book).WithMany(x => x.ReadingProgress).HasForeignKey(x => x.BookId);
        });

        modelBuilder.Entity<BookmarkEntity>(entity =>
        {
            entity.ToTable("bookmarks", "public");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasColumnName("id");
            entity.Property(x => x.UserId).HasColumnName("user_id");
            entity.Property(x => x.BookId).HasColumnName("book_id");
            entity.Property(x => x.Label).HasColumnName("label");
            entity.Property(x => x.PageNumber).HasColumnName("page_number");
            entity.Property(x => x.Location).HasColumnName("location");
            entity.Property(x => x.CreatedAt).HasColumnName("created_at");
            entity.HasOne(x => x.User).WithMany(x => x.Bookmarks).HasForeignKey(x => x.UserId);
            entity.HasOne(x => x.Book).WithMany(x => x.Bookmarks).HasForeignKey(x => x.BookId);
        });

        modelBuilder.Entity<ReadingHistoryEntity>(entity =>
        {
            entity.ToTable("reading_history", "public");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasColumnName("id");
            entity.Property(x => x.UserId).HasColumnName("user_id");
            entity.Property(x => x.BookId).HasColumnName("book_id");
            entity.Property(x => x.StartedAt).HasColumnName("started_at");
            entity.Property(x => x.EndedAt).HasColumnName("ended_at");
            entity.Property(x => x.DurationSeconds).HasColumnName("duration_seconds");
            entity.Property(x => x.Completed).HasColumnName("completed");
            entity.Property(x => x.CreatedAt).HasColumnName("created_at");
            entity.HasOne(x => x.User).WithMany(x => x.ReadingHistory).HasForeignKey(x => x.UserId);
            entity.HasOne(x => x.Book).WithMany(x => x.ReadingHistory).HasForeignKey(x => x.BookId);
        });

        modelBuilder.Entity<SupportTicketEntity>(entity =>
        {
            entity.ToTable("support_tickets", "public");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasColumnName("id");
            entity.Property(x => x.UserId).HasColumnName("user_id");
            entity.Property(x => x.LibraryId).HasColumnName("library_id");
            entity.Property(x => x.Subject).HasColumnName("subject");
            entity.Property(x => x.Description).HasColumnName("description");
            entity.Property(x => x.Priority).HasColumnName("priority").HasConversion(EnumConverters.SnakeCaseEnum<SupportPriority>());
            entity.Property(x => x.Status).HasColumnName("status").HasConversion(EnumConverters.SnakeCaseEnum<SupportStatus>());
            entity.Property(x => x.CreatedAt).HasColumnName("created_at");
            entity.Property(x => x.UpdatedAt).HasColumnName("updated_at");
            entity.HasOne(x => x.User).WithMany(x => x.SupportTickets).HasForeignKey(x => x.UserId);
            entity.HasOne(x => x.Library).WithMany(x => x.SupportTickets).HasForeignKey(x => x.LibraryId);
        });

        modelBuilder.Entity<AuditLogEntity>(entity =>
        {
            entity.ToTable("audit_logs", "public");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasColumnName("id");
            entity.Property(x => x.ActorUserId).HasColumnName("actor_user_id");
            entity.Property(x => x.Action).HasColumnName("action");
            entity.Property(x => x.ResourceType).HasColumnName("resource_type");
            entity.Property(x => x.ResourceId).HasColumnName("resource_id");
            entity.Property(x => x.MetadataJson).HasColumnName("metadata_json");
            entity.Property(x => x.CreatedAt).HasColumnName("created_at");
        });

        modelBuilder.Entity<BooksPublicViewEntity>(entity =>
        {
            // Real Postgres reads this from a DB view; the InMemory demo fallback needs a normal keyed/seedable table.
            if (Database.IsNpgsql())
            {
                entity.HasNoKey();
                entity.ToView("books_public", "public");
            }
            else
            {
                entity.HasKey(x => x.Id);
            }
            entity.Property(x => x.Id).HasColumnName("id");
            entity.Property(x => x.Title).HasColumnName("title");
            entity.Property(x => x.AuthorName).HasColumnName("author_name");
            entity.Property(x => x.Description).HasColumnName("description");
            entity.Property(x => x.CoverUrl).HasColumnName("cover_url");
            entity.Property(x => x.Isbn).HasColumnName("isbn");
            entity.Property(x => x.Publisher).HasColumnName("publisher");
            entity.Property(x => x.PublicationYear).HasColumnName("publication_year");
            entity.Property(x => x.Language).HasColumnName("language");
            entity.Property(x => x.Genre).HasColumnName("genre");
            entity.Property(x => x.Status).HasColumnName("status");
            entity.Property(x => x.IsFeatured).HasColumnName("is_featured");
            entity.Property(x => x.IsNew).HasColumnName("is_new");
            entity.Property(x => x.IsPopular).HasColumnName("is_popular");
            entity.Property(x => x.PublishedAt).HasColumnName("published_at");
            entity.Property(x => x.CreatedAt).HasColumnName("created_at");
        });

    }
}
