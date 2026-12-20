using System.ComponentModel.DataAnnotations;

namespace AmagosoDL.Api.DTOs;

// ---------------------------------------------------------------- library onboarding
public record SubmitLibraryApplicationRequest(
    [Required, StringLength(160, MinimumLength = 2)] string OrganisationName,
    [StringLength(60)] string? OrganisationType,
    [Required, StringLength(120, MinimumLength = 2)] string ContactPerson,
    [Required, EmailAddress, StringLength(160)] string Email,
    [StringLength(30), RegularExpression(@"^[0-9+()\-\s]*$", ErrorMessage = "Phone may contain digits, spaces, + ( ) and - only.")] string? Phone,
    [StringLength(250)] string? Address,
    [StringLength(80)] string? City,
    [StringLength(60)] string? Province,
    [Range(0, 1000000)] int? EstimatedMembers,
    Guid? PlanId,
    [StringLength(2000)] string? Message,
    // Honeypot: real visitors never fill this hidden field.
    [StringLength(200)] string? Website = null);

public record LibraryApplicationDto(Guid Id, string OrganisationName, string? OrganisationType, string ContactPerson, string Email,
    string? Phone, string? Address, string? City, string? Province, string Country, int? EstimatedMembers, Guid? PlanId, string? PlanName,
    string? Message, string Status, string? ReviewedBy, DateTime? ReviewedAt, string? ReviewNotes, Guid? LibraryId, DateTime CreatedAt);

public record ReviewApplicationRequest(
    [Required, RegularExpression("^(under_review|approved|rejected)$")] string Decision,
    [StringLength(2000)] string? Notes,
    // On approval: invite the applicant's contact as the library's primary administrator.
    bool InviteContactAsAdmin = true);

public record OnboardInvitationRequest([Required, EmailAddress, StringLength(160)] string Email);

// ---------------------------------------------------------------- operations dashboard
public record OpsDashboardDto(
    int TotalLibraries, int ActiveLibraries, int InactiveLibraries, int PendingLibraries,
    int ActiveSubscriptions, int TrialSubscriptions, int ExpiringSubscriptions30d, int OverdueSubscriptions,
    int OutstandingInvoices, decimal OutstandingAmount, int OverdueInvoices, int PaymentsAwaitingVerification,
    int PendingApplications, int OpenTickets, int TotalMembers, int ActiveMembers, decimal Revenue30d,
    IReadOnlyList<OpsSubscriptionDto> Expiring, IReadOnlyList<LibraryApplicationDto> RecentApplications);

public record OpsSubscriptionDto(Guid Id, Guid LibraryId, string LibraryName, Guid PlanId, string PlanName, string Status,
    DateTime? StartDate, DateTime? EndDate, int? DaysRemaining, string? Provider, decimal Price, string Currency, string BillingInterval,
    int? MaxUsers, int ActiveMembers, string? Notes, DateTime CreatedAt);

public record LibraryDetailDto(AdminLibraryDto Library, string? Country, string? OrganisationType, string? ContactPerson,
    IReadOnlyList<MemberDto> Administrators, IReadOnlyList<InvitationDto> PendingInvitations,
    IReadOnlyList<OpsSubscriptionDto> Subscriptions, IReadOnlyList<InvoiceDto> Invoices, IReadOnlyList<TransactionDto> Payments,
    IReadOnlyList<TicketDto> Tickets, LibraryReportDto Usage);

public record StartTrialRequest([Required] Guid PlanId, [Range(1, 90)] int? Days, [StringLength(500)] string? Notes);
public record ChangeSubscriptionStatusRequest(
    [Required, RegularExpression("^(suspended|active|cancelled)$")] string Status,
    [Required, StringLength(500, MinimumLength = 3)] string Reason);
/// <summary>Super-administrator only: complimentary subscription (no payment), always audited.</summary>
public record ComplimentarySubscriptionRequest([Required] Guid PlanId, [Required] DateTime StartDate, [Required] DateTime EndDate,
    [Required, StringLength(500, MinimumLength = 3)] string Reason);

// ---------------------------------------------------------------- billing
public record InvoiceDto(Guid Id, string InvoiceNumber, Guid? LibraryId, string? LibraryName, Guid? UserId, string? UserEmail,
    Guid? PlanId, string? PlanName, Guid? SubscriptionId, Guid? PaymentId, string? Description, decimal Amount, string Currency, string Status,
    DateTime? PeriodStart, DateTime? PeriodEnd, DateTime? DueDate, DateTime? PaidAt, string? Notes, DateTime CreatedAt, bool IsOverdue);

/// <summary>Invoice a library for a plan. The amount always comes from the plan's price (never typed in).</summary>
public record CreateInvoiceRequest([Required] Guid LibraryId, [Required] Guid PlanId, DateTime? PeriodStart,
    [Range(1, 90)] int DueInDays = 14, [StringLength(1000)] string? Notes = null);

public record RecordManualPaymentRequest([Required] Guid InvoiceId,
    [Required, StringLength(120, MinimumLength = 3)] string ManualReference,
    [Required] DateTime PaidOn,
    [StringLength(1000)] string? Notes);

public record VerifyPaymentRequest([Required, RegularExpression("^(approve|reject)$")] string Decision, [StringLength(1000)] string? Notes);

public record PaymentQueueItemDto(TransactionDto Payment, string? ManualReference, string? Notes, string? RecordedBy, Guid? RecordedById,
    string? InvoiceNumber, Guid? InvoiceId, bool CanVerify);

public record RefundDto(Guid Id, Guid PaymentId, string? PaymentReference, string? Purpose, decimal PaymentAmount, decimal Amount, string Currency,
    string Reason, string Status, string? RequestedBy, string? DecidedBy, DateTime? DecidedAt, string? DecisionNotes, string? ProviderReference,
    DateTime? ProcessedAt, DateTime CreatedAt, string? CustomerEmail, string? LibraryName);
public record RequestRefundRequest([Required] Guid PaymentId, [Range(typeof(decimal), "0.01", "1000000", ParseLimitsInInvariantCulture = true, ConvertValueInInvariantCulture = true)] decimal Amount,
    [Required, StringLength(1000, MinimumLength = 5)] string Reason);
public record DecideRefundRequest([Required, RegularExpression("^(approve|reject)$")] string Decision, [StringLength(1000)] string? Notes);
public record ProcessRefundRequest([Required, StringLength(120, MinimumLength = 3)] string ProviderReference);

public record BillingReportDto(decimal Collected30d, decimal CollectedYear, decimal Outstanding, decimal Overdue, decimal Refunded,
    int SuccessfulPayments30d, int FailedPayments30d, IReadOnlyList<RevenuePointDto> RevenueByMonth,
    IReadOnlyList<StatusCountDto> InvoicesByStatus, IReadOnlyList<StatusCountDto> PaymentsByStatus);
public record StatusCountDto(string Status, int Count, decimal Amount);

/// <summary>Receipt for a successful payment, as shown to the payer.</summary>
public record ReceiptDto(Guid PaymentId, string Reference, string? InvoiceNumber, string Description, decimal Amount, string Currency,
    string Status, string? Provider, DateTime? PaidAt, DateTime CreatedAt, string BilledTo, string? LibraryName);

public record PayInvoiceRequest([Required] Guid InvoiceId);

// ---------------------------------------------------------------- support
public record ContactRequest(
    [Required, StringLength(120, MinimumLength = 2)] string Name,
    [Required, EmailAddress, StringLength(160)] string Email,
    [Required, StringLength(160, MinimumLength = 3)] string Subject,
    [Required, StringLength(5000, MinimumLength = 10)] string Message,
    [RegularExpression("^(general|library_account|subscription|billing|billing_dispute|book_content|reading|technical)$")] string? Category = "general",
    [StringLength(200)] string? Website = null);

public record CreateTicketRequest(
    [Required, StringLength(160, MinimumLength = 3)] string Subject,
    [Required, StringLength(5000, MinimumLength = 10)] string Description,
    [Required, RegularExpression("^(general|library_account|subscription|billing|billing_dispute|book_content|reading|technical)$")] string Category,
    [RegularExpression("^(low|medium|high|urgent)$")] string? Priority = "medium");

public record AddTicketMessageRequest([Required, StringLength(5000, MinimumLength = 1)] string Body, bool IsInternal = false);

public record UpdateTicketRequest(
    [RegularExpression("^(OPEN|IN_PROGRESS|WAITING_FOR_LIBRARY|RESOLVED|CLOSED)$")] string? Status,
    [RegularExpression("^(low|medium|high|urgent)$")] string? Priority,
    [RegularExpression("^(general|library_operations|content|technical|billing)$")] string? Team,
    Guid? AssignedTo,
    bool? Unassign,
    bool? Escalated,
    [StringLength(2000)] string? ResolutionNotes);

public record TicketDto(Guid Id, string TicketNumber, string Subject, string Category, string Priority, string Status, string Team,
    bool Escalated, string Source, string RequesterName, string? RequesterEmail, Guid? LibraryId, string? LibraryName,
    Guid? AssignedToId, string? AssignedToName, int MessageCount, DateTime CreatedAt, DateTime UpdatedAt, DateTime? ResolvedAt, DateTime? ClosedAt);

public record TicketMessageDto(Guid Id, string AuthorName, bool FromAmagoso, string Body, bool IsInternal, DateTime CreatedAt);
public record TicketDetailDto(TicketDto Ticket, string Description, string? ResolutionNotes, IReadOnlyList<TicketMessageDto> Messages, bool CanManage);
public record TicketQuery(int Page = 1, int PageSize = 25, string? Status = null, string? Team = null, string? Priority = null,
    bool? Mine = null, bool? Unassigned = null, string? Search = null);
public record AssigneeDto(Guid Id, string Name, string Role);
