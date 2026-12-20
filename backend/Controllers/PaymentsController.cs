using AmagosoDL.Api.Auth;
using AmagosoDL.Api.Common;
using AmagosoDL.Api.DTOs;
using AmagosoDL.Api.Integrations;
using AmagosoDL.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace AmagosoDL.Api.Controllers;

[ApiController]
[Route("api/payments")]
[Produces("application/json")]
public class PaymentsController(
    IPaymentService payments,
    IPaymentGateway gateway,
    IAppUserContext current,
    IOptions<PaymentOptions> options,
    IWebHostEnvironment env,
    ILogger<PaymentsController> logger) : ControllerBase
{
    /// <summary>Starts an individual book purchase. Access is granted only after the gateway confirms payment server-side.</summary>
    [HttpPost("book")]
    [Authorize]
    [Microsoft.AspNetCore.RateLimiting.EnableRateLimiting(RateLimits.Payments)]
    public async Task<ApiResponse<CheckoutSession>> StartBook(StartBookPurchaseRequest request, CancellationToken ct)
        => ApiResponse<CheckoutSession>.Ok(await payments.StartBookPurchaseAsync(current.UserId, request.BookId, ct));

    /// <summary>Starts a subscription payment for the caller's own library.</summary>
    [HttpPost("library-subscription")]
    [Authorize(Policy = Policies.LibraryAdmin)]
    public async Task<ApiResponse<CheckoutSession>> StartSubscription(StartSubscriptionRequest request, CancellationToken ct)
    {
        var libraryId = await current.GetAdministeredLibraryIdAsync(ct) ?? throw new ForbiddenException();
        return ApiResponse<CheckoutSession>.Ok(await payments.StartLibrarySubscriptionAsync(current.UserId, libraryId, request.PlanId, ct));
    }

    /// <summary>Pays one of the caller's library's outstanding invoices online.</summary>
    [HttpPost("invoice")]
    [Authorize(Policy = Policies.LibraryAdmin)]
    [Microsoft.AspNetCore.RateLimiting.EnableRateLimiting(RateLimits.Payments)]
    public async Task<ApiResponse<CheckoutSession>> PayInvoice(PayInvoiceRequest request, CancellationToken ct)
    {
        var libraryId = await current.GetAdministeredLibraryIdAsync(ct) ?? throw new ForbiddenException();
        return ApiResponse<CheckoutSession>.Ok(await payments.StartInvoicePaymentAsync(current.UserId, libraryId, request.InvoiceId, ct));
    }

    /// <summary>Lets the return page poll the outcome. Only the payer can see their payment.</summary>
    [HttpGet("{reference}")]
    [Authorize]
    public async Task<ApiResponse<PaymentStatusDto>> Status(string reference, CancellationToken ct)
        => ApiResponse<PaymentStatusDto>.Ok(await payments.GetStatusAsync(current.UserId, reference, ct));

    /// <summary>PayFast Instant Transaction Notification (server-to-server). Always answers 200 so PayFast stops retrying verified/rejected calls.</summary>
    [HttpPost("payfast/notify")]
    [AllowAnonymous]
    [Consumes("application/x-www-form-urlencoded")]
    public async Task<IActionResult> PayFastNotify(CancellationToken ct)
    {
        if (gateway is not PayFastGateway) return NotFound();
        var form = await Request.ReadFormAsync(ct);
        // Preserve PayFast's field order: the signature is computed over the fields as sent.
        var fields = form.Select(kv => new KeyValuePair<string, string>(kv.Key, kv.Value.ToString())).ToList();
        var verified = await gateway.VerifyNotificationAsync(fields, HttpContext.Connection.RemoteIpAddress, payments.ExpectedAmount, ct);
        if (verified is null) return Ok();
        try
        {
            await payments.CompleteAsync(verified, gateway.Name, ct);
        }
        catch (AppException ex)
        {
            logger.LogWarning("PayFast ITN for {Reference} not applied: {Message}", verified.Reference, ex.Message);
        }
        return Ok();
    }

    /// <summary>Development gateway only: simulates the provider's confirmation through the same completion path.</summary>
    [HttpPost("dev/complete")]
    [Authorize]
    public async Task<ApiResponse<PaymentStatusDto>> DevComplete(DevCompleteRequest request, CancellationToken ct)
    {
        if (!env.IsDevelopment() || gateway is not DevPaymentGateway || !options.Value.Provider.Equals("Dev", StringComparison.OrdinalIgnoreCase))
            throw new NotFoundException();
        var status = await payments.GetStatusAsync(current.UserId, request.Reference, ct); // proves the caller owns it
        var outcome = request.Outcome switch { "successful" => GatewayOutcome.Successful, "failed" => GatewayOutcome.Failed, _ => GatewayOutcome.Cancelled };
        await payments.CompleteAsync(new VerifiedNotification(request.Reference, $"dev-{Guid.NewGuid():N}", status.Amount, outcome, $"dev:{request.Outcome}"), gateway.Name, ct);
        return ApiResponse<PaymentStatusDto>.Ok(await payments.GetStatusAsync(current.UserId, request.Reference, ct));
    }
}
