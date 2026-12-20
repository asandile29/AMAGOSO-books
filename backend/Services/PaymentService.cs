using System.Security.Cryptography;
using AmagosoDL.Api.Common;
using AmagosoDL.Api.Data;
using AmagosoDL.Api.Domain;
using AmagosoDL.Api.Integrations;
using Microsoft.EntityFrameworkCore;

namespace AmagosoDL.Api.Services;

public interface IPaymentService
{
    Task<CheckoutSession> StartBookPurchaseAsync(Guid userId, Guid bookId, CancellationToken ct = default);
    Task<CheckoutSession> StartLibrarySubscriptionAsync(Guid adminUserId, Guid libraryId, Guid planId, CancellationToken ct = default);
    /// <summary>A library administrator pays one of their library's outstanding invoices online.</summary>
    Task<CheckoutSession> StartInvoicePaymentAsync(Guid adminUserId, Guid libraryId, Guid invoiceId, CancellationToken ct = default);
    /// <summary>Applies a verified gateway result. Idempotent: replays of the same notification change nothing.</summary>
    Task<Payment> CompleteAsync(VerifiedNotification notification, string provider, CancellationToken ct = default);
    Task<PaymentStatusDto> GetStatusAsync(Guid userId, string reference, CancellationToken ct = default);
    decimal? ExpectedAmount(string reference);
}

public sealed record PaymentStatusDto(string Reference, string Status, string? Purpose, Guid? BookId, Guid? LibraryId, decimal Amount, string Currency, DateTime? PaidAt);

public class PaymentService(
    AppDbContext db,
    IPaymentGateway gateway,
    IAuditService audit,
    INotificationService notifications,
    TimeProvider clock,
    ILogger<PaymentService> logger) : IPaymentService
{
    public async Task<CheckoutSession> StartBookPurchaseAsync(Guid userId, Guid bookId, CancellationToken ct = default)
    {
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, ct) ?? throw new NotFoundException("Account not found.");
        var book = await db.Books.AsNoTracking().FirstOrDefaultAsync(b => b.Id == bookId, ct) ?? throw new NotFoundException("Book not found.");
        if (book.Status != BookStatus.Published) throw new ValidationException("This book is not available.");
        if (book.Price is not { } price || price <= 0) throw new ValidationException("This book is not available for individual purchase.");

        var alreadyOwned = await db.BookEntitlements.AnyAsync(e => e.UserId == userId && e.BookId == bookId && e.Status == EntitlementStatuses.Active, ct);
        if (alreadyOwned) throw new ConflictException("You already own this book.");

        var payment = new Payment
        {
            UserId = userId,
            BookId = bookId,
            Amount = price,
            Currency = book.Currency,
            Status = PaymentStatus.Pending,
            Provider = gateway.Name,
            Purpose = PaymentPurposes.BookPurchase,
            Reference = NewReference(),
        };
        db.Payments.Add(payment);
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("payment.started", "payment", payment.Id.ToString(), $"Book purchase {book.Title}", ct: ct);

        return gateway.CreateCheckout(new CheckoutRequest(payment.Reference!, price, book.Currency, $"Amagoso Books: {book.Title}",
            user.Email, user.FirstName, "/checkout/result"));
    }

    public async Task<CheckoutSession> StartLibrarySubscriptionAsync(Guid adminUserId, Guid libraryId, Guid planId, CancellationToken ct = default)
    {
        var admin = await db.Users.AsNoTracking().FirstAsync(u => u.Id == adminUserId, ct);
        var library = await db.Libraries.AsNoTracking().FirstOrDefaultAsync(l => l.Id == libraryId, ct) ?? throw new NotFoundException("Library not found.");
        if (library.Status is LibraryStatus.Rejected or LibraryStatus.Suspended) throw new ValidationException("This library cannot subscribe in its current status.");
        var plan = await db.Plans.AsNoTracking().FirstOrDefaultAsync(p => p.Id == planId && p.IsActive && p.Type == PlanType.Library, ct)
            ?? throw new NotFoundException("Subscription plan not found.");
        if (plan.Price <= 0) throw new ValidationException("This plan has no online price. Contact Amagoso to arrange your subscription.");

        var payment = new Payment
        {
            UserId = adminUserId,
            LibraryId = libraryId,
            PlanId = plan.Id,
            Amount = plan.Price,
            Currency = plan.Currency,
            Status = PaymentStatus.Pending,
            Provider = gateway.Name,
            Purpose = PaymentPurposes.LibrarySubscription,
            Reference = NewReference(),
        };
        db.Payments.Add(payment);
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("payment.started", "payment", payment.Id.ToString(), $"Library subscription {plan.Name}", libraryId, ct);

        return gateway.CreateCheckout(new CheckoutRequest(payment.Reference!, plan.Price, plan.Currency,
            $"Amagoso Books {plan.Name} ({plan.BillingInterval.ToString().ToLowerInvariant()})", admin.Email, admin.FirstName, "/checkout/result"));
    }

    public async Task<CheckoutSession> StartInvoicePaymentAsync(Guid adminUserId, Guid libraryId, Guid invoiceId, CancellationToken ct = default)
    {
        var admin = await db.Users.AsNoTracking().FirstAsync(u => u.Id == adminUserId, ct);
        var invoice = await db.Invoices.AsNoTracking().FirstOrDefaultAsync(i => i.Id == invoiceId && i.LibraryId == libraryId, ct)
            ?? throw new NotFoundException("Invoice not found.");
        if (invoice.Status is not (InvoiceStatus.Pending or InvoiceStatus.Overdue)) throw new ValidationException("This invoice is not awaiting payment.");
        if (invoice.PlanId is not { } planId) throw new ValidationException("This invoice cannot be paid online. Please contact Amagoso.");
        if (await db.Payments.AnyAsync(p => p.InvoiceId == invoiceId && p.Provider == "manual" && p.Status == PaymentStatus.Pending, ct))
            throw new ConflictException("A payment for this invoice is already awaiting verification.");
        var payment = new Payment
        {
            UserId = adminUserId, LibraryId = libraryId, PlanId = planId, InvoiceId = invoice.Id, Amount = invoice.Amount, Currency = invoice.Currency,
            Status = PaymentStatus.Pending, Provider = gateway.Name, Purpose = PaymentPurposes.LibrarySubscription, Reference = NewReference(),
        };
        db.Payments.Add(payment);
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("payment.started", "payment", payment.Id.ToString(), $"Invoice {invoice.InvoiceNumber}", libraryId, ct);
        return gateway.CreateCheckout(new CheckoutRequest(payment.Reference!, invoice.Amount, invoice.Currency,
            $"Amagoso Books invoice {invoice.InvoiceNumber}", admin.Email, admin.FirstName, "/checkout/result"));
    }

    public decimal? ExpectedAmount(string reference) =>
        db.Payments.AsNoTracking().Where(p => p.Reference == reference).Select(p => (decimal?)p.Amount).FirstOrDefault();

    public async Task<Payment> CompleteAsync(VerifiedNotification n, string provider, CancellationToken ct = default)
    {
        var strategy = db.Database.CreateExecutionStrategy();
        return await strategy.ExecuteAsync(async () =>
        {
            await using var tx = db.Database.IsRelational() ? await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, ct) : null;

            var payment = await db.Payments.FirstOrDefaultAsync(p => p.Reference == n.Reference, ct)
                ?? throw new NotFoundException("Payment not found.");

            if (payment.Provider != provider) throw new ValidationException("Payment provider mismatch.");
            if (payment.Status is PaymentStatus.Successful or PaymentStatus.Refunded)
            {
                logger.LogInformation("Ignoring repeat notification for {Reference} ({Status})", n.Reference, payment.Status);
                return payment;
            }
            if (Math.Abs(payment.Amount - n.Amount) > 0.01m) throw new ValidationException("Payment amount mismatch.");

            payment.ProviderPaymentId = string.IsNullOrWhiteSpace(n.ProviderPaymentId) ? payment.ProviderPaymentId : n.ProviderPaymentId;
            switch (n.Outcome)
            {
                case GatewayOutcome.Successful:
                    payment.Status = PaymentStatus.Successful;
                    payment.PaidAt = clock.GetUtcNow().UtcDateTime;
                    payment.FailureReason = null;
                    if (payment.Purpose == PaymentPurposes.BookPurchase) await GrantBookAsync(payment, ct);
                    else if (payment.Purpose == PaymentPurposes.LibrarySubscription) await ActivateSubscriptionAsync(payment, ct);
                    break;
                case GatewayOutcome.Failed:
                    payment.Status = PaymentStatus.Failed;
                    payment.FailureReason = n.Reason ?? "Payment failed";
                    break;
                case GatewayOutcome.Cancelled:
                    payment.Status = PaymentStatus.Cancelled;
                    payment.FailureReason = n.Reason ?? "Payment cancelled";
                    break;
                case GatewayOutcome.Pending:
                    break;
            }

            await db.SaveChangesAsync(ct);
            if (tx is not null) await tx.CommitAsync(ct);

            await audit.LogAsync($"payment.{payment.Status.ToString().ToLowerInvariant()}", "payment", payment.Id.ToString(),
                $"{payment.Purpose} {payment.Amount:0.00} {payment.Currency} via {provider}", payment.LibraryId, ct, actorOverride: payment.UserId);
            if (payment.UserId is { } uid && payment.Status is PaymentStatus.Successful or PaymentStatus.Failed)
            {
                await notifications.NotifyAsync(uid,
                    payment.Status == PaymentStatus.Successful ? "Payment received" : "Payment failed",
                    payment.Status == PaymentStatus.Successful
                        ? (payment.Purpose == PaymentPurposes.BookPurchase ? "Your book is now in My Library." : "Your library subscription is active.")
                        : "Your payment could not be completed. No access was granted.",
                    payment.Purpose == PaymentPurposes.BookPurchase ? "/dashboard/reader/library" : "/dashboard/library-admin/subscription", ct);
            }
            return payment;
        });
    }

    private async Task GrantBookAsync(Payment payment, CancellationToken ct)
    {
        if (payment.UserId is not { } userId || payment.BookId is not { } bookId) throw new ValidationException("Book purchase is missing user or book.");
        var title = await db.Books.AsNoTracking().Where(b => b.Id == bookId).Select(b => b.Title).FirstAsync(ct);
        var now = clock.GetUtcNow().UtcDateTime;
        // The paid invoice doubles as the reader's receipt.
        var invoice = new Invoice { UserId = userId, PaymentId = payment.Id, InvoiceNumber = BillingService.NewInvoiceNumber(now), Amount = payment.Amount,
            Currency = payment.Currency, Status = InvoiceStatus.Paid, Description = $"Book: {title}", DueDate = now, PaidAt = now };
        db.Invoices.Add(invoice);
        payment.InvoiceId = invoice.Id;
        var existing = await db.BookEntitlements.FirstOrDefaultAsync(e => e.UserId == userId && e.BookId == bookId, ct);
        if (existing is null)
        {
            db.BookEntitlements.Add(new BookEntitlement { UserId = userId, BookId = bookId, PaymentId = payment.Id, Source = "purchase", Status = EntitlementStatuses.Active });
        }
        else
        {
            existing.Status = EntitlementStatuses.Active;
            existing.RevokedAt = null;
            existing.ExpiresAt = null;
            existing.PaymentId = payment.Id;
        }
    }

    private async Task ActivateSubscriptionAsync(Payment payment, CancellationToken ct)
    {
        if (payment.LibraryId is not { } libraryId) throw new ValidationException("Subscription payment is missing the library.");
        if (payment.PlanId is not { } planId) throw new ValidationException("Subscription payment is missing the plan.");
        var plan = await db.Plans.AsNoTracking().FirstAsync(p => p.Id == planId, ct);
        var invoice = payment.InvoiceId is { } iid ? await db.Invoices.FirstOrDefaultAsync(i => i.Id == iid, ct) : null;
        await SubscriptionLifecycle.ApplyPaidPlanAsync(db, libraryId, plan, payment, invoice, clock.GetUtcNow().UtcDateTime, ct);
    }

    public async Task<PaymentStatusDto> GetStatusAsync(Guid userId, string reference, CancellationToken ct = default)
    {
        var p = await db.Payments.AsNoTracking().FirstOrDefaultAsync(x => x.Reference == reference && x.UserId == userId, ct)
            ?? throw new NotFoundException("Payment not found.");
        return new PaymentStatusDto(p.Reference!, p.Status.ToString().ToLowerInvariant(), p.Purpose, p.BookId, p.LibraryId, p.Amount, p.Currency, p.PaidAt);
    }

    private static string NewReference() => "AMG-" + Convert.ToHexString(RandomNumberGenerator.GetBytes(8));
}
