using AmagosoDL.Api.Auth;
using AmagosoDL.Api.Common;
using AmagosoDL.Api.DTOs;
using AmagosoDL.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AmagosoDL.Api.Controllers;

/// <summary>The signed-in user's own data. Every query is scoped to the token's user id.</summary>
[ApiController]
[Route("api/me")]
[Authorize]
[Produces("application/json")]
public class MeController(IReaderService reader, INotificationService notifications, IInvitationService invitations, IAppUserContext current) : ControllerBase
{
    [HttpGet]
    [AllowWithoutMfa] // the app needs the role to know whether to ask for the authenticator code
    public async Task<ApiResponse<MeDto>> Get(CancellationToken ct)
        => ApiResponse<MeDto>.Ok(await reader.GetMeAsync(current.UserId, await current.GetPermissionsAsync(ct), await current.GetAdministeredLibraryIdAsync(ct), ct));

    [HttpPut("profile")]
    public async Task<ApiResponse<MeDto>> UpdateProfile(UpdateProfileRequest request, CancellationToken ct)
    {
        await reader.UpdateProfileAsync(current.UserId, request, ct);
        return await Get(ct) with { Message = "Profile updated." };
    }

    [HttpGet("library")]
    public async Task<ApiResponse<IReadOnlyList<MyBookDto>>> Library(CancellationToken ct) => ApiResponse<IReadOnlyList<MyBookDto>>.Ok(await reader.MyBooksAsync(current.UserId, ct));

    [HttpGet("purchases")]
    public async Task<ApiResponse<IReadOnlyList<PurchaseDto>>> Purchases(CancellationToken ct) => ApiResponse<IReadOnlyList<PurchaseDto>>.Ok(await reader.PurchasesAsync(current.UserId, ct));

    [HttpGet("history")]
    public async Task<ApiResponse<IReadOnlyList<HistoryDto>>> History(CancellationToken ct) => ApiResponse<IReadOnlyList<HistoryDto>>.Ok(await reader.HistoryAsync(current.UserId, ct));

    [HttpGet("bookmarks")]
    public async Task<ApiResponse<IReadOnlyList<BookmarkDto>>> Bookmarks([FromQuery] Guid? bookId, CancellationToken ct)
        => ApiResponse<IReadOnlyList<BookmarkDto>>.Ok(await reader.BookmarksAsync(current.UserId, bookId, ct));

    [HttpDelete("bookmarks/{id:guid}")]
    public async Task<ApiResponse<object>> DeleteBookmark(Guid id, CancellationToken ct)
    {
        await reader.DeleteBookmarkAsync(current.UserId, id, ct);
        return new ApiResponse<object>(true, "Bookmark removed.", null);
    }

    [HttpGet("receipts")]
    public async Task<ApiResponse<IReadOnlyList<ReceiptDto>>> Receipts(CancellationToken ct) => ApiResponse<IReadOnlyList<ReceiptDto>>.Ok(await reader.ReceiptsAsync(current.UserId, ct));

    [HttpGet("receipts/{paymentId:guid}")]
    public async Task<ApiResponse<ReceiptDto>> Receipt(Guid paymentId, CancellationToken ct) => ApiResponse<ReceiptDto>.Ok(await reader.ReceiptAsync(current.UserId, paymentId, ct));

    [HttpGet("recommendations")]
    public async Task<ApiResponse<IReadOnlyList<BookSummaryDto>>> Recommendations([FromQuery] int take = 8, CancellationToken ct = default)
        => ApiResponse<IReadOnlyList<BookSummaryDto>>.Ok(await reader.RecommendationsAsync(current.UserId, take, ct));

    [HttpGet("invitations")]
    public async Task<ApiResponse<IReadOnlyList<MyInvitationDto>>> Invitations(CancellationToken ct)
        => ApiResponse<IReadOnlyList<MyInvitationDto>>.Ok(await invitations.ForUserAsync(current.UserId, ct));

    [HttpPost("invitations/{id:guid}/accept")]
    public async Task<ApiResponse<object>> Accept(Guid id, CancellationToken ct)
    {
        await invitations.AcceptAsync(current.UserId, id, ct);
        return new ApiResponse<object>(true, "Invitation accepted.", null);
    }

    [HttpPost("invitations/{id:guid}/decline")]
    public async Task<ApiResponse<object>> Decline(Guid id, CancellationToken ct)
    {
        await invitations.DeclineAsync(current.UserId, id, ct);
        return new ApiResponse<object>(true, "Invitation declined.", null);
    }

    [HttpGet("notifications")]
    public async Task<ApiResponse<IReadOnlyList<NotificationDto>>> Notifications(CancellationToken ct)
        => ApiResponse<IReadOnlyList<NotificationDto>>.Ok(await notifications.ListAsync(current.UserId, ct));

    [HttpPost("notifications/read")]
    public async Task<ApiResponse<object>> MarkRead([FromQuery] Guid? id, CancellationToken ct)
    {
        await notifications.MarkReadAsync(current.UserId, id, ct);
        return new ApiResponse<object>(true, null, null);
    }
}

/// <summary>Protected reading. Content is only ever delivered as a short-lived signed URL after the central access check.</summary>
[ApiController]
[Route("api/reader/{bookId:guid}")]
[Authorize]
[Produces("application/json")]
public class ReaderController(IReaderService reader, IAppUserContext current) : ControllerBase
{
    [HttpPost("open")]
    public async Task<ApiResponse<ReadSessionDto>> Open(Guid bookId, CancellationToken ct)
        => ApiResponse<ReadSessionDto>.Ok(await reader.OpenAsync(current.UserId, bookId, ct));

    [HttpGet("progress")]
    public async Task<ApiResponse<ProgressDto?>> Progress(Guid bookId, CancellationToken ct)
        => ApiResponse<ProgressDto?>.Ok(await reader.GetProgressAsync(current.UserId, bookId, ct));

    [HttpPut("progress")]
    public async Task<ApiResponse<ProgressDto>> SaveProgress(Guid bookId, SaveProgressRequest request, CancellationToken ct)
        => ApiResponse<ProgressDto>.Ok(await reader.SaveProgressAsync(current.UserId, bookId, request, ct));

    [HttpPost("bookmarks")]
    public async Task<ApiResponse<BookmarkDto>> AddBookmark(Guid bookId, CreateBookmarkRequest request, CancellationToken ct)
        => ApiResponse<BookmarkDto>.Ok(await reader.AddBookmarkAsync(current.UserId, bookId, request, ct), "Bookmark saved.");
}
