using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Querylet.Api.IntegrationTests.Infrastructure;
using Querylet.Api.Modules.Shares.Features;
using Querylet.Api.Modules.Users.Authentication;
using Querylet.Api.Modules.Users.Domain;

namespace Querylet.Api.IntegrationTests.Users;

/// <summary>Deleting the account and everything in it (US4, FR-006, NFR-003, SC-004).</summary>
public sealed class DeleteAccountTests(QueryletApiFactory api) : IAsyncLifetime
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static readonly ExternalProfile Profile = new(Provider.GitHub, "gh-delete-me", "Ada Lovelace", "ada", "ada@example.com", true);

    public async ValueTask InitializeAsync() => await api.ResetAsync();

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    private async Task<Guid> SignInAsync()
    {
        await using var scope = api.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<ExternalSignInHandler>().SignInAsync(Profile, Ct);
    }

    private static Task<HttpResponseMessage> DeleteAccountAsync(HttpClient client, string? confirmation) =>
        client.SendAsync(new HttpRequestMessage(HttpMethod.Delete, "/api/me") { Content = JsonContent.Create(new { confirmation }) }, Ct);

    [Theory]
    [InlineData(null)]
    [InlineData("delete")]
    [InlineData("yes")]
    public async Task Deletion_needs_the_exact_confirmation(string? confirmation)
    {
        var accountId = await SignInAsync();
        using var client = api.CreateApiClient(accountId);

        var response = await DeleteAccountAsync(client, confirmation);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(1, await api.WithDbAsync(db => db.Set<Account>().CountAsync(a => a.Id == accountId)));
    }

    [Fact]
    public async Task Removes_everything_and_links_answer_410()
    {
        var accountId = await SignInAsync();
        using var client = api.CreateApiClient(accountId);
        var collection = await (await client.PostAsJsonAsync("/api/collections", new { name = "Secret reports" }, Ct)).JsonAsync();
        var shared = await client.SaveQueryAsync("Secret title", "select secret_sql", collection.GetProperty("id").GetGuid());
        await client.SaveQueryAsync("Other title", "select other_sql");
        var link = (await (await client.PostAsync($"/api/queries/{shared.Id}/share", null, Ct)).Content.ReadFromJsonAsync<ShareLinkResponse>(Ct))!;
        var otherAccount = await api.AccountAsync("Grace");
        await api.QueryAsync(otherAccount, "Grace's query");

        var response = await DeleteAccountAsync(client, "DELETE");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Contains(response.Headers.GetValues("Set-Cookie"), c => c.StartsWith("__Host-querylet=;", StringComparison.Ordinal));
        using var anonymous = api.CreateApiClient();
        var opened = await anonymous.GetAsync($"/api/shares/{link.Token}", Ct);
        Assert.Equal(HttpStatusCode.Gone, opened.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/me", Ct)).StatusCode);
        Assert.Equal(1, await api.WithDbAsync(db => db.Set<Account>().CountAsync()));
    }

    [Fact]
    public async Task No_personal_data_is_left_in_the_database()
    {
        var accountId = await SignInAsync();
        using var client = api.CreateApiClient(accountId);
        await client.PostAsJsonAsync("/api/collections", new { name = "Secret reports" }, Ct);
        var query = await client.SaveQueryAsync("Secret title", "select secret_sql");
        await client.PostAsync($"/api/queries/{query.Id}/share", null, Ct);

        await DeleteAccountAsync(client, "DELETE");

        var dump = await api.WithDbAsync(db => db.Database
            .SqlQueryRaw<string>(
                """
                SELECT concat_ws('|', display_name, email) AS "Value" FROM accounts
                UNION ALL SELECT concat_ws('|', provider_user_id, email) FROM external_identities
                UNION ALL SELECT name FROM collections
                UNION ALL SELECT concat_ws('|', title, sql) FROM queries
                UNION ALL SELECT concat_ws('|', token, query_id::text, account_id::text) FROM shares
                """)
            .ToListAsync());
        var everything = string.Join('\n', dump);

        foreach (var personal in new[] { "Ada Lovelace", "ada@example.com", "gh-delete-me", "Secret reports", "Secret title", "secret_sql", accountId.ToString() })
        {
            Assert.DoesNotContain(personal, everything, StringComparison.Ordinal);
        }
    }

    [Fact]
    public async Task Signing_in_again_starts_from_zero()
    {
        var first = await SignInAsync();
        using (var client = api.CreateApiClient(first))
        {
            await client.SaveQueryAsync();
            await DeleteAccountAsync(client, "DELETE");
        }

        var second = await SignInAsync();

        Assert.NotEqual(first, second);
        using var fresh = api.CreateApiClient(second);
        var list = await (await fresh.GetAsync("/api/queries", Ct)).JsonAsync();
        Assert.Equal(0, list.GetProperty("items").GetArrayLength());
    }
}
