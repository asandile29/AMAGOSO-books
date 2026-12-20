namespace AmagosoDL.Api.Domain;

// CLR enums mapped to the live Postgres enum types. Every live label is present (verified against
// pg_enum on 2026-12-21): Npgsql throws when it reads a label the CLR enum does not know.
// Npgsql translates member names to snake_case: SuperAdmin -> super_admin.

public enum UserRole { SuperAdmin, AmagosoStaff, LibraryAdmin, LibraryUser, IndividualUser, LibraryOperationsAdmin } // user_role
public enum UserStatus { Active, Inactive, Suspended, Pending }                                                     // user_status
public enum BookStatus { Draft, Processing, Published, Unpublished, Archived }                                      // book_status
public enum LibraryStatus { Pending, Active, Suspended, Inactive, Rejected }                                        // library_status
public enum MemberRole { LibraryAdmin, LibraryUser }                                                                // member_role
public enum SubscriptionStatus { Trial, Active, PastDue, Suspended, Cancelled, Expired }                            // subscription_status
public enum PaymentStatus { Pending, Successful, Failed, Refunded, Cancelled }                                      // payment_status
public enum InvoiceStatus { Draft, Pending, Paid, Overdue, Cancelled, Refunded }                                    // invoice_status
public enum PlanType { Individual, Library, Enterprise }                                                            // plan_type
public enum BillingInterval { Monthly, Quarterly, Yearly, OneTime }                                                 // billing_interval
public enum LicenceStatus { Active, Expiring, Expired, Revoked }                                                    // licence_status
public enum SupportStatus { Open, InProgress, WaitingForCustomer, Resolved, Closed }                                // support_status
public enum SupportPriority { Low, Medium, High, Urgent }                                                           // support_priority

public static class RoleNames
{
    public static string ToApi(this UserRole role) => role switch
    {
        UserRole.SuperAdmin => "SUPER_ADMIN",
        UserRole.AmagosoStaff => "AMAGOSO_STAFF",
        UserRole.LibraryOperationsAdmin => "LIBRARY_OPERATIONS_ADMIN",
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
            case "LIBRARY_OPERATIONS_ADMIN": role = UserRole.LibraryOperationsAdmin; return true;
            case "LIBRARY_ADMIN": role = UserRole.LibraryAdmin; return true;
            case "LIBRARY_USER": role = UserRole.LibraryUser; return true;
            case "INDIVIDUAL_USER": role = UserRole.IndividualUser; return true;
            default: return false;
        }
    }

    /// <summary>Catalogue staff (may preview unpublished books, manage content with permissions).</summary>
    public static bool IsStaff(this UserRole role) => role is UserRole.SuperAdmin or UserRole.AmagosoStaff;

    /// <summary>Any Amagoso company employee (cannot be a library member).</summary>
    public static bool IsEmployee(this UserRole role) => role is UserRole.SuperAdmin or UserRole.AmagosoStaff or UserRole.LibraryOperationsAdmin;
}

/// <summary>
/// Explicit, per-person company permissions. Super administrators hold all of them; staff and
/// library operations administrators hold only what a super administrator granted, and each
/// role can only be granted the permissions that belong to its job.
/// </summary>
public static class Permissions
{
    // company staff: catalogue and content
    public const string BooksManage = "books.manage";
    public const string BooksPublish = "books.publish";
    public const string BooksPricing = "books.pricing";
    public const string CatalogueManage = "catalogue.manage";
    public const string SupportContent = "support.content";

    // library operations: customers, subscriptions, billing, support
    public const string LibrariesManage = "libraries.manage";
    public const string SubscriptionsManage = "subscriptions.manage";
    public const string BillingManage = "billing.manage";
    public const string PaymentsVerify = "payments.verify";
    public const string RefundsRequest = "refunds.request";
    public const string SupportManage = "support.manage";

    // shared
    public const string UsersManage = "users.manage";
    public const string TransactionsView = "transactions.view";
    public const string ReportsView = "reports.view";
    public const string AuditView = "audit.view";

    public static readonly IReadOnlyList<string> Content = [BooksManage, BooksPublish, BooksPricing, CatalogueManage, SupportContent];
    public static readonly IReadOnlyList<string> Operations = [LibrariesManage, SubscriptionsManage, BillingManage, PaymentsVerify, RefundsRequest, SupportManage];
    public static readonly IReadOnlyList<string> Shared = [UsersManage, TransactionsView, ReportsView, AuditView];

    public static readonly IReadOnlyList<string> All = [.. Content, .. Operations, .. Shared];

    /// <summary>Permissions a role may be granted. Library roles and readers get none.</summary>
    public static IReadOnlyList<string> GrantableTo(UserRole role) => role switch
    {
        UserRole.SuperAdmin => All,
        UserRole.AmagosoStaff => [.. Content, .. Shared],
        UserRole.LibraryOperationsAdmin => [.. Operations, .. Shared],
        _ => [],
    };

    /// <summary>Sensible starting set when a super administrator creates an employee (editable afterwards).</summary>
    public static IReadOnlyList<string> DefaultsFor(UserRole role) => role switch
    {
        UserRole.AmagosoStaff => [BooksManage, CatalogueManage, ReportsView],
        UserRole.LibraryOperationsAdmin => [LibrariesManage, SubscriptionsManage, BillingManage, SupportManage, ReportsView],
        _ => [],
    };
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

public static class ApplicationStatuses
{
    public const string Submitted = "submitted";
    public const string UnderReview = "under_review";
    public const string Approved = "approved";
    public const string Rejected = "rejected";
    public const string Withdrawn = "withdrawn";
    public static readonly IReadOnlyList<string> All = [Submitted, UnderReview, Approved, Rejected, Withdrawn];
}

public static class RefundStatuses
{
    public const string Requested = "requested";
    public const string Approved = "approved";
    public const string Rejected = "rejected";
    public const string Processed = "processed";
}

public static class SupportTeams
{
    public const string General = "general";
    public const string LibraryOperations = "library_operations";
    public const string Content = "content";
    public const string Technical = "technical";
    public const string Billing = "billing";
    public static readonly IReadOnlyList<string> All = [General, LibraryOperations, Content, Technical, Billing];
}

public static class SupportStatusNames
{
    /// <summary>API values match the product's ticket statuses (WAITING_FOR_LIBRARY maps to the live waiting_for_customer).</summary>
    public static string ToApi(this SupportStatus s) => s switch
    {
        SupportStatus.Open => "OPEN",
        SupportStatus.InProgress => "IN_PROGRESS",
        SupportStatus.WaitingForCustomer => "WAITING_FOR_LIBRARY",
        SupportStatus.Resolved => "RESOLVED",
        _ => "CLOSED",
    };

    public static bool TryParseApi(string? value, out SupportStatus status)
    {
        status = SupportStatus.Open;
        switch (value?.Trim().ToUpperInvariant())
        {
            case "OPEN": status = SupportStatus.Open; return true;
            case "IN_PROGRESS": status = SupportStatus.InProgress; return true;
            case "WAITING_FOR_LIBRARY": case "WAITING_FOR_CUSTOMER": status = SupportStatus.WaitingForCustomer; return true;
            case "RESOLVED": status = SupportStatus.Resolved; return true;
            case "CLOSED": status = SupportStatus.Closed; return true;
            default: return false;
        }
    }
}
