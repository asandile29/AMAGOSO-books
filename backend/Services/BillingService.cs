using System.Security.Cryptography;
using AmagosoDL.Api.Common;
using AmagosoDL.Api.Data;
using AmagosoDL.Api.Domain;
using AmagosoDL.Api.DTOs;
using Microsoft.EntityFrameworkCore;

namespace AmagosoDL.Api.Services;

/// <summary>
/// Library billing: invoices (priced from plans only), manual EFT payments with four-eyes
/// verification, refunds (requested → decided by a super administrator → processed), and reports.
/// No method can mark a payment successful without either a verified gateway notification
/// (PaymentService) or a second authorised person verifying a recorded manual payment.
/// </summary>
public interface IBillingService
{
    Task<PagedResult<InvoiceDto>> InvoicesAsync(string? status, Guid? libraryId, string? search, int page, int pageSize, CancellationToken ct = default);
    Task<InvoiceDto> CreateInvoiceAsync(Guid actorId, CreateInvoiceRequest request, CancellationToken ct = default);
    Task<InvoiceDto> CancelInvoiceAsync(Guid actorId, Guid invoiceId, string? reason, CancellationToken ct = default);

    Task<PaymentQueueItemDto> RecordManualPaymentAsync(Guid actorId, RecordManualPaymentRequest request, CancellationToken ct = default);
    Task<IReadOnlyList<PaymentQueueItemDto>> PaymentsAwaitingVerificationAsync(Guid viewerId, CancellationToken ct = default);
    Task<PaymentQueueItemDto> VerifyManualPaymentAsync(Guid actorId, Guid paymentId, VerifyPaymentRequest request, CancellationToken ct = default);

    Task<PagedResult<RefundDto>> RefundsAsync(string? status, int page, int pageSize, CancellationToken ct = default);
    Task<RefundDto> RequestRefundAsync(Guid actorId, RequestRefundRequest request, CancellationToken ct = default);
    Task<RefundDto> DecideRefundAsync(Guid actorId, Guid refundId, DecideRefundRequest request, CancellationToken ct = default);
    Task<RefundDto> ProcessRefundAsync(Guid actorId, Guid refundId, ProcessRefundRequest request, CancellationToken ct = default);

    Task<BillingReportDto> ReportAsync(CancellationToken ct = default);
}

public class BillingService(AppDbContext db, IAuditService audit, INotificationService notifications, TimeProvider clock) : IBillingService
{
    // ------------------------------------------------------------------ invoices
    public async Task<PagedResult<InvoiceDto>> InvoicesAsync(string? status, Guid? libraryId, string? search, int page, int pageSize, CancellationToken ct = default)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 200);
        var now = clock.GetUtcNow().UtcDateTime;
        var q = db.Invoices.AsNoTracking().AsQueryable();
        if (libraryId is { } lid) q = q.Where(i => i.LibraryId == lid);
        if (status == "outstanding") q = q.Where(i => i.Status == InvoiceStatus.Pending || i.Status == InvoiceStatus.Overdue);
        else if (status == "overdue") q = q.Where(i => i.Status == InvoiceStatus.Overdue || (i.Status == InvoiceStatus.Pending && i.DueDate < now));
        else if (!string.IsNullOrWhiteSpace(status) && Enum.TryParse<InvoiceStatus>(status, true, out var st)) q = q.Where(i => i.Status == st);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var t = search.Trim().ToLower();
            q = q.Where(i => i.InvoiceNumber.ToLower().Contains(t) || (i.Library != null && i.Library.Name.ToLower().Contains(t))
                             || (i.User != null && i.User.Email.ToLower().Contains(t)));
        }
        var total = await q.CountAsync(ct);
        var ids = await q.OrderByDescending(i => i.CreatedAt).Skip((page - 1) * pageSize).Take(pageSize).Select(i => i.Id).ToListAsync(ct);
        var map = await LoadInvoicesAsync(ids, ct);
        return new PagedResult<InvoiceDto>(ids.Select(i => map[i]).ToList(), total, page, pageSize);
    }

    public async Task<InvoiceDto> CreateInvoiceAsync(Guid actorId, CreateInvoiceRequest r, CancellationToken ct = default)
    {
        var library = await db.Libraries.AsNoTracking().FirstOrDefaultAsync(l => l.Id == r.LibraryId, ct) ?? throw new NotFoundException("Library not found.");
        if (library.Status is LibraryStatus.Rejected) throw new ValidationException("Rejected libraries cannot be invoiced.");
        var plan = await db.Plans.AsNoTracking().FirstOrDefaultAsync(p => p.Id == r.PlanId && p.Type == PlanType.Library, ct)
            ?? throw new NotFoundException("Library plan not found.");
        if (!plan.IsActive) throw new ValidationException("This plan is not active.");
        if (plan.Price <= 0) throw new ValidationException("This plan has no price set. A super administrator must set the plan price first.");
        if (await db.Invoices.AnyAsync(i => i.LibraryId == r.LibraryId && i.PlanId == r.PlanId
                                            && (i.Status == InvoiceStatus.Pending || i.Status == InvoiceStatus.Overdue), ct))
            throw new ConflictException("This library already has an outstanding invoice for this plan.");

        var now = clock.GetUtcNow().UtcDateTime;
        var start = (r.PeriodStart ?? await NextPeriodStartAsync(r.LibraryId, plan.Id, ct)).Date;
        var invoice = new Invoice
        {
            LibraryId = library.Id,
            PlanId = plan.Id,
            InvoiceNumber = NewInvoiceNumber(now),
            Amount = plan.Price,
            Currency = plan.Currency,
            Status = InvoiceStatus.Pending,
            Description = $"{plan.Name} subscription ({Interval(plan.BillingInterval)})",
            PeriodStart = Utc(start),
            PeriodEnd = Utc(SubscriptionLifecycle.AddInterval(start, plan.BillingInterval)),
            DueDate = Utc(now.Date.AddDays(r.DueInDays)),
            IssuedBy = actorId,
            Notes = r.Notes?.Trim(),
        };
        db.Invoices.Add(invoice);
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("invoice.issued", "invoice", invoice.Id.ToString(), $"{invoice.InvoiceNumber} {invoice.Amount:0.00} {invoice.Currency} to {library.Name}", library.Id, ct);
        await NotifyLibraryAdminsAsync(library.Id, $"Invoice {invoice.InvoiceNumber}", $"{plan.Name}: {invoice.Currency} {invoice.Amount:0.00} due {invoice.DueDate:d MMM yyyy}.", "/dashboard/library-admin/subscription", ct);
        return (await LoadInvoicesAsync([invoice.Id], ct))[invoice.Id];
    }

    public async Task<InvoiceDto> CancelInvoiceAsync(Guid actorId, Guid invoiceId, string? reason, CancellationToken ct = default)
    {
        var invoice = await db.Invoices.FirstOrDefaultAsync(i => i.Id == invoiceId, ct) ?? throw new NotFoundException("Invoice not found.");
        if (invoice.Status is not (InvoiceStatus.Pending or InvoiceStatus.Overdue or InvoiceStatus.Draft))
            throw new ValidationException("Only unpaid invoices can be cancelled. Paid invoices are protected financial records.");
        if (await db.Payments.AnyAsync(p => p.InvoiceId == invoiceId && p.Status == PaymentStatus.Pending, ct))
            throw new ValidationException("A payment for this invoice is awaiting verification.");
        invoice.Status = InvoiceStatus.Cancelled;
        invoice.Notes = string.Join("\n", new[] { invoice.Notes, $"Cancelled: {reason}" }.Where(s => !string.IsNullOrWhiteSpace(s)));
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("invoice.cancelled", "invoice", invoiceId.ToString(), $"{invoice.InvoiceNumber}: {reason}", invoice.LibraryId, ct);
        return (await LoadInvoicesAsync([invoiceId], ct))[invoiceId];
    }

    // ------------------------------------------------------------------ manual payments (four eyes)
    public async Task<PaymentQueueItemDto> RecordManualPaymentAsync(Guid actorId, RecordManualPaymentRequest r, CancellationToken ct = default)
    {
        var invoice = await db.Invoices.FirstOrDefaultAsync(i => i.Id == r.InvoiceId, ct) ?? throw new NotFoundException("Invoice not found.");
        if (invoice.Status is not (InvoiceStatus.Pending or InvoiceStatus.Overdue)) throw new ValidationException("This invoice is not awaiting payment.");
        if (invoice.LibraryId is null || invoice.PlanId is null) throw new ValidationException("Manual payments can only be recorded against library subscription invoices.");
        if (r.PaidOn.Date > clock.GetUtcNow().UtcDateTime.Date) throw new ValidationException("The payment date cannot be in the future.");
        if (await db.Payments.AnyAsync(p => p.InvoiceId == invoice.Id && (p.Status == PaymentStatus.Pending || p.Status == PaymentStatus.Successful), ct))
            throw new ConflictException("A payment for this invoice has already been recorded.");
        var reference = r.ManualReference.Trim();
        if (await db.Payments.AnyAsync(p => p.ManualReference == reference && p.Status != PaymentStatus.Failed, ct))
            throw new ConflictException("This bank reference has already been recorded against another payment.");

        var payment = new Payment
        {
            LibraryId = invoice.LibraryId,
            PlanId = invoice.PlanId,
            InvoiceId = invoice.Id,
            Amount = invoice.Amount,
            Currency = invoice.Currency,
            Status = PaymentStatus.Pending,
            Provider = "manual",
            PaymentMethod = "manual_eft",
            Purpose = PaymentPurposes.LibrarySubscription,
            Reference = NewPaymentReference(),
            ManualReference = reference,
            Notes = string.Join("\n", new[] { $"Paid on {r.PaidOn:yyyy-MM-dd}", r.Notes?.Trim() }.Where(s => !string.IsNullOrWhiteSpace(s))),
            RecordedBy = actorId,
        };
        db.Payments.Add(payment);
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("payment.manual_recorded", "payment", payment.Id.ToString(), $"{invoice.InvoiceNumber} ref {reference} {payment.Amount:0.00}", payment.LibraryId, ct);
        return (await LoadQueueAsync([payment.Id], actorId, ct))[0];
    }

    public async Task<IReadOnlyList<PaymentQueueItemDto>> PaymentsAwaitingVerificationAsync(Guid viewerId, CancellationToken ct = default)
    {
        var ids = await db.Payments.AsNoTracking().Where(p => p.Provider == "manual" && p.Status == PaymentStatus.Pending)
            .OrderBy(p => p.CreatedAt).Select(p => p.Id).Take(200).ToListAsync(ct);
        return await LoadQueueAsync(ids, viewerId, ct);
    }

    public async Task<PaymentQueueItemDto> VerifyManualPaymentAsync(Guid actorId, Guid paymentId, VerifyPaymentRequest r, CancellationToken ct = default)
    {
        var strategy = db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = db.Database.IsRelational() ? await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, ct) : null;
            var payment = await db.Payments.FirstOrDefaultAsync(p => p.Id == paymentId, ct) ?? throw new NotFoundException("Payment not found.");
            if (payment.Provider != "manual") throw new ValidationException("Only manually recorded payments are verified here. Online payments are confirmed by the payment provider.");
            if (payment.Status != PaymentStatus.Pending) throw new ConflictException("This payment has already been decided.");
            if (payment.RecordedBy == actorId) throw new ForbiddenException("A different authorised person must verify a payment you recorded.");

            var now = clock.GetUtcNow().UtcDateTime;
            payment.VerifiedBy = actorId;
            payment.VerifiedAt = now;
            if (r.Decision == "approve")
            {
                payment.Status = PaymentStatus.Successful;
                payment.PaidAt = now;
                payment.FailureReason = null;
                var invoice = payment.InvoiceId is { } iid ? await db.Invoices.FirstOrDefaultAsync(i => i.Id == iid, ct) : null;
                var plan = await db.Plans.AsNoTracking().FirstAsync(p => p.Id == payment.PlanId, ct);
                await SubscriptionLifecycle.ApplyPaidPlanAsync(db, payment.LibraryId!.Value, plan, payment, invoice, now, ct);
            }
            else
            {
                payment.Status = PaymentStatus.Failed;
                payment.FailureReason = "Manual payment rejected during verification" + (string.IsNullOrWhiteSpace(r.Notes) ? "" : $": {r.Notes.Trim()}");
            }
            if (!string.IsNullOrWhiteSpace(r.Notes)) payment.Notes = string.Join("\n", new[] { payment.Notes, $"Verification: {r.Notes.Trim()}" }.Where(s => !string.IsNullOrWhiteSpace(s)));
            await db.SaveChangesAsync(ct);
            if (tx is not null) await tx.CommitAsync(ct);
        });

        var p = await db.Payments.AsNoTracking().FirstAsync(x => x.Id == paymentId, ct);
        await audit.LogAsync(r.Decision == "approve" ? "payment.manual_verified" : "payment.manual_rejected", "payment", paymentId.ToString(),
            $"{p.ManualReference} {p.Amount:0.00} {p.Currency}", p.LibraryId, ct);
        if (p.LibraryId is { } libId && p.Status == PaymentStatus.Successful)
            await NotifyLibraryAdminsAsync(libId, "Payment received", "Your payment was verified and your subscription is active.", "/dashboard/library-admin/subscription", ct);
        return (await LoadQueueAsync([paymentId], actorId, ct))[0];
    }

    // ------------------------------------------------------------------ refunds
    public async Task<PagedResult<RefundDto>> RefundsAsync(string? status, int page, int pageSize, CancellationToken ct = default)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 200);
        var q = db.Refunds.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(status)) q = q.Where(x => x.Status == status);
        var total = await q.CountAsync(ct);
        var ids = await q.OrderByDescending(x => x.CreatedAt).Skip((page - 1) * pageSize).Take(pageSize).Select(x => x.Id).ToListAsync(ct);
        var map = await LoadRefundsAsync(ids, ct);
        return new PagedResult<RefundDto>(ids.Select(i => map[i]).ToList(), total, page, pageSize);
    }

    public async Task<RefundDto> RequestRefundAsync(Guid actorId, RequestRefundRequest r, CancellationToken ct = default)
    {
        var payment = await db.Payments.AsNoTracking().FirstOrDefaultAsync(p => p.Id == r.PaymentId, ct) ?? throw new NotFoundException("Payment not found.");
        if (payment.Status != PaymentStatus.Successful) throw new ValidationException("Only successful payments can be refunded.");
        var committed = await db.Refunds.Where(x => x.PaymentId == payment.Id && x.Status != RefundStatuses.Rejected).SumAsync(x => (decimal?)x.Amount, ct) ?? 0;
        var amount = decimal.Round(r.Amount, 2);
        if (amount + committed > payment.Amount)
            throw new ValidationException($"The refund would exceed the payment. At most {payment.Amount - committed:0.00} {payment.Currency} can still be refunded.");
        var refund = new Refund { PaymentId = payment.Id, Amount = amount, Currency = payment.Currency, Reason = r.Reason.Trim(), RequestedBy = actorId };
        db.Refunds.Add(refund);
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("refund.requested", "refund", refund.Id.ToString(), $"{payment.Reference} {amount:0.00}: {refund.Reason}", payment.LibraryId, ct);
        return (await LoadRefundsAsync([refund.Id], ct))[refund.Id];
    }

    public async Task<RefundDto> DecideRefundAsync(Guid actorId, Guid refundId, DecideRefundRequest r, CancellationToken ct = default)
    {
        var refund = await db.Refunds.FirstOrDefaultAsync(x => x.Id == refundId, ct) ?? throw new NotFoundException("Refund not found.");
        if (refund.Status != RefundStatuses.Requested) throw new ConflictException("This refund has already been decided.");
        if (refund.RequestedBy == actorId) throw new ForbiddenException("A refund must be approved by someone other than the person who requested it.");
        refund.Status = r.Decision == "approve" ? RefundStatuses.Approved : RefundStatuses.Rejected;
        refund.DecidedBy = actorId;
        refund.DecidedAt = clock.GetUtcNow().UtcDateTime;
        refund.DecisionNotes = r.Notes?.Trim();
        await db.SaveChangesAsync(ct);
        await audit.LogAsync($"refund.{refund.Status}", "refund", refundId.ToString(), r.Notes, ct: ct);
        return (await LoadRefundsAsync([refundId], ct))[refundId];
    }

    /// <summary>
    /// Records that the approved refund was paid out through the provider (PayFast merchant portal or
    /// bank), then removes what the payment bought when it is fully refunded.
    /// </summary>
    public async Task<RefundDto> ProcessRefundAsync(Guid actorId, Guid refundId, ProcessRefundRequest r, CancellationToken ct = default)
    {
        var strategy = db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = db.Database.IsRelational() ? await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, ct) : null;
            var refund = await db.Refunds.FirstOrDefaultAsync(x => x.Id == refundId, ct) ?? throw new NotFoundException("Refund not found.");
            if (refund.Status != RefundStatuses.Approved) throw new ValidationException("Only approved refunds can be marked as processed.");
            var payment = await db.Payments.FirstAsync(p => p.Id == refund.PaymentId, ct);
            var now = clock.GetUtcNow().UtcDateTime;
            refund.Status = RefundStatuses.Processed;
            refund.ProviderReference = r.ProviderReference.Trim();
            refund.ProcessedAt = now;

            var refunded = await db.Refunds.Where(x => x.PaymentId == payment.Id && x.Status == RefundStatuses.Processed && x.Id != refund.Id)
                .SumAsync(x => (decimal?)x.Amount, ct) ?? 0;
            if (refunded + refund.Amount >= payment.Amount)
            {
                payment.Status = PaymentStatus.Refunded;
                if (payment.Purpose == PaymentPurposes.BookPurchase && payment.UserId is { } uid && payment.BookId is { } bid)
                {
                    var ent = await db.BookEntitlements.FirstOrDefaultAsync(e => e.UserId == uid && e.BookId == bid && e.PaymentId == payment.Id, ct);
                    if (ent is not null) { ent.Status = EntitlementStatuses.Revoked; ent.RevokedAt = now; }
                }
                if (payment.SubscriptionId is { } sid)
                {
                    var sub = await db.Subscriptions.FirstOrDefaultAsync(s => s.Id == sid, ct);
                    if (sub is not null && sub.Status is SubscriptionStatus.Active or SubscriptionStatus.Trial)
                    {
                        sub.Status = SubscriptionStatus.Cancelled;
                        sub.CancelledAt = now;
                        sub.Notes = string.Join("\n", new[] { sub.Notes, $"Cancelled: payment {payment.Reference} refunded." }.Where(s => !string.IsNullOrWhiteSpace(s)));
                    }
                }
                foreach (var inv in await db.Invoices.Where(i => i.PaymentId == payment.Id).ToListAsync(ct)) inv.Status = InvoiceStatus.Refunded;
            }
            await db.SaveChangesAsync(ct);
            if (tx is not null) await tx.CommitAsync(ct);
        });
        var done = await db.Refunds.AsNoTracking().Include(x => x.Payment).FirstAsync(x => x.Id == refundId, ct);
        await audit.LogAsync("refund.processed", "refund", refundId.ToString(), $"{done.Payment.Reference} {done.Amount:0.00} provider ref {done.ProviderReference}", done.Payment.LibraryId, ct);
        if (done.Payment.UserId is { } payer)
            await notifications.NotifyAsync(payer, "Refund processed", $"{done.Currency} {done.Amount:0.00} has been refunded.", "/dashboard/reader/purchases", ct);
        return (await LoadRefundsAsync([refundId], ct))[refundId];
    }

    // ------------------------------------------------------------------ reports
    public async Task<BillingReportDto> ReportAsync(CancellationToken ct = default)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var since30 = now.AddDays(-30);
        var yearStart = new DateTime(now.Year, 1, 1, 0, 0, 0, DateTimeKind.Utc);
        var since12m = new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc).AddMonths(-11);
        var paid = db.Payments.AsNoTracking().Where(p => p.Status == PaymentStatus.Successful);

        var monthly = await paid.Where(p => p.PaidAt >= since12m)
            .Select(p => new { p.PaidAt, p.Purpose, p.Amount }).ToListAsync(ct);
        var series = Enumerable.Range(0, 12).Select(i => since12m.AddMonths(i)).Select(m => new RevenuePointDto(m.ToString("yyyy-MM"),
            monthly.Where(x => x.PaidAt!.Value.Year == m.Year && x.PaidAt.Value.Month == m.Month && x.Purpose == PaymentPurposes.BookPurchase).Sum(x => x.Amount),
            monthly.Where(x => x.PaidAt!.Value.Year == m.Year && x.PaidAt.Value.Month == m.Month && x.Purpose == PaymentPurposes.LibrarySubscription).Sum(x => x.Amount))).ToList();

        var invoices = await db.Invoices.AsNoTracking().Select(i => new { i.Status, i.Amount, i.DueDate }).ToListAsync(ct);
        var payments = await db.Payments.AsNoTracking().Select(p => new { p.Status, p.Amount, p.CreatedAt }).ToListAsync(ct);
        bool Outstanding(InvoiceStatus s) => s is InvoiceStatus.Pending or InvoiceStatus.Overdue;

        return new BillingReportDto(
            await paid.Where(p => p.PaidAt >= since30).SumAsync(p => (decimal?)p.Amount, ct) ?? 0,
            await paid.Where(p => p.PaidAt >= yearStart).SumAsync(p => (decimal?)p.Amount, ct) ?? 0,
            invoices.Where(i => Outstanding(i.Status)).Sum(i => i.Amount),
            invoices.Where(i => i.Status == InvoiceStatus.Overdue || (i.Status == InvoiceStatus.Pending && i.DueDate < now)).Sum(i => i.Amount),
            await db.Refunds.Where(x => x.Status == RefundStatuses.Processed).SumAsync(x => (decimal?)x.Amount, ct) ?? 0,
            payments.Count(p => p.Status == PaymentStatus.Successful && p.CreatedAt >= since30),
            payments.Count(p => p.Status == PaymentStatus.Failed && p.CreatedAt >= since30),
            series,
            invoices.GroupBy(i => i.Status).Select(g => new StatusCountDto(g.Key.ToString().ToLowerInvariant(), g.Count(), g.Sum(x => x.Amount))).OrderBy(x => x.Status).ToList(),
            payments.GroupBy(p => p.Status).Select(g => new StatusCountDto(g.Key.ToString().ToLowerInvariant(), g.Count(), g.Sum(x => x.Amount))).OrderBy(x => x.Status).ToList());
    }

    // ------------------------------------------------------------------ helpers
    private async Task<DateTime> NextPeriodStartAsync(Guid libraryId, Guid planId, CancellationToken ct)
    {
        var today = clock.GetUtcNow().UtcDateTime.Date;
        var end = await db.Subscriptions.AsNoTracking()
            .Where(s => s.LibraryId == libraryId && s.PlanId == planId && s.Status == SubscriptionStatus.Active && s.EndDate >= today)
            .MaxAsync(s => s.EndDate, ct);
        return end is { } e && e.Date > today ? e.Date : today;
    }

    internal async Task<Dictionary<Guid, InvoiceDto>> LoadInvoicesAsync(IReadOnlyCollection<Guid> ids, CancellationToken ct)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var rows = await db.Invoices.AsNoTracking().Where(i => ids.Contains(i.Id))
            .Select(i => new
            {
                i,
                Library = i.Library != null ? i.Library.Name : null,
                Email = i.User != null ? i.User.Email : null,
                Plan = db.Plans.Where(p => p.Id == i.PlanId).Select(p => p.Name).FirstOrDefault(),
            }).ToListAsync(ct);
        return rows.ToDictionary(x => x.i.Id, x => ToDto(x.i, x.Library, x.Email, x.Plan, now));
    }

    internal static InvoiceDto ToDto(Invoice i, string? library, string? email, string? plan, DateTime now) =>
        new(i.Id, i.InvoiceNumber, i.LibraryId, library, i.UserId, email, i.PlanId, plan, i.SubscriptionId, i.PaymentId, i.Description,
            i.Amount, i.Currency, i.Status.ToString().ToLowerInvariant(), i.PeriodStart, i.PeriodEnd, i.DueDate, i.PaidAt, i.Notes, i.CreatedAt,
            i.Status == InvoiceStatus.Overdue || (i.Status == InvoiceStatus.Pending && i.DueDate < now));

    private async Task<List<PaymentQueueItemDto>> LoadQueueAsync(IReadOnlyCollection<Guid> ids, Guid viewerId, CancellationToken ct)
    {
        var rows = await db.Payments.AsNoTracking().Where(p => ids.Contains(p.Id))
            .Select(p => new
            {
                Tx = new TransactionDto(p.Id, p.Reference, p.Purpose, p.Status.ToString().ToLower(), p.Amount, p.Currency, p.Provider,
                    p.ProviderPaymentId, p.FailureReason, p.UserId, p.User != null ? p.User.Email : null, p.LibraryId,
                    p.Library != null ? p.Library.Name : null, p.BookId, p.Book != null ? p.Book.Title : null, p.CreatedAt, p.PaidAt),
                p.ManualReference, p.Notes, p.RecordedBy,
                Recorder = db.Users.Where(u => u.Id == p.RecordedBy).Select(u => u.Email).FirstOrDefault(),
                Invoice = db.Invoices.Where(i => i.Id == p.InvoiceId).Select(i => i.InvoiceNumber).FirstOrDefault(),
                p.InvoiceId,
            }).ToListAsync(ct);
        return ids.Select(id => rows.First(r => r.Tx.Id == id)).Select(r => new PaymentQueueItemDto(r.Tx, r.ManualReference, r.Notes, r.Recorder,
            r.RecordedBy, r.Invoice, r.InvoiceId, r.Tx.Status == "pending" && r.RecordedBy != viewerId)).ToList();
    }

    private async Task<Dictionary<Guid, RefundDto>> LoadRefundsAsync(IReadOnlyCollection<Guid> ids, CancellationToken ct)
    {
        var rows = await db.Refunds.AsNoTracking().Where(x => ids.Contains(x.Id))
            .Select(x => new RefundDto(x.Id, x.PaymentId, x.Payment.Reference, x.Payment.Purpose, x.Payment.Amount, x.Amount, x.Currency, x.Reason, x.Status,
                db.Users.Where(u => u.Id == x.RequestedBy).Select(u => u.Email).FirstOrDefault(),
                db.Users.Where(u => u.Id == x.DecidedBy).Select(u => u.Email).FirstOrDefault(),
                x.DecidedAt, x.DecisionNotes, x.ProviderReference, x.ProcessedAt, x.CreatedAt,
                x.Payment.User != null ? x.Payment.User.Email : null, x.Payment.Library != null ? x.Payment.Library.Name : null))
            .ToListAsync(ct);
        return rows.ToDictionary(r => r.Id);
    }

    private async Task NotifyLibraryAdminsAsync(Guid libraryId, string title, string body, string link, CancellationToken ct)
    {
        var admins = await db.LibraryMembers.AsNoTracking()
            .Where(m => m.LibraryId == libraryId && m.Role == MemberRole.LibraryAdmin && m.Status == UserStatus.Active)
            .Select(m => m.UserId).ToListAsync(ct);
        foreach (var a in admins) await notifications.NotifyAsync(a, title, body, link, ct);
    }

    private static string Interval(BillingInterval i) => i switch
    {
        BillingInterval.Quarterly => "quarterly",
        BillingInterval.Yearly => "annual",
        BillingInterval.OneTime => "once-off",
        _ => "monthly",
    };

    private static DateTime Utc(DateTime d) => DateTime.SpecifyKind(d, DateTimeKind.Utc);
    internal static string NewInvoiceNumber(DateTime now) => $"INV-{now:yyyyMM}-{Convert.ToHexString(RandomNumberGenerator.GetBytes(3))}";
    internal static string NewPaymentReference() => "AMG-" + Convert.ToHexString(RandomNumberGenerator.GetBytes(8));
}

/// <summary>The one place that turns a verified payment into subscription time.</summary>
public static class SubscriptionLifecycle
{
    public static DateTime AddInterval(DateTime from, BillingInterval interval) => interval switch
    {
        BillingInterval.Monthly => from.AddMonths(1),
        BillingInterval.Quarterly => from.AddMonths(3),
        BillingInterval.Yearly => from.AddYears(1),
        _ => throw new ValidationException("Once-off plans cannot be used for subscriptions."),
    };

    /// <summary>
    /// Applies a successful payment for <paramref name="plan"/>: extends the current subscription when it
    /// is the same plan, converts a trial, or replaces a different plan (upgrade/downgrade). Marks the
    /// invoice paid (or creates a paid invoice as the receipt) and activates a pending library.
    /// </summary>
    public static async Task<Subscription> ApplyPaidPlanAsync(AppDbContext db, Guid libraryId, Plan plan, Payment payment, Invoice? invoice,
        DateTime now, CancellationToken ct)
    {
        var today = now.Date;
        var current = await db.Subscriptions
            .Where(s => s.LibraryId == libraryId && (s.Status == SubscriptionStatus.Active || s.Status == SubscriptionStatus.Trial
                                                     || s.Status == SubscriptionStatus.PastDue))
            .OrderByDescending(s => s.EndDate).FirstOrDefaultAsync(ct);

        Subscription sub;
        if (current is not null && current.PlanId == plan.Id && current.Status == SubscriptionStatus.Active)
        {
            var from = current.EndDate is { } end && end.Date >= today ? end.Date : today;
            current.EndDate = Utc(AddInterval(from, plan.BillingInterval));
            current.NextBillingDate = current.EndDate;
            sub = current;
        }
        else if (current is not null && current.Status is SubscriptionStatus.Trial or SubscriptionStatus.PastDue)
        {
            current.PlanId = plan.Id;
            current.Status = SubscriptionStatus.Active;
            current.StartDate = Utc(today);
            current.EndDate = Utc(AddInterval(today, plan.BillingInterval));
            current.NextBillingDate = current.EndDate;
            current.Provider = payment.Provider;
            sub = current;
        }
        else
        {
            if (current is not null) { current.Status = SubscriptionStatus.Cancelled; current.CancelledAt = now; current.Notes = $"Replaced by {plan.Name}."; }
            sub = new Subscription
            {
                Id = Guid.NewGuid(), LibraryId = libraryId, PlanId = plan.Id, Status = SubscriptionStatus.Active,
                StartDate = Utc(today), EndDate = Utc(AddInterval(today, plan.BillingInterval)), Provider = payment.Provider,
            };
            sub.NextBillingDate = sub.EndDate;
            db.Subscriptions.Add(sub);
        }
        payment.SubscriptionId = sub.Id;

        if (invoice is null)
        {
            invoice = new Invoice
            {
                LibraryId = libraryId, PlanId = plan.Id, InvoiceNumber = BillingService.NewInvoiceNumber(now), Amount = payment.Amount,
                Currency = payment.Currency, Description = $"{plan.Name} subscription", PeriodStart = sub.StartDate, PeriodEnd = sub.EndDate,
                DueDate = Utc(today),
            };
            db.Invoices.Add(invoice);
        }
        invoice.Status = InvoiceStatus.Paid;
        invoice.PaidAt = now;
        invoice.PaymentId = payment.Id;
        invoice.SubscriptionId = sub.Id;
        payment.InvoiceId = invoice.Id == Guid.Empty ? (invoice.Id = Guid.NewGuid()) : invoice.Id;

        var library = await db.Libraries.FirstAsync(l => l.Id == libraryId, ct);
        if (library.Status is LibraryStatus.Pending or LibraryStatus.Inactive) library.Status = LibraryStatus.Active;
        return sub;
    }

    private static DateTime Utc(DateTime d) => DateTime.SpecifyKind(d, DateTimeKind.Utc);
}
