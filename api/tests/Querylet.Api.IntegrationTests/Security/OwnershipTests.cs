using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Querylet.Api.IntegrationTests.Infrastructure;
using Querylet.Api.Modules.Queries.Domain;

namespace Querylet.Api.IntegrationTests.Security;

/// <summary>
/// Account B cannot read, change or discover account A's data (NFR-004, SC-002). Each route answers 404,
/// exactly as for something that does not exist, and nothing of A's changes.
/// </summary>
public sealed class OwnershipTests(QueryletApiFactory api) : IAsyncLifetime
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync() => await api.ResetAsync();

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    public static TheoryData<string, string> QueryRoutes => new()
    {
        { "GET", "/api/queries/{query}" },
        { "PUT", "/api/queries/{query}" },
        { "DELETE", "/api/queries/{query}" },
    };

    [Theory]
    [MemberData(nameof(QueryRoutes))]
    public async Task Another_accounts_query_is_not_found(string method, string route)
    {
        var owner = await api.AccountAsync("Owner");
        using var ownerClient = api.CreateApiClient(owner);
        var saved = await ownerClient.SaveQueryAsync(title: "Private", sql: "select secret");
        using var intruder = api.CreateApiClient(await api.AccountAsync("Intruder"));

        var response = await SendAsync(intruder, method, route.Replace("{query}", saved.Id.ToString(), StringComparison.Ordinal), saved.Version);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("query-not-found", await response.ProblemCodeAsync());
        var stored = await api.WithDbAsync(db => db.Set<SavedQuery>().AsNoTracking().SingleAsync(q => q.Id == saved.Id));
        Assert.Equal(("Private", "select secret"), (stored.Title, stored.Sql));
    }

    [Fact]
    public async Task Listing_never_shows_another_accounts_queries()
    {
        using var owner = api.CreateApiClient(await api.AccountAsync("Owner"));
        await owner.SaveQueryAsync(title: "Private");
        using var intruder = api.CreateApiClient(await api.AccountAsync("Intruder"));

        var json = await (await intruder.GetAsync("/api/queries", Ct)).JsonAsync();

        Assert.Equal(0, json.GetProperty("items").GetArrayLength());
    }

    internal static Task<HttpResponseMessage> SendAsync(HttpClient client, string method, string path, long version) => method switch
    {
        "GET" => client.GetAsync(path, Ct),
        "DELETE" => client.DeleteAsync(path, Ct),
        "POST" => client.PostAsync(path, null, Ct),
        "PUT" when path.EndsWith("/collection", StringComparison.Ordinal) => client.PutAsJsonAsync(path, new { collectionId = (Guid?)null, version }, Ct),
        "PUT" => client.PutAsJsonAsync(path, new { title = "Hacked", sql = "drop table x", dialect = "postgresql", preferences = ApiCalls.DefaultPreferences, version }, Ct),
        _ => throw new ArgumentOutOfRangeException(nameof(method)),
    };
}
