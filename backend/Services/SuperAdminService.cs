using AmagosoDL.Api.Common;
using AmagosoDL.Api.Data;
using AmagosoDL.Api.Domain;
using AmagosoDL.Api.DTOs;
using AmagosoDL.Api.Integrations;
using Microsoft.EntityFrameworkCore;

namespace AmagosoDL.Api.Services;

public interface ISuperAdminService
{
    Task<AdminUserDto> CreateStaffAsync(Guid actorId, CreateStaffRequest request, CancellationToken ct = default);
    Task SetRoleAsync(Guid actorId, Guid userId, string role, CancellationToken ct = default);
    Task SetPermissionsAsync(Guid actorId, Guid userId, IReadOnlyList<string> permissions, CancellationToken ct = default);
    Task<IReadOnlyList<PlanDto>> PlansAsync(CancellationToken ct = default);
    Task<PlanDto> UpsertPlanAsync(Guid? id, UpsertPlanRequest request, CancellationToken ct = default);
    Task<IReadOnlyList<SettingDto>> SettingsAsync(CancellationToken ct = default);
    Task<SettingDto> UpsertSettingAsync(Guid actorId, string key, string jsonValue, CancellationToken ct = default);
}

public class SuperAdminService(AppDbContext db, ISupabaseAuthAdmin authAdmin, IAdminPlatformService platform, IAuditService audit) : ISuperAdminService
{
    private static readonly HashSet<string> AllowedSettingKeys =
        ["support_email", "support_phone", "reader_signed_url_seconds", "maintenance_message", "featured_collection_id", "library_trial_days"];

    public async Task<AdminUserDto> CreateStaffAsync(Guid actorId, CreateStaffRequest r, CancellationToken ct = default)
    {
        if (!RoleNames.TryParseApi(r.Role, out var role) || !role.IsStaff()) throw new ValidationException("Staff role must be AMAGOSO_STAFF or SUPER_ADMIN.");
        ValidatePermissions(r.Permissions);
        var email = r.Email.Trim().ToLowerInvariant();

        var user = await db.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == email, ct);
        if (user is null)
        {
            var authId = await authAdmin.InviteUserAsync(email, new Dictionary<string, string?> { ["first_name"] = r.FirstName, ["last_name"] = r.LastName }, ct);
            user = await db.Users.FirstOrDefaultAsync(u => u.Id == authId, ct);
            if (user is null)
            {
                user = new AppUser { Id = authId, Email = email };
                db.Users.Add(user);
            }
        }
        user.FirstName = r.FirstName.Trim();
        user.LastName = r.LastName?.Trim();
        user.Role = role;
        user.Status = UserStatus.Active;
        // Staff are not library members.
        db.LibraryMembers.RemoveRange(await db.LibraryMembers.Where(m => m.UserId == user.Id).ToListAsync(ct));
        await ReplacePermissionsAsync(actorId, user.Id, role == UserRole.SuperAdmin ? [] : r.Permissions ?? [], ct);
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("staff.created", "user", user.Id.ToString(), $"{email} as {role.ToApi()}", ct: ct);
        return await platform.GetUserAsync(user.Id, ct);
    }

    public async Task SetRoleAsync(Guid actorId, Guid userId, string roleName, CancellationToken ct = default)
    {
        if (!RoleNames.TryParseApi(roleName, out var role)) throw new ValidationException("Unknown role.");
        if (userId == actorId) throw new ValidationException("You cannot change your own role.");
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct) ?? throw new NotFoundException("User not found.");

        if (user.Role == UserRole.SuperAdmin && role != UserRole.SuperAdmin
            && await db.Users.CountAsync(u => u.Role == UserRole.SuperAdmin && u.Status == UserStatus.Active, ct) <= 1)
            throw new ValidationException("At least one active super administrator must remain.");
        if (role == UserRole.LibraryAdmin && !await db.LibraryMembers.AnyAsync(m => m.UserId == userId && m.Role == MemberRole.LibraryAdmin, ct))
            throw new ValidationException("Assign library administrators from the library's page so they are linked to a library.");

        var previous = user.Role;
        user.Role = role;
        if (!role.IsStaff()) db.StaffPermissions.RemoveRange(await db.StaffPermissions.Where(p => p.UserId == userId).ToListAsync(ct));
        if (role.IsStaff()) db.LibraryMembers.RemoveRange(await db.LibraryMembers.Where(m => m.UserId == userId).ToListAsync(ct));
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("user.role_changed", "user", userId.ToString(), $"{previous.ToApi()} -> {role.ToApi()}", ct: ct);
    }

    public async Task SetPermissionsAsync(Guid actorId, Guid userId, IReadOnlyList<string> permissions, CancellationToken ct = default)
    {
        ValidatePermissions(permissions);
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct) ?? throw new NotFoundException("User not found.");
        if (user.Role != UserRole.AmagosoStaff) throw new ValidationException("Permissions apply to Amagoso staff only (super administrators have all permissions).");
        await ReplacePermissionsAsync(actorId, userId, permissions, ct);
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("staff.permissions_changed", "user", userId.ToString(), string.Join(",", permissions), ct: ct);
    }

    private async Task ReplacePermissionsAsync(Guid actorId, Guid userId, IReadOnlyList<string> permissions, CancellationToken ct)
    {
        var existing = await db.StaffPermissions.Where(p => p.UserId == userId).ToListAsync(ct);
        var wanted = permissions.Distinct().ToHashSet();
        db.StaffPermissions.RemoveRange(existing.Where(p => !wanted.Contains(p.Permission)));
        foreach (var p in wanted.Except(existing.Select(e => e.Permission)))
            db.StaffPermissions.Add(new StaffPermission { UserId = userId, Permission = p, GrantedBy = actorId });
    }

    private static void ValidatePermissions(IReadOnlyList<string>? permissions)
    {
        var bad = (permissions ?? []).Where(p => !Permissions.All.Contains(p)).ToList();
        if (bad.Count > 0) throw new ValidationException($"Unknown permission(s): {string.Join(", ", bad)}");
    }

    public async Task<IReadOnlyList<PlanDto>> PlansAsync(CancellationToken ct = default) =>
        (await db.Plans.AsNoTracking().OrderBy(p => p.Type).ThenBy(p => p.Price).ToListAsync(ct)).Select(CatalogueService.ToPlanDto).ToList();

    public async Task<PlanDto> UpsertPlanAsync(Guid? id, UpsertPlanRequest r, CancellationToken ct = default)
    {
        var plan = id is { } pid ? await db.Plans.FirstOrDefaultAsync(p => p.Id == pid, ct) ?? throw new NotFoundException("Plan not found.") : new Plan();
        plan.Name = r.Name.Trim();
        plan.Description = r.Description?.Trim();
        plan.Type = Enum.Parse<PlanType>(r.Type, true);
        plan.Price = decimal.Round(r.Price, 2);
        plan.Currency = "ZAR";
        plan.BillingInterval = Enum.Parse<BillingInterval>(r.BillingInterval, true);
        plan.MaxUsers = r.MaxUsers;
        plan.IsActive = r.IsActive;
        if (id is null) db.Plans.Add(plan);
        await db.SaveChangesAsync(ct);
        await audit.LogAsync(id is null ? "plan.created" : "plan.updated", "plan", plan.Id.ToString(), $"{plan.Name} {plan.Price:0.00}/{plan.BillingInterval}", ct: ct);
        return CatalogueService.ToPlanDto(plan);
    }

    public async Task<IReadOnlyList<SettingDto>> SettingsAsync(CancellationToken ct = default) =>
        await db.PlatformSettings.AsNoTracking().OrderBy(s => s.Key).Select(s => new SettingDto(s.Key, s.Value, s.UpdatedAt)).ToListAsync(ct);

    public async Task<SettingDto> UpsertSettingAsync(Guid actorId, string key, string jsonValue, CancellationToken ct = default)
    {
        if (!AllowedSettingKeys.Contains(key)) throw new ValidationException($"Unknown setting. Allowed: {string.Join(", ", AllowedSettingKeys)}");
        try { using var _ = System.Text.Json.JsonDocument.Parse(jsonValue); }
        catch (System.Text.Json.JsonException) { throw new ValidationException("Setting value must be valid JSON (wrap text in quotes)."); }

        var s = await db.PlatformSettings.FirstOrDefaultAsync(x => x.Key == key, ct);
        if (s is null) { s = new PlatformSetting { Key = key }; db.PlatformSettings.Add(s); }
        s.Value = jsonValue;
        s.UpdatedBy = actorId;
        s.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        await audit.LogAsync("setting.updated", "platform_setting", key, jsonValue.Length > 200 ? jsonValue[..200] : jsonValue, ct: ct);
        return new SettingDto(s.Key, s.Value, s.UpdatedAt);
    }
}
