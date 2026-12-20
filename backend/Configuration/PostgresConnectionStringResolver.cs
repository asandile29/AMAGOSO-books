using System.Globalization;
using Npgsql;

namespace AmagosoDL.Api.Configuration;

public static class PostgresConnectionStringResolver
{
    public static (string ConnectionString, string Source) Resolve(IConfiguration configuration)
    {
        var configuredConnectionString = configuration.GetConnectionString("DefaultConnection");
        if (!string.IsNullOrWhiteSpace(configuredConnectionString))
        {
            return Validate(configuredConnectionString, "ConnectionStrings:DefaultConnection");
        }

        var databaseUrl = configuration["DATABASE_URL"];
        if (!string.IsNullOrWhiteSpace(databaseUrl))
        {
            return Validate(NormalizeDatabaseUrl(databaseUrl), "DATABASE_URL");
        }

        var supabaseDatabaseSection = configuration.GetSection("SupabaseDatabase");
        var builtConnectionString = BuildFromSection(supabaseDatabaseSection);
        if (!string.IsNullOrWhiteSpace(builtConnectionString))
        {
            return Validate(builtConnectionString, "SupabaseDatabase");
        }

        throw new InvalidOperationException(
            "No PostgreSQL connection details were configured. Set ConnectionStrings:DefaultConnection, DATABASE_URL, or SupabaseDatabase settings.");
    }

    private static string? BuildFromSection(IConfigurationSection section)
    {
        var host = section["Host"];
        var username = section["Username"];
        var password = section["Password"];

        if (string.IsNullOrWhiteSpace(host) || string.IsNullOrWhiteSpace(username) || string.IsNullOrWhiteSpace(password))
        {
            return null;
        }

        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = host,
            Port = ParsePort(section["Port"]),
            Database = section["Database"] ?? "postgres",
            Username = username,
            Password = password,
            SslMode = ParseSslMode(section["SslMode"]),
        };

        return builder.ConnectionString;
    }

    private static (string ConnectionString, string Source) Validate(string connectionString, string source)
    {
        var builder = new NpgsqlConnectionStringBuilder(connectionString);

        if (string.IsNullOrWhiteSpace(builder.Host))
        {
            throw new InvalidOperationException($"{source} must include a PostgreSQL host.");
        }

        if (string.IsNullOrWhiteSpace(builder.Database))
        {
            throw new InvalidOperationException($"{source} must include a PostgreSQL database name.");
        }

        if (string.IsNullOrWhiteSpace(builder.Username))
        {
            throw new InvalidOperationException($"{source} must include a PostgreSQL username.");
        }

        if (string.IsNullOrWhiteSpace(builder.Password))
        {
            throw new InvalidOperationException($"{source} must include a PostgreSQL password.");
        }

        ValidateSupabaseShape(builder, source);
        return (builder.ConnectionString, source);
    }

    private static void ValidateSupabaseShape(NpgsqlConnectionStringBuilder builder, string source)
    {
        var host = builder.Host;
        var username = builder.Username;

        if (string.IsNullOrWhiteSpace(host) || string.IsNullOrWhiteSpace(username))
        {
            return;
        }

        if (!host.EndsWith(".supabase.co", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        var isDirectSupabaseHost = host.StartsWith("db.", StringComparison.OrdinalIgnoreCase);
        var looksLikeEmailUsername = username.Contains('@', StringComparison.Ordinal);

        if (isDirectSupabaseHost && looksLikeEmailUsername)
        {
            throw new InvalidOperationException(
                $"{source} uses a Supabase direct database host but the username looks like an email address. Use the PostgreSQL database username from Supabase database settings, not your Supabase login email.");
        }
    }

    private static string NormalizeDatabaseUrl(string databaseUrl)
    {
        if (!databaseUrl.Contains("://", StringComparison.Ordinal))
        {
            return databaseUrl;
        }

        if (!Uri.TryCreate(databaseUrl, UriKind.Absolute, out var uri))
        {
            throw new InvalidOperationException("DATABASE_URL is not a valid absolute URI.");
        }

        if (!string.Equals(uri.Scheme, "postgres", StringComparison.OrdinalIgnoreCase)
            && !string.Equals(uri.Scheme, "postgresql", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("DATABASE_URL must use the postgres or postgresql scheme.");
        }

        var userInfo = uri.UserInfo.Split(':', 2);
        if (userInfo.Length != 2 || string.IsNullOrWhiteSpace(userInfo[0]) || string.IsNullOrWhiteSpace(userInfo[1]))
        {
            throw new InvalidOperationException("DATABASE_URL must include both username and password.");
        }

        var query = ParseQuery(uri.Query);
        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.IsDefaultPort ? 5432 : uri.Port,
            Database = uri.AbsolutePath.Trim('/'),
            Username = Uri.UnescapeDataString(userInfo[0]),
            Password = Uri.UnescapeDataString(userInfo[1]),
            SslMode = ParseSslMode(GetQueryValue(query, "sslmode") ?? GetQueryValue(query, "ssl mode")),
        };

        return builder.ConnectionString;
    }

    private static Dictionary<string, string> ParseQuery(string queryString)
    {
        var result = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        var trimmed = queryString.TrimStart('?');

        if (string.IsNullOrWhiteSpace(trimmed))
        {
            return result;
        }

        foreach (var pair in trimmed.Split('&', StringSplitOptions.RemoveEmptyEntries))
        {
            var parts = pair.Split('=', 2);
            var key = Uri.UnescapeDataString(parts[0]).Replace("_", string.Empty, StringComparison.Ordinal).Replace(" ", string.Empty, StringComparison.Ordinal);
            var value = parts.Length == 2 ? Uri.UnescapeDataString(parts[1]) : string.Empty;
            result[key] = value;
        }

        return result;
    }

    private static string? GetQueryValue(IReadOnlyDictionary<string, string> queryValues, string key)
    {
        var normalizedKey = key.Replace("_", string.Empty, StringComparison.Ordinal).Replace(" ", string.Empty, StringComparison.Ordinal);
        return queryValues.TryGetValue(normalizedKey, out var value) ? value : null;
    }

    private static int ParsePort(string? port)
    {
        if (string.IsNullOrWhiteSpace(port))
        {
            return 5432;
        }

        if (int.TryParse(port, NumberStyles.Integer, CultureInfo.InvariantCulture, out var parsedPort))
        {
            return parsedPort;
        }

        throw new InvalidOperationException("SupabaseDatabase:Port must be a valid integer.");
    }

    private static SslMode ParseSslMode(string? sslMode)
    {
        if (string.IsNullOrWhiteSpace(sslMode))
        {
            return SslMode.Require;
        }

        if (Enum.TryParse<SslMode>(sslMode, ignoreCase: true, out var parsedSslMode))
        {
            return parsedSslMode;
        }

        throw new InvalidOperationException("The configured SSL mode is not valid for Npgsql.");
    }

}