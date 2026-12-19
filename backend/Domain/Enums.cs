namespace AmagosoDL.Api.Domain;

// CLR enums mapped to the live Postgres enum types (names confirmed against Supabase, see docs/AUDIT.md).
// Npgsql translates member names to snake_case: SuperAdmin -> super_admin.

public enum UserRole { SuperAdmin, AmagosoStaff, LibraryAdmin, LibraryUser, IndividualUser }       // user_role
public enum UserStatus { Active, Suspended, Inactive, Pending }                                     // user_status
public enum BookStatus { Draft, Published, Archived }                                               // book_status
public enum LibraryStatus { Active, Suspended, Pending, Inactive, Rejected }                        // library_status
public enum MemberRole { LibraryAdmin, LibraryUser }                                                // member_role
public enum SubscriptionStatus { Active, Cancelled, Expired, PastDue }                              // subscription_status
public enum PaymentStatus { Pending, Successful, Failed, Refunded, Cancelled }                      // payment_status
public enum InvoiceStatus { Pending, Paid, Overdue, Cancelled }                                     // invoice_status
public enum PlanType { Individual, Library }                                                        // plan_type
public enum BillingInterval { Monthly, Yearly }                                                     // billing_interval
public enum LicenceStatus { Active, Expired, Revoked }                                              // licence_status
public enum SupportStatus { Open, InProgress, Resolved, Closed }                                    // support_status
public enum SupportPriority { Low, Medium, High, Urgent }                                           // support_priority

public static class RoleNames
{
    public static string ToApi(this UserRole role) => role switch
    {
        UserRole.SuperAdmin => "SUPER_ADMIN",
        UserRole.AmagosoStaff => "AMAGOSO_STAFF",
        UserRole.LibraryAdmin => "LIBRARY_ADMIN",
        UserRole.LibraryUser => "LIBRARY_USER",
        _ => "INDIVIDUAL_USER",
    };

    public static bool TryParseApi(string? value, out UserRole role)
    {
        role = UserRole.IndividualUser;
        switch (value?.Trim().ToUpperInvariant())
        {
            case "SUPER_ADMIN": role = UserRole.SuperAdmin; return true;
            case "AMAGOSO_STAFF": role = UserRole.AmagosoStaff; return true;
            case "LIBRARY_ADMIN": role = UserRole.LibraryAdmin; return true;
            case "LIBRARY_USER": role = UserRole.LibraryUser; return true;
            case "INDIVIDUAL_USER": role = UserRole.IndividualUser; return true;
            default: return false;
        }
    }

    public static bool IsStaff(this UserRole role) => role is UserRole.SuperAdmin or UserRole.AmagosoStaff;
}

public static class Permissions
{
    public const string BooksManage = "books.manage";
    public const string BooksPublish = "books.publish";
    public const string CatalogueManage = "catalogue.manage";
    public const string LibrariesManage = "libraries.manage";
    public const string UsersManage = "users.manage";
    public const string TransactionsView = "transactions.view";
    public const string ReportsView = "reports.view";

    public static readonly IReadOnlyList<string> All =
        [BooksManage, BooksPublish, CatalogueManage, LibrariesManage, UsersManage, TransactionsView, ReportsView];
}

public static class PaymentPurposes
{
    public const string BookPurchase = "book_purchase";
    public const string LibrarySubscription = "library_subscription";
}

public static class EntitlementStatuses
{
    public const string Active = "active";
    public const string Revoked = "revoked";
    public const string Expired = "expired";
}
