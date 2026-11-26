using System.Net.Http.Json;
using Querylet.Api.IntegrationTests.Infrastructure;
using Querylet.Api.Modules.Shares.Features;

namespace Querylet.Api.IntegrationTests.Privacy;

/// <summary>
/// Runs the whole flow with recognisable values, then searches every log line written since the
/// test server started: no SQL text, title, collection name or share token may appear (NFR-002, SC-005).
/// </summary>
public sealed class NoSqlInLogsTests(QueryletApiFactory api) : IAsyncLifetime
{
    private const string Sql = "select canary_sql_7f3a from canary_table_7f3a";
    private const string Title = "Canary title 7f3a";
    private const string CollectionName = "Canary collection 7f3a";

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync() => await api.ResetAsync();

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task Full_flow_never_logs_sql_titles_names_or_tokens()
    {
        using var client = api.CreateApiClient(await api.AccountAsync());
        var collection = await (await client.PostAsJsonAsync("/api/collections", new { name = CollectionName }, Ct)).JsonAsync();
        var query = await client.SaveQueryAsync(Title, Sql, collection.GetProperty("id").GetGuid());
        await client.PutAsJsonAsync($"/api/queries/{query.Id}", new { title = Title + " v2", sql = Sql + " v2", dialect = "mysql", preferences = ApiCalls.DefaultPreferences, version = query.Version }, Ct);
        await client.PutAsJsonAsync($"/api/queries/{query.Id}", new { title = Title, sql = Sql, dialect = "mysql", preferences = ApiCalls.DefaultPreferences, version = query.Version }, Ct);
        await client.PostAsJsonAsync("/api/queries", ApiCalls.QueryBody(Title, Sql, dialect: "cobol"), Ct);
        var link = (await (await client.PostAsync($"/api/queries/{query.Id}/share", null, Ct)).Content.ReadFromJsonAsync<ShareLinkResponse>(Ct))!;
        using (var anonymous = api.CreateApiClient())
        {
            await anonymous.GetAsync($"/api/shares/{link.Token}", Ct);
        }

        await client.GetAsync("/api/queries", Ct);
        await client.DeleteAsync($"/api/queries/{query.Id}/share", Ct);
        await client.DeleteAsync($"/api/queries/{query.Id}", Ct);

        var logs = string.Join('\n', api.Logs.Entries);
        Assert.NotEmpty(api.Logs.Entries);
        Assert.Contains(query.Id.ToString(), logs, StringComparison.OrdinalIgnoreCase);
        foreach (var secret in new[] { "canary_sql_7f3a", "canary_table_7f3a", "Canary title 7f3a", CollectionName, link.Token })
        {
            Assert.DoesNotContain(secret, logs, StringComparison.Ordinal);
        }
    }
}
