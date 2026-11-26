using System.Net;
using Microsoft.AspNetCore.Hosting;
using Querylet.Api.IntegrationTests.Infrastructure;

namespace Querylet.Api.IntegrationTests;

public sealed class HealthTests(QueryletApiFactory api)
{
    [Fact]
    public async Task Health_answers_ok()
    {
        using var client = api.CreateApiClient();

        var response = await client.GetAsync(new Uri("/health", UriKind.Relative), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Openapi_document_is_published()
    {
        using var client = api.CreateApiClient();

        var response = await client.GetAsync(new Uri("/openapi/v1.json", UriKind.Relative), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Database_reset_runs_on_an_empty_schema()
    {
        await api.ResetAsync();
    }

    [Fact]
    public void Production_refuses_to_start_without_a_key_directory()
    {
        using var production = api.WithWebHostBuilder(b => b.UseEnvironment("Production"));

        var error = Assert.Throws<InvalidOperationException>(() => production.Services);

        Assert.Contains("DataProtectionKeysPath", error.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Production_starts_with_a_key_directory()
    {
        var keys = Directory.CreateTempSubdirectory("querylet-keys");
        await using var production = api.WithWebHostBuilder(b => b
            .UseEnvironment("Production")
            .UseSetting("Querylet:DataProtectionKeysPath", keys.FullName));
        using var client = production.CreateClient();

        var response = await client.GetAsync(new Uri("/health", UriKind.Relative), TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }
}
