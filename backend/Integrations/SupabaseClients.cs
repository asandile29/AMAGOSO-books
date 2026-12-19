using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using AmagosoDL.Api.Common;

namespace AmagosoDL.Api.Integrations;

public class SupabaseOptions
{
    /// <summary>https://&lt;project-ref&gt;.supabase.co</summary>
    public string Url { get; set; } = string.Empty;
    /// <summary>Secret (service-role) API key. Server-side only — never sent to the browser.</summary>
    public string? SecretKey { get; set; }
    public string BookFilesBucket { get; set; } = "book-files";
    public string BookCoversBucket { get; set; } = "book-covers";
    public int SignedUrlSeconds { get; set; } = 300;
    /// <summary>Where Supabase sends invited users after they set a password.</summary>
    public string? SiteUrl { get; set; }

    public bool HasSecretKey => !string.IsNullOrWhiteSpace(SecretKey) && !string.IsNullOrWhiteSpace(Url);
}

public interface IStorageService
{
    Task<string> CreateSignedUrlAsync(string objectPath, CancellationToken ct = default);
    Task UploadBookFileAsync(string objectPath, Stream content, string contentType, CancellationToken ct = default);
    /// <summary>Uploads to the public covers bucket and returns the public URL.</summary>
    Task<string> UploadCoverAsync(string objectPath, Stream content, string contentType, CancellationToken ct = default);
}

public interface ISupabaseAuthAdmin
{
    /// <summary>Invites a user by email (creates the auth user if needed) and returns their auth id.</summary>
    Task<Guid> InviteUserAsync(string email, IDictionary<string, string?> metadata, CancellationToken ct = default);
    Task<Guid?> FindUserIdByEmailAsync(string email, CancellationToken ct = default);
    Task SetBannedAsync(Guid userId, bool banned, CancellationToken ct = default);
}

/// <summary>Thin REST clients for Supabase Storage and Auth admin, authenticated with the secret key.</summary>
public class SupabaseHttp(HttpClient http, Microsoft.Extensions.Options.IOptions<SupabaseOptions> options, ILogger<SupabaseHttp> logger)
    : IStorageService, ISupabaseAuthAdmin
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull };
    private readonly SupabaseOptions _o = options.Value;

    private HttpRequestMessage Request(HttpMethod method, string path)
    {
        if (!_o.HasSecretKey)
            throw new ServiceUnavailableException("File storage and account administration are not configured on the server (Supabase:SecretKey).");
        var req = new HttpRequestMessage(method, _o.Url.TrimEnd('/') + path);
        req.Headers.Add("apikey", _o.SecretKey);
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _o.SecretKey);
        return req;
    }

    private static string EscapePath(string objectPath) =>
        string.Join('/', objectPath.Split('/', StringSplitOptions.RemoveEmptyEntries).Select(Uri.EscapeDataString));

    public async Task<string> CreateSignedUrlAsync(string objectPath, CancellationToken ct = default)
    {
        using var req = Request(HttpMethod.Post, $"/storage/v1/object/sign/{_o.BookFilesBucket}/{EscapePath(objectPath)}");
        req.Content = JsonContent.Create(new { expiresIn = _o.SignedUrlSeconds });
        using var res = await http.SendAsync(req, ct);
        if (res.StatusCode is HttpStatusCode.NotFound or HttpStatusCode.BadRequest)
            throw new NotFoundException("The book file is missing from storage. Please contact support.");
        await EnsureOk(res, "create signed URL", ct);
        var body = await res.Content.ReadFromJsonAsync<SignResponse>(Json, ct);
        var signed = body?.SignedURL ?? body?.SignedUrl ?? throw new ServiceUnavailableException("Storage returned no signed URL.");
        return _o.Url.TrimEnd('/') + "/storage/v1" + (signed.StartsWith('/') ? signed : "/" + signed);
    }

    public async Task UploadBookFileAsync(string objectPath, Stream content, string contentType, CancellationToken ct = default)
        => await Upload(_o.BookFilesBucket, objectPath, content, contentType, ct);

    public async Task<string> UploadCoverAsync(string objectPath, Stream content, string contentType, CancellationToken ct = default)
    {
        await Upload(_o.BookCoversBucket, objectPath, content, contentType, ct);
        return $"{_o.Url.TrimEnd('/')}/storage/v1/object/public/{_o.BookCoversBucket}/{EscapePath(objectPath)}";
    }

    private async Task Upload(string bucket, string objectPath, Stream content, string contentType, CancellationToken ct)
    {
        using var req = Request(HttpMethod.Post, $"/storage/v1/object/{bucket}/{EscapePath(objectPath)}");
        req.Headers.Add("x-upsert", "true");
        req.Content = new StreamContent(content);
        req.Content.Headers.ContentType = new MediaTypeHeaderValue(contentType);
        using var res = await http.SendAsync(req, ct);
        await EnsureOk(res, $"upload to {bucket}", ct);
    }

    public async Task<Guid> InviteUserAsync(string email, IDictionary<string, string?> metadata, CancellationToken ct = default)
    {
        var redirect = string.IsNullOrWhiteSpace(_o.SiteUrl) ? "" : "?redirect_to=" + Uri.EscapeDataString(_o.SiteUrl.TrimEnd('/') + "/reset-password");
        using var req = Request(HttpMethod.Post, "/auth/v1/invite" + redirect);
        req.Content = JsonContent.Create(new { email, data = metadata }, options: Json);
        using var res = await http.SendAsync(req, ct);
        if (res.StatusCode == HttpStatusCode.UnprocessableEntity || res.StatusCode == HttpStatusCode.BadRequest)
        {
            // Already registered: use the existing account.
            var existing = await FindUserIdByEmailAsync(email, ct);
            if (existing is { } id) return id;
        }
        await EnsureOk(res, "invite user", ct);
        var user = await res.Content.ReadFromJsonAsync<AuthUser>(Json, ct);
        return user?.Id ?? throw new ServiceUnavailableException("Supabase did not return the invited user.");
    }

    public async Task<Guid?> FindUserIdByEmailAsync(string email, CancellationToken ct = default)
    {
        // The admin list endpoint is paginated; page through until found (fine for admin-volume operations).
        for (var page = 1; page <= 50; page++)
        {
            using var req = Request(HttpMethod.Get, $"/auth/v1/admin/users?page={page}&per_page=200");
            using var res = await http.SendAsync(req, ct);
            await EnsureOk(res, "list users", ct);
            var body = await res.Content.ReadFromJsonAsync<AuthUserList>(Json, ct);
            var users = body?.Users ?? [];
            var match = users.FirstOrDefault(u => string.Equals(u.Email, email, StringComparison.OrdinalIgnoreCase));
            if (match is not null) return match.Id;
            if (users.Count < 200) return null;
        }
        return null;
    }

    public async Task SetBannedAsync(Guid userId, bool banned, CancellationToken ct = default)
    {
        using var req = Request(HttpMethod.Put, $"/auth/v1/admin/users/{userId}");
        req.Content = JsonContent.Create(new { ban_duration = banned ? "876000h" : "none" });
        using var res = await http.SendAsync(req, ct);
        await EnsureOk(res, "update user ban", ct);
    }

    private async Task EnsureOk(HttpResponseMessage res, string operation, CancellationToken ct)
    {
        if (res.IsSuccessStatusCode) return;
        var body = await res.Content.ReadAsStringAsync(ct);
        logger.LogError("Supabase {Operation} failed: {Status} {Body}", operation, (int)res.StatusCode, body.Length > 500 ? body[..500] : body);
        throw new ServiceUnavailableException($"Could not {operation}. Please try again.");
    }

    private sealed record SignResponse(string? SignedURL, string? SignedUrl);
    private sealed record AuthUser(Guid Id, string? Email);
    private sealed record AuthUserList(List<AuthUser> Users);
}
