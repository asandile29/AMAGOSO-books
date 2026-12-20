using System.Globalization;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using AmagosoDL.Api.Common;
using Microsoft.Extensions.Options;

namespace AmagosoDL.Api.Integrations;

public class PaymentOptions
{
    /// <summary>"PayFast" or "Dev". Dev is refused outside the Development environment.</summary>
    public string Provider { get; set; } = "PayFast";
    /// <summary>Public URL of the SPA, used for return/cancel redirects.</summary>
    public string FrontendBaseUrl { get; set; } = "http://localhost:5173";
    /// <summary>Public URL of this API, used for the server-to-server notify (ITN) callback.</summary>
    public string ApiBaseUrl { get; set; } = "http://localhost:5000";
    public PayFastOptions PayFast { get; set; } = new();
}

public class PayFastOptions
{
    public bool Sandbox { get; set; } = true;
    public string? MerchantId { get; set; }
    public string? MerchantKey { get; set; }
    public string? Passphrase { get; set; }
    /// <summary>Skip the source-IP check (only for local tunnelling during development).</summary>
    public bool SkipIpCheck { get; set; }

    public string ProcessUrl => Sandbox ? "https://sandbox.payfast.co.za/eng/process" : "https://www.payfast.co.za/eng/process";
    public string ValidateUrl => Sandbox ? "https://sandbox.payfast.co.za/eng/query/validate" : "https://www.payfast.co.za/eng/query/validate";
    public bool IsConfigured => !string.IsNullOrWhiteSpace(MerchantId) && !string.IsNullOrWhiteSpace(MerchantKey);
}

public sealed record CheckoutRequest(string Reference, decimal Amount, string Currency, string ItemName, string BuyerEmail, string? BuyerName, string ReturnPath);

/// <summary>What the browser needs to continue: either POST <see cref="Fields"/> to <see cref="Action"/>, or navigate to <see cref="RedirectUrl"/>.</summary>
public sealed record CheckoutSession(string Provider, string Reference, string Method, string Action, IReadOnlyDictionary<string, string> Fields, string? RedirectUrl);

public enum GatewayOutcome { Successful, Failed, Cancelled, Pending }

/// <summary>A notification the gateway has proven authentic (signature, origin and amount checked).</summary>
public sealed record VerifiedNotification(string Reference, string ProviderPaymentId, decimal Amount, GatewayOutcome Outcome, string? Reason);

public interface IPaymentGateway
{
    string Name { get; }
    CheckoutSession CreateCheckout(CheckoutRequest request);
    /// <summary>Verifies a raw provider callback. Returns null if it is not authentic.</summary>
    Task<VerifiedNotification?> VerifyNotificationAsync(IReadOnlyList<KeyValuePair<string, string>> form, IPAddress? remoteIp, Func<string, decimal?> expectedAmount, CancellationToken ct);
}

public class PayFastGateway(HttpClient http, IOptions<PaymentOptions> options, ILogger<PayFastGateway> logger) : IPaymentGateway
{
    private readonly PaymentOptions _o = options.Value;
    public string Name => "payfast";

    private static readonly string[] ValidHosts = ["www.payfast.co.za", "sandbox.payfast.co.za", "w1w.payfast.co.za", "w2w.payfast.co.za"];

    public CheckoutSession CreateCheckout(CheckoutRequest r)
    {
        var pf = _o.PayFast;
        if (!pf.IsConfigured) throw new ServiceUnavailableException("Online payments are not configured yet. Please try again later.");
        if (!string.Equals(r.Currency, "ZAR", StringComparison.OrdinalIgnoreCase)) throw new ValidationException("PayFast only accepts ZAR.");

        var front = _o.FrontendBaseUrl.TrimEnd('/');
        // Field order matters for the signature (PayFast documentation order).
        var fields = new List<KeyValuePair<string, string>>
        {
            new("merchant_id", pf.MerchantId!),
            new("merchant_key", pf.MerchantKey!),
            new("return_url", $"{front}{r.ReturnPath}?reference={Uri.EscapeDataString(r.Reference)}&status=return"),
            new("cancel_url", $"{front}{r.ReturnPath}?reference={Uri.EscapeDataString(r.Reference)}&status=cancelled"),
            new("notify_url", $"{_o.ApiBaseUrl.TrimEnd('/')}/api/payments/payfast/notify"),
        };
        if (!string.IsNullOrWhiteSpace(r.BuyerName)) fields.Add(new("name_first", Truncate(r.BuyerName, 100)));
        fields.Add(new("email_address", r.BuyerEmail));
        fields.Add(new("m_payment_id", r.Reference));
        fields.Add(new("amount", r.Amount.ToString("0.00", CultureInfo.InvariantCulture)));
        fields.Add(new("item_name", Truncate(r.ItemName, 100)));

        var signature = Sign(fields, pf.Passphrase);
        var dict = fields.ToDictionary(k => k.Key, v => v.Value);
        dict["signature"] = signature;
        return new CheckoutSession(Name, r.Reference, "POST", pf.ProcessUrl, dict, null);
    }

    public async Task<VerifiedNotification?> VerifyNotificationAsync(IReadOnlyList<KeyValuePair<string, string>> form, IPAddress? remoteIp,
        Func<string, decimal?> expectedAmount, CancellationToken ct)
    {
        var pf = _o.PayFast;
        string? Get(string key) => form.FirstOrDefault(kv => kv.Key == key).Value;

        // 1. Signature over all received fields except "signature", in the order received.
        var received = Get("signature");
        var unsigned = form.Where(kv => kv.Key != "signature").ToList();
        if (received is null || !CryptographicOperations.FixedTimeEquals(
                Encoding.ASCII.GetBytes(Sign(unsigned, pf.Passphrase)), Encoding.ASCII.GetBytes(received)))
        {
            logger.LogWarning("PayFast ITN rejected: bad signature");
            return null;
        }

        // 2. Merchant id matches ours.
        if (Get("merchant_id") != pf.MerchantId)
        {
            logger.LogWarning("PayFast ITN rejected: merchant mismatch");
            return null;
        }

        // 3. Originates from PayFast.
        if (!pf.SkipIpCheck && !await IsPayFastAddressAsync(remoteIp, ct))
        {
            logger.LogWarning("PayFast ITN rejected: source {Ip} is not a PayFast host", remoteIp);
            return null;
        }

        // 4. Amount matches what we charged.
        var reference = Get("m_payment_id") ?? string.Empty;
        if (!decimal.TryParse(Get("amount_gross"), NumberStyles.Number, CultureInfo.InvariantCulture, out var gross)
            || expectedAmount(reference) is not { } expected || Math.Abs(expected - gross) > 0.01m)
        {
            logger.LogWarning("PayFast ITN rejected: amount mismatch for {Reference}", reference);
            return null;
        }

        // 5. Server-to-server confirmation.
        var payload = string.Join('&', unsigned.Select(kv => $"{kv.Key}={PfEncode(kv.Value)}"));
        using var res = await http.PostAsync(pf.ValidateUrl, new StringContent(payload, Encoding.UTF8, "application/x-www-form-urlencoded"), ct);
        var body = (await res.Content.ReadAsStringAsync(ct)).Trim();
        if (!res.IsSuccessStatusCode || !body.Equals("VALID", StringComparison.OrdinalIgnoreCase))
        {
            logger.LogWarning("PayFast ITN rejected: validate endpoint returned {Body}", body);
            return null;
        }

        var outcome = Get("payment_status") switch
        {
            "COMPLETE" => GatewayOutcome.Successful,
            "FAILED" => GatewayOutcome.Failed,
            "CANCELLED" => GatewayOutcome.Cancelled,
            _ => GatewayOutcome.Pending,
        };
        return new VerifiedNotification(reference, Get("pf_payment_id") ?? string.Empty, gross, outcome, Get("payment_status"));
    }

    private static async Task<bool> IsPayFastAddressAsync(IPAddress? ip, CancellationToken ct)
    {
        if (ip is null) return false;
        if (ip.IsIPv4MappedToIPv6) ip = ip.MapToIPv4();
        foreach (var host in ValidHosts)
        {
            try
            {
                var addresses = await Dns.GetHostAddressesAsync(host, ct);
                if (addresses.Any(a => a.Equals(ip))) return true;
            }
            catch (System.Net.Sockets.SocketException) { /* try next host */ }
        }
        return false;
    }

    /// <summary>PayFast signature: MD5 of url-encoded "key=value" pairs joined by '&amp;', plus the passphrase.</summary>
    public static string Sign(IEnumerable<KeyValuePair<string, string>> fields, string? passphrase)
    {
        var parts = fields.Where(kv => !string.IsNullOrEmpty(kv.Value)).Select(kv => $"{kv.Key}={PfEncode(kv.Value.Trim())}").ToList();
        if (!string.IsNullOrWhiteSpace(passphrase)) parts.Add($"passphrase={PfEncode(passphrase.Trim())}");
        var hash = MD5.HashData(Encoding.UTF8.GetBytes(string.Join('&', parts)));
        return Convert.ToHexString(hash).ToLowerInvariant();
    }

    /// <summary>PHP urlencode(): keeps A-Z a-z 0-9 - _ . ; space becomes '+'; everything else %XX (uppercase), per UTF-8 byte.</summary>
    public static string PfEncode(string value)
    {
        var sb = new StringBuilder(value.Length * 2);
        foreach (var b in Encoding.UTF8.GetBytes(value))
        {
            var c = (char)b;
            if (c is >= 'A' and <= 'Z' or >= 'a' and <= 'z' or >= '0' and <= '9' or '-' or '_' or '.') sb.Append(c);
            else if (c == ' ') sb.Append('+');
            else sb.Append('%').Append(b.ToString("X2", CultureInfo.InvariantCulture));
        }
        return sb.ToString();
    }

    private static string Truncate(string s, int max) => s.Length <= max ? s : s[..max];
}

/// <summary>
/// Development-only gateway: the SPA shows a test checkout page that calls
/// POST /api/payments/dev/complete, which runs the same server-side completion path.
/// Program.cs refuses to start with this provider outside Development.
/// </summary>
public class DevPaymentGateway(IOptions<PaymentOptions> options) : IPaymentGateway
{
    public string Name => "dev";

    public CheckoutSession CreateCheckout(CheckoutRequest r)
    {
        var url = $"{options.Value.FrontendBaseUrl.TrimEnd('/')}/checkout/dev?reference={Uri.EscapeDataString(r.Reference)}&return={Uri.EscapeDataString(r.ReturnPath)}";
        return new CheckoutSession(Name, r.Reference, "REDIRECT", url, new Dictionary<string, string>(), url);
    }

    public Task<VerifiedNotification?> VerifyNotificationAsync(IReadOnlyList<KeyValuePair<string, string>> form, IPAddress? remoteIp,
        Func<string, decimal?> expectedAmount, CancellationToken ct) => Task.FromResult<VerifiedNotification?>(null);
}
