using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using AmagosoDL.Api.Models;
using Microsoft.IdentityModel.Tokens;

namespace AmagosoDL.Api.Security;

public interface IJwtTokenFactory
{
    string CreateToken(AccountUser user);
}

public class JwtTokenFactory : IJwtTokenFactory
{
    private readonly IConfiguration _config;

    public JwtTokenFactory(IConfiguration config)
    {
        _config = config;
    }

    public string CreateToken(AccountUser user)
    {
        var key = _config["Jwt:Key"] ?? throw new InvalidOperationException("Jwt:Key is missing.");
        var issuer = _config["Jwt:Issuer"] ?? "amagoso.co.za";
        var audience = _config["Jwt:Audience"] ?? "amagoso-users";
        var expiryHours = int.TryParse(_config["Jwt:ExpiryHours"], out var hours) ? hours : 24;

        var signingKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key));
        var creds = new SigningCredentials(signingKey, SecurityAlgorithms.HmacSha256);

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new(JwtRegisteredClaimNames.Email, user.Email),
            new(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new(ClaimTypes.Name, user.FullName),
            new(ClaimTypes.Role, user.Role),
        };

        if (user.OrganisationId.HasValue)
        {
            claims.Add(new Claim("org_id", user.OrganisationId.Value.ToString()));
        }

        var token = new JwtSecurityToken(
            issuer: issuer,
            audience: audience,
            claims: claims,
            expires: DateTime.UtcNow.AddHours(expiryHours),
            signingCredentials: creds);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
