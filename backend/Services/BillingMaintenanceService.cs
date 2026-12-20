using AmagosoDL.Api.Data;
using AmagosoDL.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace AmagosoDL.Api.Services;

/// <summary>
/// Hourly housekeeping that keeps stored statuses in line with dates. Access decisions never depend
/// on it (BookAccessService always checks the dates itself); it keeps dashboards and lists honest:
///   * unpaid invoices past their due date  → overdue
///   * active subscriptions past their end   → past_due (renewal invoice outstanding) or expired
///   * trials past their end, or past_due for more than 30 days → expired
/// </summary>
public class BillingMaintenanceService(IServiceScopeFactory scopes, TimeProvider clock, ILogger<BillingMaintenanceService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromHours(1));
        do
        {
            try { await RunOnceAsync(stoppingToken); }
            catch (Exception ex) when (ex is not OperationCanceledException) { logger.LogError(ex, "Billing maintenance failed"); }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    public async Task RunOnceAsync(CancellationToken ct)
    {
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var audit = scope.ServiceProvider.GetRequiredService<IAuditService>();
        var now = clock.GetUtcNow().UtcDateTime;
        var today = now.Date;

        var overdue = await db.Invoices.Where(i => i.Status == InvoiceStatus.Pending && i.DueDate < now).ToListAsync(ct);
        foreach (var i in overdue) i.Status = InvoiceStatus.Overdue;

        var lapsed = await db.Subscriptions.Where(s => s.LibraryId != null && s.EndDate < today &&
            (s.Status == SubscriptionStatus.Active || s.Status == SubscriptionStatus.Trial || s.Status == SubscriptionStatus.PastDue)).ToListAsync(ct);
        var withOutstanding = await db.Invoices.Where(i => i.LibraryId != null && (i.Status == InvoiceStatus.Pending || i.Status == InvoiceStatus.Overdue))
            .Select(i => i.LibraryId!.Value).Distinct().ToListAsync(ct);
        foreach (var s in lapsed)
        {
            s.Status = s.Status switch
            {
                SubscriptionStatus.Active when withOutstanding.Contains(s.LibraryId!.Value) => SubscriptionStatus.PastDue,
                SubscriptionStatus.PastDue when s.EndDate >= today.AddDays(-30) => SubscriptionStatus.PastDue,
                _ => SubscriptionStatus.Expired,
            };
        }

        if (db.ChangeTracker.HasChanges())
        {
            await db.SaveChangesAsync(ct);
            await audit.LogAsync("billing.maintenance", null, null, $"{overdue.Count} invoice(s) overdue, {lapsed.Count} subscription(s) lapsed", ct: ct,
                actorOverride: null);
        }
    }
}
