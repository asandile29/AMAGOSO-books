using System.ComponentModel.DataAnnotations;
using System.Net;
using System.Net.Http.Json;
using System.Reflection;
using System.Text.Json;
using AmagosoDL.Api.Domain;

namespace AmagosoDL.Api.Tests;

public class DtoValidationTests : IClassFixture<ApiFactory>
{
    private readonly ApiFactory _api;
    public DtoValidationTests(ApiFactory api) => _api = api;

    /// <summary>
    /// MVC throws at runtime (HTTP 500) when a positional record declares validation attributes on the
    /// generated property instead of the constructor parameter. Guard every request DTO.
    /// </summary>
    [Fact]
    public void Record_dtos_declare_validation_on_constructor_parameters()
    {
        var offenders = typeof(Program).Assembly.GetTypes()
            .Where(t => t.Namespace == "AmagosoDL.Api.DTOs" && t.GetMethod("<Clone>$") is not null)
            .SelectMany(t => t.GetProperties().Where(p => p.GetCustomAttributes<ValidationAttribute>(false).Any()).Select(p => $"{t.Name}.{p.Name}"))
            .ToList();
        Assert.Empty(offenders);
    }

    [Fact]
    public async Task Invalid_input_returns_400_with_the_api_envelope()
    {
        var sa = new AppUser { Id = Guid.NewGuid(), Email = $"{Guid.NewGuid():N}@example.test", Role = UserRole.SuperAdmin, Status = UserStatus.Active };
        _api.Seed(db => db.Users.Add(sa));

        var r = await _api.ClientFor(sa.Id).PutAsJsonAsync($"/api/super-admin/users/{Guid.NewGuid()}/role", new { role = "GOD_MODE" });

        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        var body = await r.Content.ReadFromJsonAsync<JsonElement>();
        Assert.False(body.GetProperty("success").GetBoolean());
        Assert.Equal("VALIDATION_FAILED", body.GetProperty("code").GetString());
    }
}
