using System.Net;
using System.Net.Http.Json;
using Querylet.Api.IntegrationTests.Infrastructure;

namespace Querylet.Api.IntegrationTests.Users;

/// <summary>Sign-in redirect, sign-out, the CSRF header and <c>/api/me</c> (FR-001, FR-004, FR-005).</summary>
public sealed class SessionTests(QueryletApiFactory api) : IAsyncLifetime
{
    public async ValueTask InitializeAsync() => await api.ResetAsync();

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Theory]
    [InlineData("google", "accounts.google.com")]
    [InlineData("github", "github.com")]
    public async Task Sign_in_redirects_to_the_provider(string provider, string host)
    {
        using var client = api.CreateApiClient();

        var response = await client.GetAsync($"/api/auth/sign-in/{provider}?returnUrl={Uri.EscapeDataString(QueryletApiFactory.AppOrigin + "/app/")}", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        Assert.Equal(host, response.Headers.Location!.Host);
        Assert.Contains(Uri.EscapeDataString($"/api/auth/callback/{provider}"), response.Headers.Location.Query, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Only_google_and_github_are_accepted()
    {
        using var client = api.CreateApiClient();

        var response = await client.GetAsync("/api/auth/sign-in/facebook", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("validation", await response.ProblemCodeAsync());
    }

    [Fact]
    public async Task Completing_without_a_provider_sign_in_goes_back_to_the_app_without_an_account()
    {
        using var client = api.CreateApiClient();

        var response = await client.GetAsync("/api/auth/complete?returnUrl=https://evil.example/steal", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        Assert.Equal(QueryletApiFactory.AppOrigin + "/app/?signin=failed", response.Headers.Location!.ToString());
    }

    [Fact]
    public async Task Sign_out_clears_the_session_cookie()
    {
        using var client = api.CreateApiClient(await api.AccountAsync());

        var response = await client.PostAsync("/api/auth/sign-out", null, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var cookie = Assert.Single(response.Headers.GetValues("Set-Cookie"), c => c.StartsWith("__Host-querylet=", StringComparison.Ordinal));
        Assert.Contains("expires=Thu, 01 Jan 1970", cookie, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Changing_request_without_client_header_is_refused()
    {
        using var client = api.CreateApiClient(await api.AccountAsync(), withClientHeader: false);

        var response = await client.PostAsJsonAsync("/api/queries", ApiCalls.QueryBody(), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("csrf-header-missing", await response.ProblemCodeAsync());
    }

    [Fact]
    public async Task Me_returns_the_account()
    {
        using var client = api.CreateApiClient(await api.AccountAsync("Ada", "ada@example.com"));

        var response = await client.GetAsync("/api/me", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var json = await response.JsonAsync();
        Assert.Equal("Ada", json.GetProperty("displayName").GetString());
        Assert.Equal("ada@example.com", json.GetProperty("email").GetString());
        Assert.Equal("github", json.GetProperty("providers")[0].GetString());
    }

    [Fact]
    public async Task Me_without_session_is_401_with_code()
    {
        using var client = api.CreateApiClient();

        var response = await client.GetAsync("/api/me", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal("unauthorized", await response.ProblemCodeAsync());
    }

    [Fact]
    public async Task Me_for_a_deleted_account_is_401()
    {
        using var client = api.CreateApiClient(Guid.NewGuid());

        var response = await client.GetAsync("/api/me", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
