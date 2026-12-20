using AmagosoDL.Api.Auth;
using AmagosoDL.Api.Common;
using AmagosoDL.Api.Domain;
using AmagosoDL.Api.DTOs;
using AmagosoDL.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace AmagosoDL.Api.Controllers;

/// <summary>
/// Library Operations (libraries as customers). Every action names the permission it needs; the
/// permission policies also require an Amagoso employee role, so library and reader accounts can never
/// reach these routes regardless of what the client sends.
/// </summary>
[ApiController]
[Route("api/operations")]
[Produces("application/json")]
public class OperationsController(IOperationsService ops, IAppUserContext current) : ControllerBase
{
    [HttpGet("dashboard")]
    [Authorize(Policy = "perm:" + Permissions.LibrariesManage)]
    public async Task<ApiResponse<OpsDashboardDto>> Dashboard(CancellationToken ct) => ApiResponse<OpsDashboardDto>.Ok(await ops.DashboardAsync(ct));

    // ------------------------------------------------------------ applications
    [HttpGet("applications")]
    [Authorize(Policy = "perm:" + Permissions.LibrariesManage)]
    public async Task<ApiResponse<PagedResult<LibraryApplicationDto>>> Applications([FromQuery] string? status, [FromQuery] int page = 1, [FromQuery] int pageSize = 25, CancellationToken ct = default)
        => ApiResponse<PagedResult<LibraryApplicationDto>>.Ok(await ops.ApplicationsAsync(status, page, pageSize, ct));

    [HttpPut("applications/{id:guid}/review")]
    [Authorize(Policy = "perm:" + Permissions.LibrariesManage)]
    public async Task<ApiResponse<LibraryApplicationDto>> Review(Guid id, ReviewApplicationRequest request, CancellationToken ct)
        => ApiResponse<LibraryApplicationDto>.Ok(await ops.ReviewApplicationAsync(current.UserId, id, request, ct),
            request.Decision == "approved" ? "Application approved and library created." : "Application updated.");

    // ------------------------------------------------------------ libraries
    [HttpGet("libraries")]
    [Authorize(Policy = Policies.LibrariesRead)]
    public async Task<ApiResponse<PagedResult<AdminLibraryDto>>> Libraries([FromQuery] string? search, [FromQuery] string? status, [FromQuery] int page = 1, [FromQuery] int pageSize = 25, CancellationToken ct = default)
        => ApiResponse<PagedResult<AdminLibraryDto>>.Ok(await ops.LibrariesAsync(search, status, page, pageSize, ct));

    [HttpGet("libraries/{id:guid}")]
    [Authorize(Policy = Policies.LibrariesRead)]
    public async Task<ApiResponse<LibraryDetailDto>> Library(Guid id, CancellationToken ct) => ApiResponse<LibraryDetailDto>.Ok(await ops.LibraryAsync(id, ct));

    [HttpPost("libraries")]
    [Authorize(Policy = "perm:" + Permissions.LibrariesManage)]
    public async Task<ApiResponse<AdminLibraryDto>> CreateLibrary(CreateLibraryRequest request, CancellationToken ct)
        => ApiResponse<AdminLibraryDto>.Ok(await ops.CreateLibraryAsync(current.UserId, request, ct), "Library registered.");

    [HttpPut("libraries/{id:guid}")]
    [Authorize(Policy = "perm:" + Permissions.LibrariesManage)]
    public async Task<ApiResponse<AdminLibraryDto>> UpdateLibrary(Guid id, UpdateLibraryRequest request, CancellationToken ct)
        => ApiResponse<AdminLibraryDto>.Ok(await ops.UpdateLibraryAsync(id, request, ct), "Library saved.");

    [HttpPut("libraries/{id:guid}/status")]
    [Authorize(Policy = "perm:" + Permissions.LibrariesManage)]
    public async Task<ApiResponse<AdminLibraryDto>> SetLibraryStatus(Guid id, SetLibraryStatusRequest request, CancellationToken ct)
        => ApiResponse<AdminLibraryDto>.Ok(await ops.SetLibraryStatusAsync(id, request.Status, ct), "Library status updated.");

    [HttpPost("libraries/{id:guid}/admin-invitations")]
    [Authorize(Policy = "perm:" + Permissions.LibrariesManage)]
    public async Task<ApiResponse<InvitationDto>> InviteAdmin(Guid id, OnboardInvitationRequest request, CancellationToken ct)
        => ApiResponse<InvitationDto>.Ok(await ops.InvitePrimaryAdminAsync(current.UserId, id, request.Email, ct),
            "Invitation sent. The person becomes the library administrator when they accept it.");

    [HttpPost("libraries/{id:guid}/invitations/{invitationId:guid}/resend")]
    [Authorize(Policy = "perm:" + Permissions.LibrariesManage)]
    public async Task<ApiResponse<InvitationDto>> ResendInvitation(Guid id, Guid invitationId, CancellationToken ct)
        => ApiResponse<InvitationDto>.Ok(await ops.ResendInvitationAsync(id, invitationId, ct), "Invitation resent.");

    // ------------------------------------------------------------ subscriptions
    [HttpGet("subscriptions")]
    [Authorize(Policy = "perm:" + Permissions.SubscriptionsManage)]
    public async Task<ApiResponse<PagedResult<OpsSubscriptionDto>>> Subscriptions([FromQuery] string? filter, [FromQuery] Guid? libraryId, [FromQuery] int page = 1, [FromQuery] int pageSize = 25, CancellationToken ct = default)
        => ApiResponse<PagedResult<OpsSubscriptionDto>>.Ok(await ops.SubscriptionsAsync(filter, libraryId, page, pageSize, ct));

    [HttpPost("libraries/{id:guid}/trial")]
    [Authorize(Policy = "perm:" + Permissions.SubscriptionsManage)]
    public async Task<ApiResponse<OpsSubscriptionDto>> StartTrial(Guid id, StartTrialRequest request, CancellationToken ct)
        => ApiResponse<OpsSubscriptionDto>.Ok(await ops.StartTrialAsync(current.UserId, id, request, ct), "Trial started.");

    [HttpPut("subscriptions/{id:guid}/status")]
    [Authorize(Policy = "perm:" + Permissions.SubscriptionsManage)]
    public async Task<ApiResponse<OpsSubscriptionDto>> SetSubscriptionStatus(Guid id, ChangeSubscriptionStatusRequest request, CancellationToken ct)
        => ApiResponse<OpsSubscriptionDto>.Ok(await ops.ChangeSubscriptionStatusAsync(current.UserId, id, request, ct), "Subscription updated.");

    /// <summary>Complimentary access without payment: super administrators only, always audited.</summary>
    [HttpPost("libraries/{id:guid}/complimentary")]
    [Authorize(Policy = Policies.SuperAdmin)]
    public async Task<ApiResponse<OpsSubscriptionDto>> Complimentary(Guid id, ComplimentarySubscriptionRequest request, CancellationToken ct)
        => ApiResponse<OpsSubscriptionDto>.Ok(await ops.ComplimentaryAsync(current.UserId, id, request, ct), "Complimentary subscription granted.");
}

/// <summary>Invoices, manual payment verification and refunds.</summary>
[ApiController]
[Route("api/billing")]
[Produces("application/json")]
public class BillingController(IBillingService billing, IAdminPlatformService platform, IAppUserContext current) : ControllerBase
{
    [HttpGet("report")]
    [Authorize(Policy = Policies.PaymentsRead)]
    public async Task<ApiResponse<BillingReportDto>> Report(CancellationToken ct) => ApiResponse<BillingReportDto>.Ok(await billing.ReportAsync(ct));

    [HttpGet("payments")]
    [Authorize(Policy = Policies.PaymentsRead)]
    public async Task<ApiResponse<PagedResult<TransactionDto>>> Payments([FromQuery] TransactionQuery query, CancellationToken ct)
        => ApiResponse<PagedResult<TransactionDto>>.Ok(await platform.TransactionsAsync(query, ct));

    [HttpGet("invoices")]
    [Authorize(Policy = "perm:" + Permissions.BillingManage)]
    public async Task<ApiResponse<PagedResult<InvoiceDto>>> Invoices([FromQuery] string? status, [FromQuery] Guid? libraryId, [FromQuery] string? search,
        [FromQuery] int page = 1, [FromQuery] int pageSize = 25, CancellationToken ct = default)
        => ApiResponse<PagedResult<InvoiceDto>>.Ok(await billing.InvoicesAsync(status, libraryId, search, page, pageSize, ct));

    [HttpPost("invoices")]
    [Authorize(Policy = "perm:" + Permissions.BillingManage)]
    public async Task<ApiResponse<InvoiceDto>> CreateInvoice(CreateInvoiceRequest request, CancellationToken ct)
        => ApiResponse<InvoiceDto>.Ok(await billing.CreateInvoiceAsync(current.UserId, request, ct), "Invoice issued.");

    [HttpPost("invoices/{id:guid}/cancel")]
    [Authorize(Policy = "perm:" + Permissions.BillingManage)]
    public async Task<ApiResponse<InvoiceDto>> CancelInvoice(Guid id, [FromBody] ChangeReasonRequest request, CancellationToken ct)
        => ApiResponse<InvoiceDto>.Ok(await billing.CancelInvoiceAsync(current.UserId, id, request.Reason, ct), "Invoice cancelled.");

    [HttpPost("manual-payments")]
    [Authorize(Policy = "perm:" + Permissions.BillingManage)]
    public async Task<ApiResponse<PaymentQueueItemDto>> RecordManual(RecordManualPaymentRequest request, CancellationToken ct)
        => ApiResponse<PaymentQueueItemDto>.Ok(await billing.RecordManualPaymentAsync(current.UserId, request, ct),
            "Payment recorded. A different authorised person must verify it before the subscription activates.");

    [HttpGet("manual-payments/pending")]
    [Authorize(Policy = Policies.PaymentsVerifyRead)]
    public async Task<ApiResponse<IReadOnlyList<PaymentQueueItemDto>>> PendingVerification(CancellationToken ct)
        => ApiResponse<IReadOnlyList<PaymentQueueItemDto>>.Ok(await billing.PaymentsAwaitingVerificationAsync(current.UserId, ct));

    [HttpPost("manual-payments/{id:guid}/verify")]
    [Authorize(Policy = "perm:" + Permissions.PaymentsVerify)]
    public async Task<ApiResponse<PaymentQueueItemDto>> Verify(Guid id, VerifyPaymentRequest request, CancellationToken ct)
        => ApiResponse<PaymentQueueItemDto>.Ok(await billing.VerifyManualPaymentAsync(current.UserId, id, request, ct),
            request.Decision == "approve" ? "Payment verified. Subscription updated." : "Payment rejected.");

    [HttpGet("refunds")]
    [Authorize(Policy = Policies.RefundsRead)]
    public async Task<ApiResponse<PagedResult<RefundDto>>> Refunds([FromQuery] string? status, [FromQuery] int page = 1, [FromQuery] int pageSize = 25, CancellationToken ct = default)
        => ApiResponse<PagedResult<RefundDto>>.Ok(await billing.RefundsAsync(status, page, pageSize, ct));

    [HttpPost("refunds")]
    [Authorize(Policy = "perm:" + Permissions.RefundsRequest)]
    public async Task<ApiResponse<RefundDto>> RequestRefund(RequestRefundRequest request, CancellationToken ct)
        => ApiResponse<RefundDto>.Ok(await billing.RequestRefundAsync(current.UserId, request, ct), "Refund requested. A super administrator must approve it.");

    /// <summary>Approving money leaving the business is reserved for super administrators.</summary>
    [HttpPost("refunds/{id:guid}/decide")]
    [Authorize(Policy = Policies.SuperAdmin)]
    public async Task<ApiResponse<RefundDto>> DecideRefund(Guid id, DecideRefundRequest request, CancellationToken ct)
        => ApiResponse<RefundDto>.Ok(await billing.DecideRefundAsync(current.UserId, id, request, ct), $"Refund {request.Decision}d.");

    [HttpPost("refunds/{id:guid}/process")]
    [Authorize(Policy = "perm:" + Permissions.BillingManage)]
    public async Task<ApiResponse<RefundDto>> ProcessRefund(Guid id, ProcessRefundRequest request, CancellationToken ct)
        => ApiResponse<RefundDto>.Ok(await billing.ProcessRefundAsync(current.UserId, id, request, ct), "Refund recorded as processed.");
}

public record ChangeReasonRequest(string? Reason);

/// <summary>Support desk for requesters (any signed-in user) and for Amagoso teams.</summary>
[ApiController]
[Route("api/support")]
[Produces("application/json")]
public class SupportController(ISupportService support, IAppUserContext current) : ControllerBase
{
    /// <summary>Public Contact Us form. Rate limited per IP; a hidden honeypot field rejects bots.</summary>
    [HttpPost("contact")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimits.PublicForms)]
    public async Task<ApiResponse<object>> Contact(ContactRequest request, CancellationToken ct)
    {
        var ticket = await support.SubmitContactAsync(current.IsAuthenticated ? current.UserId : null, request, ct);
        return new ApiResponse<object>(true, $"Thank you. Your reference is {ticket.TicketNumber}.", new { ticket.TicketNumber });
    }

    [HttpPost("tickets")]
    [Authorize]
    [EnableRateLimiting(RateLimits.PublicForms)]
    public async Task<ApiResponse<TicketDto>> Create(CreateTicketRequest request, CancellationToken ct)
        => ApiResponse<TicketDto>.Ok(await support.CreateAsync(current, request, ct), "Ticket created.");

    [HttpGet("tickets/mine")]
    [Authorize]
    public async Task<ApiResponse<PagedResult<TicketDto>>> Mine([FromQuery] int page = 1, [FromQuery] int pageSize = 25, CancellationToken ct = default)
        => ApiResponse<PagedResult<TicketDto>>.Ok(await support.MineAsync(current, page, pageSize, ct));

    [HttpGet("tickets/{id:guid}")]
    [Authorize]
    public async Task<ApiResponse<TicketDetailDto>> Get(Guid id, CancellationToken ct) => ApiResponse<TicketDetailDto>.Ok(await support.GetAsync(current, id, ct));

    [HttpPost("tickets/{id:guid}/messages")]
    [Authorize]
    public async Task<ApiResponse<TicketDetailDto>> Reply(Guid id, AddTicketMessageRequest request, CancellationToken ct)
        => ApiResponse<TicketDetailDto>.Ok(await support.AddMessageAsync(current, id, request, ct), request.IsInternal ? "Internal note added." : "Reply sent.");

    [HttpGet("queue")]
    [Authorize(Policy = Policies.TicketsWork)]
    public async Task<ApiResponse<PagedResult<TicketDto>>> Queue([FromQuery] TicketQuery query, CancellationToken ct)
        => ApiResponse<PagedResult<TicketDto>>.Ok(await support.QueueAsync(current, query, ct));

    [HttpPut("tickets/{id:guid}")]
    [Authorize(Policy = Policies.TicketsWork)]
    public async Task<ApiResponse<TicketDetailDto>> Update(Guid id, UpdateTicketRequest request, CancellationToken ct)
        => ApiResponse<TicketDetailDto>.Ok(await support.UpdateAsync(current, id, request, ct), "Ticket updated.");

    [HttpGet("assignees")]
    [Authorize(Policy = Policies.TicketsWork)]
    public async Task<ApiResponse<IReadOnlyList<AssigneeDto>>> Assignees([FromQuery] string team = SupportTeams.General, CancellationToken ct = default)
        => ApiResponse<IReadOnlyList<AssigneeDto>>.Ok(await support.AssigneesAsync(team, ct));
}

/// <summary>Public library onboarding form.</summary>
[ApiController]
[Route("api/public")]
[Produces("application/json")]
public class PublicFormsController(IOperationsService ops, IAppUserContext current) : ControllerBase
{
    [HttpPost("library-applications")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimits.PublicForms)]
    public async Task<ApiResponse<object>> Apply(SubmitLibraryApplicationRequest request, CancellationToken ct)
    {
        var app = await ops.SubmitApplicationAsync(current.IsAuthenticated ? current.UserId : null, request, ct);
        return new ApiResponse<object>(true, "Application received. Our Library Operations team will contact you.", new { app.Id });
    }
}

public static class RateLimits
{
    public const string PublicForms = "public-forms";
    public const string Payments = "payments";
}
