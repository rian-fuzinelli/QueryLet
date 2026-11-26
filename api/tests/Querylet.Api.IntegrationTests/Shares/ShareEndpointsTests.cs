using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Querylet.Api.IntegrationTests.Infrastructure;
using Querylet.Api.IntegrationTests.Security;
using Querylet.Api.Modules.Queries.Features.Common;
using Querylet.Api.Modules.Shares.Features;

namespace Querylet.Api.IntegrationTests.Shares;

/// <summary>Share links (US2, FR-020 to FR-026, NFR-006).</summary>
public sealed class ShareEndpointsTests(QueryletApiFactory api) : IAsyncLifetime
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync() => await api.ResetAsync();

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    private async Task<(HttpClient Owner, QueryResponse Query)> OwnerWithQueryAsync(string title = "Monthly orders", string sql = "select * from orders")
    {
        var owner = api.CreateApiClient(await api.AccountAsync("Ada Lovelace", "ada@example.com"));
        return (owner, await owner.SaveQueryAsync(title, sql));
    }

    private static async Task<ShareLinkResponse> ShareAsync(HttpClient owner, Guid queryId)
    {
        var response = await owner.PostAsync($"/api/queries/{queryId}/share", null, Ct);
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<ShareLinkResponse>(Ct))!;
    }

    [Fact]
    public async Task Creating_a_link_returns_a_public_unguessable_url()
    {
        var (owner, query) = await OwnerWithQueryAsync();
        using var ownerClient = owner;

        var response = await owner.PostAsync($"/api/queries/{query.Id}/share", null, Ct);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var link = (await response.Content.ReadFromJsonAsync<ShareLinkResponse>(Ct))!;
        Assert.Matches("^[A-Za-z0-9_-]{43}$", link.Token);
        Assert.Equal(new Uri($"{QueryletApiFactory.AppOrigin}/s/{link.Token}"), link.Url);
    }

    [Fact]
    public async Task Asking_again_returns_the_same_link()
    {
        var (owner, query) = await OwnerWithQueryAsync();
        using var ownerClient = owner;
        var first = await ShareAsync(owner, query.Id);

        var again = await owner.PostAsync($"/api/queries/{query.Id}/share", null, Ct);

        Assert.Equal(HttpStatusCode.OK, again.StatusCode);
        Assert.Equal(first.Token, (await again.Content.ReadFromJsonAsync<ShareLinkResponse>(Ct))!.Token);
    }

    [Fact]
    public async Task Concurrent_requests_get_one_link()
    {
        var (owner, query) = await OwnerWithQueryAsync();
        using var ownerClient = owner;

        var responses = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => owner.PostAsync($"/api/queries/{query.Id}/share", null, Ct)));

        var tokens = await Task.WhenAll(responses.Select(async r => (await r.Content.ReadFromJsonAsync<ShareLinkResponse>(Ct))!.Token));
        Assert.Single(tokens.Distinct());
        Assert.Single(responses, r => r.StatusCode == HttpStatusCode.Created);
    }

    [Fact]
    public async Task Anyone_opens_the_latest_version_without_private_data()
    {
        var (owner, query) = await OwnerWithQueryAsync();
        using var ownerClient = owner;
        var link = await ShareAsync(owner, query.Id);
        await owner.PutAsJsonAsync($"/api/queries/{query.Id}", new { title = "Edited", sql = "select 2", dialect = "mysql", preferences = ApiCalls.DefaultPreferences, version = query.Version }, Ct);
        using var anonymous = api.CreateApiClient();

        var response = await anonymous.GetAsync($"/api/shares/{link.Token}", Ct);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync(Ct);
        var json = await response.JsonAsync();
        Assert.Equal("Edited", json.GetProperty("title").GetString());
        Assert.Equal("select 2", json.GetProperty("sql").GetString());
        Assert.Equal("mysql", json.GetProperty("dialect").GetString());
        Assert.Equal("Ada Lovelace", json.GetProperty("ownerDisplayName").GetString());
        Assert.DoesNotContain("ada@example.com", body, StringComparison.Ordinal);
        Assert.DoesNotContain(query.Id.ToString(), body, StringComparison.OrdinalIgnoreCase);
        Assert.False(json.TryGetProperty("id", out _));
    }

    [Fact]
    public async Task Unknown_link_is_404_and_revoked_link_is_410()
    {
        var (owner, query) = await OwnerWithQueryAsync();
        using var ownerClient = owner;
        var link = await ShareAsync(owner, query.Id);
        using var anonymous = api.CreateApiClient();

        var unknown = await anonymous.GetAsync($"/api/shares/{new string('A', 43)}", Ct);
        var malformed = await anonymous.GetAsync("/api/shares/short", Ct);
        Assert.Equal(HttpStatusCode.NoContent, (await owner.DeleteAsync($"/api/queries/{query.Id}/share", Ct)).StatusCode);
        var revoked = await anonymous.GetAsync($"/api/shares/{link.Token}", Ct);

        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
        Assert.Equal("share-not-found", await unknown.ProblemCodeAsync());
        Assert.Equal(HttpStatusCode.NotFound, malformed.StatusCode);
        Assert.Equal(HttpStatusCode.Gone, revoked.StatusCode);
        Assert.Equal("share-gone", await revoked.ProblemCodeAsync());
    }

    [Fact]
    public async Task Sharing_after_revoking_gives_a_new_link_and_the_old_one_stays_gone()
    {
        var (owner, query) = await OwnerWithQueryAsync();
        using var ownerClient = owner;
        var old = await ShareAsync(owner, query.Id);
        await owner.DeleteAsync($"/api/queries/{query.Id}/share", Ct);

        var fresh = await ShareAsync(owner, query.Id);

        Assert.NotEqual(old.Token, fresh.Token);
        using var anonymous = api.CreateApiClient();
        Assert.Equal(HttpStatusCode.Gone, (await anonymous.GetAsync($"/api/shares/{old.Token}", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await anonymous.GetAsync($"/api/shares/{fresh.Token}", Ct)).StatusCode);
    }

    [Fact]
    public async Task Deleting_the_query_makes_its_link_410()
    {
        var (owner, query) = await OwnerWithQueryAsync();
        using var ownerClient = owner;
        var link = await ShareAsync(owner, query.Id);

        Assert.Equal(HttpStatusCode.NoContent, (await owner.DeleteAsync($"/api/queries/{query.Id}", Ct)).StatusCode);

        using var anonymous = api.CreateApiClient();
        Assert.Equal(HttpStatusCode.Gone, (await anonymous.GetAsync($"/api/shares/{link.Token}", Ct)).StatusCode);
    }

    [Fact]
    public async Task Owner_sees_the_active_link_and_whether_a_query_has_one()
    {
        var (owner, query) = await OwnerWithQueryAsync();
        using var ownerClient = owner;
        Assert.Equal("share-not-found", await (await owner.GetAsync($"/api/queries/{query.Id}/share", Ct)).ProblemCodeAsync());
        var link = await ShareAsync(owner, query.Id);

        var active = await owner.GetFromJsonAsync<ShareLinkResponse>($"/api/queries/{query.Id}/share", Ct);
        var opened = await owner.GetFromJsonAsync<QueryResponse>($"/api/queries/{query.Id}", Ct);
        var listed = await (await owner.GetAsync("/api/queries", Ct)).JsonAsync();

        Assert.Equal(link.Token, active!.Token);
        Assert.True(opened!.HasActiveShare);
        Assert.True(listed.GetProperty("items")[0].GetProperty("hasActiveShare").GetBoolean());
    }

    [Fact]
    public async Task Revoking_without_an_active_link_is_404()
    {
        var (owner, query) = await OwnerWithQueryAsync();
        using var ownerClient = owner;

        var response = await owner.DeleteAsync($"/api/queries/{query.Id}/share", Ct);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("share-not-found", await response.ProblemCodeAsync());
    }

    [Theory]
    [InlineData("POST")]
    [InlineData("PUT")]
    [InlineData("DELETE")]
    public async Task The_public_link_is_read_only(string method)
    {
        var (owner, query) = await OwnerWithQueryAsync();
        using var ownerClient = owner;
        var link = await ShareAsync(owner, query.Id);
        using var anonymous = api.CreateApiClient();

        var response = await anonymous.SendAsync(new HttpRequestMessage(new HttpMethod(method), $"/api/shares/{link.Token}"), Ct);

        Assert.Equal(HttpStatusCode.MethodNotAllowed, response.StatusCode);
        var stored = await owner.GetFromJsonAsync<QueryResponse>($"/api/queries/{query.Id}", Ct);
        Assert.Equal("Monthly orders", stored!.Title);
    }

    public static TheoryData<string> ShareRoutes => new() { "GET", "POST", "DELETE" };

    [Theory]
    [MemberData(nameof(ShareRoutes))]
    public async Task Another_account_cannot_touch_my_link(string method)
    {
        var (owner, query) = await OwnerWithQueryAsync();
        using var ownerClient = owner;
        var link = await ShareAsync(owner, query.Id);
        using var intruder = api.CreateApiClient(await api.AccountAsync("Intruder"));

        var response = await OwnershipTests.SendAsync(intruder, method, $"/api/queries/{query.Id}/share", query.Version);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("query-not-found", await response.ProblemCodeAsync());
        var active = await owner.GetFromJsonAsync<ShareLinkResponse>($"/api/queries/{query.Id}/share", Ct);
        Assert.Equal(link.Token, active!.Token);
    }

    [Fact]
    public async Task Public_link_answers_429_after_the_limit()
    {
        await using var isolated = api.WithWebHostBuilder(_ => { });
        using var client = isolated.CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });

        HttpResponseMessage? last = null;
        for (var i = 0; i < 61; i++)
        {
            last = await client.GetAsync($"/api/shares/{new string('A', 43)}", Ct);
        }

        Assert.Equal(HttpStatusCode.TooManyRequests, last!.StatusCode);
        Assert.Equal("rate-limited", await last.ProblemCodeAsync());
    }
}
