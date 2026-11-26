using System.Net.Http.Json;
using System.Text.Json;
using Querylet.Api.Modules.Queries.Features.Common;

namespace Querylet.Api.IntegrationTests.Infrastructure;

/// <summary>Small helpers for calling the API in tests.</summary>
public static class ApiCalls
{
    public static readonly PreferencesDto DefaultPreferences = new("upper", "2", 1, "before", true);

    public static object QueryBody(
        string title = "Orders",
        string sql = "select * from orders",
        string dialect = "postgresql",
        PreferencesDto? preferences = null,
        Guid? collectionId = null) =>
        new { title, sql, dialect, preferences = preferences ?? DefaultPreferences, collectionId };

    public static async Task<QueryResponse> SaveQueryAsync(this HttpClient client, string title = "Orders", string sql = "select * from orders", Guid? collectionId = null)
    {
        ArgumentNullException.ThrowIfNull(client);
        var response = await client.PostAsJsonAsync("/api/queries", QueryBody(title, sql, collectionId: collectionId));
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<QueryResponse>())!;
    }

    /// <summary>Reads a Problem Details response and returns its <c>code</c>.</summary>
    public static async Task<string?> ProblemCodeAsync(this HttpResponseMessage response)
    {
        ArgumentNullException.ThrowIfNull(response);
        var json = await response.Content.ReadAsStringAsync();
        if (string.IsNullOrEmpty(json))
        {
            return null;
        }

        using var document = JsonDocument.Parse(json);
        return document.RootElement.TryGetProperty("code", out var code) ? code.GetString() : null;
    }

    public static async Task<JsonElement> JsonAsync(this HttpResponseMessage response)
    {
        ArgumentNullException.ThrowIfNull(response);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).Clone();
    }
}
