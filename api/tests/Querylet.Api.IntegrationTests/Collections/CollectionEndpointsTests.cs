using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Querylet.Api.IntegrationTests.Infrastructure;
using Querylet.Api.IntegrationTests.Security;
using Querylet.Api.Modules.Collections.Features;
using Querylet.Api.Modules.Queries.Features.Common;
using Querylet.Api.Modules.Queries.Features.ListQueries;
using Querylet.Api.Shared.Http;
using Querylet.Api.Shared.Paging;

namespace Querylet.Api.IntegrationTests.Collections;

/// <summary>Collections (US3, FR-030 to FR-035, FR-040).</summary>
public sealed class CollectionEndpointsTests(QueryletApiFactory api) : IAsyncLifetime
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync() => await api.ResetAsync();

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    private static async Task<CollectionResponse> CreateAsync(HttpClient client, string name)
    {
        var response = await client.PostAsJsonAsync("/api/collections", new { name }, Ct);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<CollectionResponse>(Ct))!;
    }

    private static Task<HttpResponseMessage> MoveAsync(HttpClient client, QueryResponse query, Guid? collectionId) =>
        client.PutAsJsonAsync($"/api/queries/{query.Id}/collection", new { collectionId, version = query.Version }, Ct);

    [Fact]
    public async Task Created_collection_appears_empty_in_the_list()
    {
        using var client = api.CreateApiClient(await api.AccountAsync());

        var created = await CreateAsync(client, "  Reports ");
        var list = await client.GetFromJsonAsync<CollectionListResponse>("/api/collections", Ct);

        Assert.Equal("Reports", created.Name);
        var item = Assert.Single(list!.Items);
        Assert.Equal((created.Id, "Reports", 0), (item.Id, item.Name, item.QueryCount));
    }

    [Fact]
    public async Task Name_is_unique_ignoring_case()
    {
        using var client = api.CreateApiClient(await api.AccountAsync());
        await CreateAsync(client, "Reports");

        var duplicate = await client.PostAsJsonAsync("/api/collections", new { name = "REPORTS" }, Ct);

        Assert.Equal(HttpStatusCode.Conflict, duplicate.StatusCode);
        Assert.Equal("collection-name-taken", await duplicate.ProblemCodeAsync());
    }

    [Fact]
    public async Task Different_accounts_may_use_the_same_name()
    {
        using var ada = api.CreateApiClient(await api.AccountAsync("Ada"));
        using var grace = api.CreateApiClient(await api.AccountAsync("Grace"));

        await CreateAsync(ada, "Reports");
        await CreateAsync(grace, "Reports");
    }

    [Fact]
    public async Task Put_move_and_take_out_a_query()
    {
        using var client = api.CreateApiClient(await api.AccountAsync());
        var reports = await CreateAsync(client, "Reports");
        var archive = await CreateAsync(client, "Archive");
        var query = await client.SaveQueryAsync();

        var placed = (await (await MoveAsync(client, query, reports.Id)).Content.ReadFromJsonAsync<QueryResponse>(Ct))!;
        Assert.Equal(reports.Id, placed.CollectionId);

        var moved = (await (await MoveAsync(client, placed, archive.Id)).Content.ReadFromJsonAsync<QueryResponse>(Ct))!;
        Assert.Equal(archive.Id, moved.CollectionId);
        var inReports = await client.GetFromJsonAsync<Page<QuerySummaryResponse>>($"/api/queries?collection={reports.Id}", Ct);
        Assert.Empty(inReports!.Items);

        var removed = (await (await MoveAsync(client, moved, null)).Content.ReadFromJsonAsync<QueryResponse>(Ct))!;
        Assert.Null(removed.CollectionId);
        var withoutCollection = await client.GetFromJsonAsync<Page<QuerySummaryResponse>>("/api/queries?collection=none", Ct);
        Assert.Equal(query.Id, Assert.Single(withoutCollection!.Items).Id);
    }

    [Fact]
    public async Task List_filters_by_collection_and_counts_queries()
    {
        using var client = api.CreateApiClient(await api.AccountAsync());
        var reports = await CreateAsync(client, "Reports");
        var inside = await client.SaveQueryAsync(title: "Inside", collectionId: reports.Id);
        await client.SaveQueryAsync(title: "Outside");

        var filtered = await client.GetFromJsonAsync<Page<QuerySummaryResponse>>($"/api/queries?collection={reports.Id}", Ct);
        var none = await client.GetFromJsonAsync<Page<QuerySummaryResponse>>("/api/queries?collection=none", Ct);
        var all = await client.GetFromJsonAsync<Page<QuerySummaryResponse>>("/api/queries", Ct);
        var collections = await client.GetFromJsonAsync<CollectionListResponse>("/api/collections", Ct);

        Assert.Equal(inside.Id, Assert.Single(filtered!.Items).Id);
        Assert.Equal("Outside", Assert.Single(none!.Items).Title);
        Assert.Equal(2, all!.Items.Count);
        Assert.Equal(1, Assert.Single(collections!.Items).QueryCount);
    }

    [Fact]
    public async Task Rename_keeps_the_queries()
    {
        using var client = api.CreateApiClient(await api.AccountAsync());
        var reports = await CreateAsync(client, "Reports");
        await client.SaveQueryAsync(collectionId: reports.Id);

        var response = await client.PutAsJsonAsync($"/api/collections/{reports.Id}", new { name = "Monthly", version = reports.Version }, Ct);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var renamed = (await response.Content.ReadFromJsonAsync<CollectionResponse>(Ct))!;
        Assert.Equal(("Monthly", 1), (renamed.Name, renamed.QueryCount));
    }

    [Fact]
    public async Task Rename_to_an_existing_name_or_with_an_old_version_is_409()
    {
        using var client = api.CreateApiClient(await api.AccountAsync());
        var reports = await CreateAsync(client, "Reports");
        await CreateAsync(client, "Archive");

        var taken = await client.PutAsJsonAsync($"/api/collections/{reports.Id}", new { name = "archive", version = reports.Version }, Ct);
        await client.PutAsJsonAsync($"/api/collections/{reports.Id}", new { name = "First", version = reports.Version }, Ct);
        var stale = await client.PutAsJsonAsync($"/api/collections/{reports.Id}", new { name = "Second", version = reports.Version }, Ct);

        Assert.Equal("collection-name-taken", await taken.ProblemCodeAsync());
        Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);
        Assert.Equal("version-conflict", await stale.ProblemCodeAsync());
    }

    [Fact]
    public async Task Renaming_to_the_same_name_with_different_case_is_allowed()
    {
        using var client = api.CreateApiClient(await api.AccountAsync());
        var reports = await CreateAsync(client, "reports");

        var response = await client.PutAsJsonAsync($"/api/collections/{reports.Id}", new { name = "Reports", version = reports.Version }, Ct);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Deleting_a_collection_keeps_its_queries_without_collection()
    {
        using var client = api.CreateApiClient(await api.AccountAsync());
        var reports = await CreateAsync(client, "Reports");
        var query = await client.SaveQueryAsync(collectionId: reports.Id);

        var response = await client.DeleteAsync($"/api/collections/{reports.Id}", Ct);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var kept = await client.GetFromJsonAsync<QueryResponse>($"/api/queries/{query.Id}", Ct);
        Assert.Null(kept!.CollectionId);
        Assert.Empty((await client.GetFromJsonAsync<CollectionListResponse>("/api/collections", Ct))!.Items);
    }

    [Fact]
    public async Task Collection_limit_is_enforced_with_a_clear_message()
    {
        await using var limited = api.WithWebHostBuilder(b => b.UseSetting("Querylet:Limits:MaxCollectionsPerAccount", "1"));
        using var client = limited.CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });
        client.DefaultRequestHeaders.Add(ClientHeaderFilter.HeaderName, ClientHeaderFilter.HeaderValue);
        client.DefaultRequestHeaders.Add(TestAuthHandler.AccountHeader, (await api.AccountAsync()).ToString());

        await CreateAsync(client, "One");
        var second = await client.PostAsJsonAsync("/api/collections", new { name = "Two" }, Ct);

        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
        Assert.Equal("collection-limit-reached", await second.ProblemCodeAsync());
    }

    [Fact]
    public async Task Another_accounts_collection_is_not_found_everywhere()
    {
        using var owner = api.CreateApiClient(await api.AccountAsync("Owner"));
        var reports = await CreateAsync(owner, "Reports");
        using var intruder = api.CreateApiClient(await api.AccountAsync("Intruder"));
        var intrudersQuery = await intruder.SaveQueryAsync();

        var rename = await intruder.PutAsJsonAsync($"/api/collections/{reports.Id}", new { name = "Hacked", version = reports.Version }, Ct);
        var delete = await intruder.DeleteAsync($"/api/collections/{reports.Id}", Ct);
        var list = await intruder.GetAsync($"/api/queries?collection={reports.Id}", Ct);
        var move = await MoveAsync(intruder, intrudersQuery, reports.Id);
        var save = await intruder.PostAsJsonAsync("/api/queries", ApiCalls.QueryBody(collectionId: reports.Id), Ct);
        var collections = await intruder.GetFromJsonAsync<CollectionListResponse>("/api/collections", Ct);

        foreach (var response in new[] { rename, delete, list, move, save })
        {
            Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
            Assert.Equal("collection-not-found", await response.ProblemCodeAsync());
        }

        Assert.Empty(collections!.Items);
        var ownerList = await owner.GetFromJsonAsync<CollectionListResponse>("/api/collections", Ct);
        Assert.Equal("Reports", Assert.Single(ownerList!.Items).Name);
    }

    [Fact]
    public async Task Moving_another_accounts_query_is_not_found()
    {
        using var owner = api.CreateApiClient(await api.AccountAsync("Owner"));
        var query = await owner.SaveQueryAsync();
        using var intruder = api.CreateApiClient(await api.AccountAsync("Intruder"));

        var response = await OwnershipTests.SendAsync(intruder, "PUT", $"/api/queries/{query.Id}/collection", query.Version);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("query-not-found", await response.ProblemCodeAsync());
    }
}
