using AmagosoDL.Api.Auth;
using AmagosoDL.Api.Data;
using AmagosoDL.Api.Domain;
using AmagosoDL.Api.DTOs;
using Microsoft.EntityFrameworkCore;

namespace AmagosoDL.Api.Services;

public interface IAuditService
{
    Task LogAsync(string action, string? resourceType, string? resourceId, string? description, Guid? libraryId = null,
        CancellationToken ct = default, Guid? actorOverride = null);
}

/// <summary>Writes audit_logs rows in their own unit of work so a failed business save never loses the trail and vice versa.</summary>
public class AuditService(IDbContextFactory<AppDbContext> factory, IHttpContextAccessor http, ILogger<AuditService> logger) : IAuditService
{
    public async Task LogAsync(string action, string? resourceType, string? resourceId, string? description, Guid? libraryId = null,
        CancellationToken ct = default, Guid? actorOverride = null)
    {
        try
        {
            Guid? actor = actorOverride;
            if (actor is null && AppUserContext.TryGetUserId(http.HttpContext?.User, out var id)) actor = id;
            var ua = http.HttpContext?.Request.Headers.UserAgent.ToString();

            await using var db = await factory.CreateDbContextAsync(ct);
            db.AuditLogs.Add(new AuditLog
            {
                UserId = actor,
                LibraryId = libraryId,
                Action = action,
                ResourceType = resourceType,
                // resource_id is a uuid column; non-uuid identifiers (e.g. setting keys) go in the description.
                ResourceId = Guid.TryParse(resourceId, out var rid) ? rid : null,
                Description = Truncate(Guid.TryParse(resourceId, out _) || string.IsNullOrEmpty(resourceId) ? description : $"[{resourceId}] {description}", 1000),
                UserAgent = ua is { Length: > 300 } ? ua[..300] : ua,
            });
            await db.SaveChangesAsync(ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            // Auditing must never break the request; failures are still visible in logs.
            logger.LogError(ex, "Failed to write audit log {Action} {ResourceType}/{ResourceId}", action, resourceType, resourceId);
        }
    }

    private static string? Truncate(string? s, int max) => s is { Length: > 0 } && s.Length > max ? s[..max] : s;
}

public interface INotificationService
{
    Task NotifyAsync(Guid userId, string title, string? body, string? link, CancellationToken ct = default);
    Task<IReadOnlyList<NotificationDto>> ListAsync(Guid userId, CancellationToken ct = default);
    Task MarkReadAsync(Guid userId, Guid? notificationId, CancellationToken ct = default);
}

public class NotificationService(IDbContextFactory<AppDbContext> factory, ILogger<NotificationService> logger) : INotificationService
{
    public async Task NotifyAsync(Guid userId, string title, string? body, string? link, CancellationToken ct = default)
    {
        try
        {
            await using var db = await factory.CreateDbContextAsync(ct);
            db.Notifications.Add(new Notification { UserId = userId, Title = title, Body = body, Link = link });
            await db.SaveChangesAsync(ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogError(ex, "Failed to create notification for {UserId}", userId);
        }
    }

    public async Task<IReadOnlyList<NotificationDto>> ListAsync(Guid userId, CancellationToken ct = default)
    {
        await using var db = await factory.CreateDbContextAsync(ct);
        return await db.Notifications.AsNoTracking().Where(n => n.UserId == userId)
            .OrderByDescending(n => n.CreatedAt).Take(50)
            .Select(n => new NotificationDto(n.Id, n.Title, n.Body, n.Link, n.ReadAt, n.CreatedAt))
            .ToListAsync(ct);
    }

    public async Task MarkReadAsync(Guid userId, Guid? notificationId, CancellationToken ct = default)
    {
        await using var db = await factory.CreateDbContextAsync(ct);
        var q = db.Notifications.Where(n => n.UserId == userId && n.ReadAt == null);
        if (notificationId is { } id) q = q.Where(n => n.Id == id);
        foreach (var n in await q.ToListAsync(ct)) n.ReadAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
    }
}
