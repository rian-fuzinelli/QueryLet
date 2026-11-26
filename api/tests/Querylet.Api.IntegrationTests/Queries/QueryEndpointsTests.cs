using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Querylet.Api.IntegrationTests.Infrastructure;
using Querylet.Api.Modules.Queries.Features.Common;
using Querylet.Api.Modules.Queries.Features.GetQuery;
using Querylet.Api.Modules.Queries.Features.ListQueries;
using Querylet.Api.Shared.Http;
using Querylet.Api.Shared.Paging;

namespace Querylet.Api.IntegrationTests.Queries;

/// <summary>Save, open, list, update and delete queries (US1, FR-010 to FR-017, FR-040).</summary>
public sealed class QueryEndpointsTests(QueryletApiFactory api) : IAsyncLifetime
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    public async ValueTask InitializeAsync() => await api.ResetAsync();

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task Saves_all_fields()
    {
        using var client = api.CreateApiClient(await api.AccountAsync());
        var preferences = new PreferencesDto("lower", "tab", 2, "after", false);

        var response = await client.PostAsJsonAsync("/api/queries", ApiCalls.QueryBody("  Monthly report ", "select 1", "tsql", preferences), Ct);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var query = (await response.Content.ReadFromJsonAsync<QueryResponse>(Ct))!;
        Assert.Equal($"/api/queries/{query.Id}", response.Headers.Location!.ToString());
        Assert.Equal("Monthly report", query.Title);
        Assert.Equal("tsql", query.Dialect);
        Assert.Equal(preferences, query.Preferences);
        Assert.False(query.HasActiveShare);
        Assert.Null(query.CollectionId);
        Assert.Equal(api.Clock.GetUtcNow(), query.CreatedAt);
        Assert.True(query.Version > 0);
    }

    [Theory]
    [InlineData("select 'ação' from tabela -- comentário")]
    [InlineData("select '🚀 emoji 👩‍💻'")]
    [InlineData("select 1\r\nfrom t\n\twhere a = 1\r\n")]
    [InlineData("   leading and trailing spaces   ")]
    public async Task Sql_round_trips_byte_for_byte(string sql)
    {
        using var client = api.CreateApiClient(await api.AccountAsync());
        var saved = await client.SaveQueryAsync(sql: sql);

        var opened = await client.GetFromJsonAsync<QueryResponse>($"/api/queries/{saved.Id}", Ct);

        Assert.Equal(sql, opened!.Sql);
    }

    [Fact]
    public async Task Sql_of_maximum_size_round_trips()
    {
        using var client = api.CreateApiClient(await api.AccountAsync());
        var sql = string.Concat(Enumerable.Repeat("select ação;\n", 200_000 / 13)).PadRight(200_000, 'x');

        var saved = await client.SaveQueryAsync(sql: sql);
        var opened = await client.GetFromJsonAsync<QueryResponse>($"/api/queries/{saved.Id}", Ct);

        Assert.Equal(200_000, opened!.Sql.Length);
        Assert.Equal(sql, opened.Sql);
    }

    [Fact]
    public async Task Invalid_input_is_400_with_field_errors()
    {
        using var client = api.CreateApiClient(await api.AccountAsync());

        var response = await client.PostAsJsonAsync("/api/queries", ApiCalls.QueryBody(title: " ", sql: "", dialect: "cobol"), Ct);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var json = await response.JsonAsync();
        Assert.Equal("validation", json.GetProperty("code").GetString());
        var errors = json.GetProperty("errors");
        Assert.True(errors.TryGetProperty("title", out _));
        Assert.True(errors.TryGetProperty("sql", out _));
        Assert.True(errors.TryGetProperty("dialect", out _));
    }

    [Fact]
    public async Task Opening_a_missing_query_is_404()
    {
        using var client = api.CreateApiClient(await api.AccountAsync());

        var response = await client.GetAsync($"/api/queries/{Guid.NewGuid()}", Ct);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("query-not-found", await response.ProblemCodeAsync());
    }

    [Fact]
    public async Task Update_changes_content_and_updated_at()
    {
        using var client = api.CreateApiClient(await api.AccountAsync());
        var saved = await client.SaveQueryAsync();
        api.Clock.Advance(TimeSpan.FromHours(1));

        var response = await client.PutAsJsonAsync($"/api/queries/{saved.Id}", new
        {
            title = "Renamed",
            sql = "select 2",
            dialect = "mysql",
            preferences = ApiCalls.DefaultPreferences,
            version = saved.Version,
        }, Ct);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var updated = (await response.Content.ReadFromJsonAsync<QueryResponse>(Ct))!;
        Assert.Equal(("Renamed", "select 2", "mysql"), (updated.Title, updated.Sql, updated.Dialect));
        Assert.Equal(saved.CreatedAt, updated.CreatedAt);
        Assert.Equal(api.Clock.GetUtcNow(), updated.UpdatedAt);
        Assert.NotEqual(saved.Version, updated.Version);
    }

    [Fact]
    public async Task Concurrent_update_with_an_old_version_is_409_and_keeps_the_first_change()
    {
        using var client = api.CreateApiClient(await api.AccountAsync());
        var saved = await client.SaveQueryAsync();
        object Body(string title) => new { title, sql = "select 1", dialect = "postgresql", preferences = ApiCalls.DefaultPreferences, version = saved.Version };

        var first = await client.PutAsJsonAsync($"/api/queries/{saved.Id}", Body("First"), Ct);
        var second = await client.PutAsJsonAsync($"/api/queries/{saved.Id}", Body("Second"), Ct);

        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
        Assert.Equal("version-conflict", await second.ProblemCodeAsync());
        var current = await client.GetFromJsonAsync<QueryResponse>($"/api/queries/{saved.Id}", Ct);
        Assert.Equal("First", current!.Title);
    }

    [Fact]
    public async Task Update_without_version_is_400()
    {
        using var client = api.CreateApiClient(await api.AccountAsync());
        var saved = await client.SaveQueryAsync();

        var response = await client.PutAsJsonAsync($"/api/queries/{saved.Id}", ApiCalls.QueryBody(), Ct);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Delete_removes_the_query()
    {
        using var client = api.CreateApiClient(await api.AccountAsync());
        var saved = await client.SaveQueryAsync();

        var response = await client.DeleteAsync($"/api/queries/{saved.Id}", Ct);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/queries/{saved.Id}", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.DeleteAsync($"/api/queries/{saved.Id}", Ct)).StatusCode);
    }

    [Fact]
    public async Task List_orders_by_update_and_pages_with_cursor()
    {
        using var client = api.CreateApiClient(await api.AccountAsync());
        var ids = new List<Guid>();
        for (var i = 0; i < 5; i++)
        {
            ids.Add((await client.SaveQueryAsync(title: $"Q{i}")).Id);
            api.Clock.Advance(TimeSpan.FromMinutes(1));
        }

        var first = await client.GetFromJsonAsync<Page<QuerySummaryResponse>>("/api/queries?limit=2", Ct);
        var second = await client.GetFromJsonAsync<Page<QuerySummaryResponse>>($"/api/queries?limit=2&cursor={first!.NextCursor}", Ct);
        var third = await client.GetFromJsonAsync<Page<QuerySummaryResponse>>($"/api/queries?limit=2&cursor={second!.NextCursor}", Ct);

        var seen = first.Items.Concat(second.Items).Concat(third!.Items).Select(q => q.Id).ToList();
        Assert.Equal(Enumerable.Reverse(ids), seen);
        Assert.Null(third.NextCursor);
        Assert.Equal("select * from orders".Length, first.Items[0].SqlLength);
    }

    [Fact]
    public async Task List_pages_correctly_when_updates_share_a_timestamp()
    {
        using var client = api.CreateApiClient(await api.AccountAsync());
        for (var i = 0; i < 5; i++)
        {
            await client.SaveQueryAsync(title: $"Same time {i}");
        }

        var all = new List<Guid>();
        string? cursor = null;
        do
        {
            var page = await client.GetFromJsonAsync<Page<QuerySummaryResponse>>($"/api/queries?limit=2{(cursor is null ? "" : "&cursor=" + cursor)}", Ct);
            all.AddRange(page!.Items.Select(q => q.Id));
            cursor = page.NextCursor;
        }
        while (cursor is not null);

        Assert.Equal(5, all.Distinct().Count());
    }

    [Theory]
    [InlineData("limit=0")]
    [InlineData("limit=101")]
    [InlineData("cursor=garbage!")]
    [InlineData("collection=not-a-guid")]
    public async Task Invalid_list_parameters_are_400(string query)
    {
        using var client = api.CreateApiClient(await api.AccountAsync());

        var response = await client.GetAsync($"/api/queries?{query}", Ct);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Query_limit_is_enforced_with_a_clear_message()
    {
        await using var limited = api.WithWebHostBuilder(b => b.UseSetting("Querylet:Limits:MaxQueriesPerAccount", "2"));
        using var client = limited.CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });
        client.DefaultRequestHeaders.Add(ClientHeaderFilter.HeaderName, ClientHeaderFilter.HeaderValue);
        client.DefaultRequestHeaders.Add(TestAuthHandler.AccountHeader, (await api.AccountAsync()).ToString());

        await client.SaveQueryAsync();
        await client.SaveQueryAsync();
        var third = await client.PostAsJsonAsync("/api/queries", ApiCalls.QueryBody(), Ct);

        Assert.Equal(HttpStatusCode.Conflict, third.StatusCode);
        var json = await third.JsonAsync();
        Assert.Equal("query-limit-reached", json.GetProperty("code").GetString());
        Assert.Contains("2", json.GetProperty("detail").GetString(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task Unexpected_errors_are_500_without_internal_details()
    {
        await using var broken = api.WithWebHostBuilder(b => b.ConfigureTestServices(services =>
            services.AddScoped<GetQueryHandler>(_ => throw new InvalidOperationException("secret internal detail"))));
        using var client = broken.CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });
        client.DefaultRequestHeaders.Add(TestAuthHandler.AccountHeader, (await api.AccountAsync()).ToString());

        var response = await client.GetAsync($"/api/queries/{Guid.NewGuid()}", Ct);

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync(Ct);
        Assert.DoesNotContain("secret internal detail", body, StringComparison.Ordinal);
        Assert.Equal("internal-error", await response.ProblemCodeAsync());
    }
}
