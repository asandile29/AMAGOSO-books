using AmagosoDL.Api.Auth;
using AmagosoDL.Api.Common;
using AmagosoDL.Api.DTOs;
using AmagosoDL.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AmagosoDL.Api.Controllers;

/// <summary>
/// Library administration. The library is always the caller's own (resolved from their active
/// library_admin membership); no endpoint accepts a library id, so one library cannot reach another.
/// </summary>
[ApiController]
[Route("api/library-admin")]
[Authorize(Policy = Policies.LibraryAdmin)]
[Produces("application/json")]
public class LibraryAdminController(ILibraryAdminService service, IAppUserContext current) : ControllerBase
{
    private async Task<Guid> LibraryId(CancellationToken ct) => await current.GetAdministeredLibraryIdAsync(ct) ?? throw new ForbiddenException();

    [HttpGet("overview")]
    public async Task<ApiResponse<LibraryOverviewDto>> Overview(CancellationToken ct) => ApiResponse<LibraryOverviewDto>.Ok(await service.OverviewAsync(await LibraryId(ct), ct));

    [HttpGet("profile")]
    public async Task<ApiResponse<LibraryProfileDto>> Profile(CancellationToken ct) => ApiResponse<LibraryProfileDto>.Ok(await service.GetProfileAsync(await LibraryId(ct), ct));

    [HttpPut("profile")]
    public async Task<ApiResponse<LibraryProfileDto>> UpdateProfile(UpdateLibraryRequest request, CancellationToken ct)
        => ApiResponse<LibraryProfileDto>.Ok(await service.UpdateProfileAsync(await LibraryId(ct), request, ct), "Library details saved.");

    [HttpGet("members")]
    public async Task<ApiResponse<PagedResult<MemberDto>>> Members([FromQuery] string? search, [FromQuery] string? status, [FromQuery] int page = 1, [FromQuery] int pageSize = 25, CancellationToken ct = default)
        => ApiResponse<PagedResult<MemberDto>>.Ok(await service.MembersAsync(await LibraryId(ct), search, status, page, pageSize, ct));

    [HttpPost("members/invite")]
    public async Task<ApiResponse<InvitationDto>> Invite(InviteMemberRequest request, CancellationToken ct)
        => ApiResponse<InvitationDto>.Ok(await service.InviteAsync(await LibraryId(ct), current.UserId, request, ct),
            "Invitation sent. They join the library when they accept it.");

    [HttpGet("members/{membershipId:guid}")]
    public async Task<ApiResponse<MemberDetailDto>> Member(Guid membershipId, CancellationToken ct)
        => ApiResponse<MemberDetailDto>.Ok(await service.MemberAsync(await LibraryId(ct), membershipId, ct));

    [HttpPut("members/{membershipId:guid}")]
    public async Task<ApiResponse<MemberDetailDto>> UpdateMember(Guid membershipId, UpdateMemberRequest request, CancellationToken ct)
        => ApiResponse<MemberDetailDto>.Ok(await service.UpdateMemberAsync(await LibraryId(ct), membershipId, request, ct), "Member updated.");

    [HttpPost("invitations/{id:guid}/resend")]
    public async Task<ApiResponse<InvitationDto>> ResendInvitation(Guid id, CancellationToken ct)
        => ApiResponse<InvitationDto>.Ok(await service.ResendInvitationAsync(await LibraryId(ct), id, ct), "Invitation resent.");

    [HttpPut("members/{membershipId:guid}/status")]
    public async Task<ApiResponse<object>> SetStatus(Guid membershipId, SetStatusRequest request, CancellationToken ct)
    {
        await service.SetMemberStatusAsync(await LibraryId(ct), current.UserId, membershipId, request.Status, ct);
        return new ApiResponse<object>(true, "Member updated.", null);
    }

    [HttpDelete("members/{membershipId:guid}")]
    public async Task<ApiResponse<object>> Remove(Guid membershipId, CancellationToken ct)
    {
        await service.RemoveMemberAsync(await LibraryId(ct), current.UserId, membershipId, ct);
        return new ApiResponse<object>(true, "Member removed from the library. Their personal account is unchanged.", null);
    }

    [HttpGet("invitations")]
    public async Task<ApiResponse<IReadOnlyList<InvitationDto>>> Invitations(CancellationToken ct)
        => ApiResponse<IReadOnlyList<InvitationDto>>.Ok(await service.InvitationsAsync(await LibraryId(ct), ct));

    [HttpDelete("invitations/{id:guid}")]
    public async Task<ApiResponse<object>> RevokeInvitation(Guid id, CancellationToken ct)
    {
        await service.RevokeInvitationAsync(await LibraryId(ct), id, ct);
        return new ApiResponse<object>(true, "Invitation revoked.", null);
    }

    [HttpGet("subscription")]
    public async Task<ApiResponse<LibrarySubscriptionOverviewDto>> Subscription(CancellationToken ct)
        => ApiResponse<LibrarySubscriptionOverviewDto>.Ok(await service.SubscriptionAsync(await LibraryId(ct), ct));

    [HttpGet("activity")]
    public async Task<ApiResponse<PagedResult<ActivityDto>>> Activity([FromQuery] int page = 1, [FromQuery] int pageSize = 50, CancellationToken ct = default)
        => ApiResponse<PagedResult<ActivityDto>>.Ok(await service.ActivityAsync(await LibraryId(ct), page, pageSize, ct));

    [HttpGet("reports")]
    public async Task<ApiResponse<LibraryReportDto>> Reports(CancellationToken ct) => ApiResponse<LibraryReportDto>.Ok(await service.ReportAsync(await LibraryId(ct), ct));
}
