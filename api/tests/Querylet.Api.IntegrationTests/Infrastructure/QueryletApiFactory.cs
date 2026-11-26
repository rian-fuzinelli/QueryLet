using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Time.Testing;
using Querylet.Api.Shared.Http;
using Querylet.Api.Shared.Persistence;
using Testcontainers.PostgreSql;

[assembly: AssemblyFixture(typeof(Querylet.Api.IntegrationTests.Infrastructure.QueryletApiFactory))]

namespace Querylet.Api.IntegrationTests.Infrastructure;

/// <summary>The API running against a real PostgreSQL in a container, with a fake clock and a test sign-in scheme.</summary>
public sealed class QueryletApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    public const string AppOrigin = "https://app.querylet.test";

    private readonly PostgreSqlContainer _database = new PostgreSqlBuilder("postgres:17-alpine").Build();

    public FakeTimeProvider Clock { get; } = new(new DateTimeOffset(2026, 11, 26, 12, 0, 0, TimeSpan.Zero));

    public InMemoryLoggerProvider Logs { get; } = new();

    public Dictionary<string, string?> ExtraSettings { get; } = [];

    public async ValueTask InitializeAsync()
    {
        await _database.StartAsync();
        _ = Services;
    }

    public override async ValueTask DisposeAsync()
    {
        await base.DisposeAsync();
        await _database.DisposeAsync();
    }

    /// <summary>Empties every table so each test starts from a clean database.</summary>
    public async Task ResetAsync()
    {
        await using var scope = Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<QueryletDbContext>();
        var tables = await db.Database
            .SqlQueryRaw<string>("SELECT tablename AS \"Value\" FROM pg_tables WHERE schemaname = 'public' AND tablename <> '__EFMigrationsHistory'")
            .ToListAsync();
        if (tables.Count > 0)
        {
#pragma warning disable EF1002 // Table names come from the database catalog, not from input.
            await db.Database.ExecuteSqlRawAsync($"TRUNCATE {string.Join(", ", tables.Select(table => $"\"{table}\""))} CASCADE");
#pragma warning restore EF1002
        }
    }

    public async Task<T> WithDbAsync<T>(Func<QueryletDbContext, Task<T>> work)
    {
        ArgumentNullException.ThrowIfNull(work);
        await using var scope = Services.CreateAsyncScope();
        return await work(scope.ServiceProvider.GetRequiredService<QueryletDbContext>());
    }

    /// <summary>A client that sends the CSRF header and, when given, signs in as <paramref name="accountId"/>.</summary>
    public HttpClient CreateApiClient(Guid? accountId = null, bool withClientHeader = true)
    {
        var client = CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, BaseAddress = new Uri("https://localhost") });
        if (withClientHeader)
        {
            client.DefaultRequestHeaders.Add(ClientHeaderFilter.HeaderName, ClientHeaderFilter.HeaderValue);
        }

        if (accountId is { } id)
        {
            client.DefaultRequestHeaders.Add(TestAuthHandler.AccountHeader, id.ToString());
        }

        return client;
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        ArgumentNullException.ThrowIfNull(builder);
        builder.UseEnvironment(PlatformSetup.TestingEnvironment);
        builder.UseSetting("ConnectionStrings:Querylet", _database.GetConnectionString());
        builder.UseSetting("Querylet:App:Origin", AppOrigin);
        builder.UseSetting("Querylet:PublicShareBaseUrl", AppOrigin + "/s/");
        builder.UseSetting("Authentication:Google:ClientId", "test-google-client");
        builder.UseSetting("Authentication:Google:ClientSecret", "test-google-secret");
        builder.UseSetting("Authentication:GitHub:ClientId", "test-github-client");
        builder.UseSetting("Authentication:GitHub:ClientSecret", "test-github-secret");
        foreach (var (key, value) in ExtraSettings)
        {
            builder.UseSetting(key, value);
        }

        builder.ConfigureLogging(logging => logging.AddProvider(Logs).SetMinimumLevel(LogLevel.Trace));
        builder.ConfigureTestServices(services =>
        {
            services.AddSingleton<TimeProvider>(Clock);
            services.AddAuthentication(TestAuthHandler.SchemeName)
                .AddScheme<AuthenticationSchemeOptions, TestAuthHandler>(TestAuthHandler.SchemeName, _ => { });
            services.PostConfigure<AuthenticationOptions>(options =>
            {
                options.DefaultScheme = TestAuthHandler.SchemeName;
                options.DefaultAuthenticateScheme = TestAuthHandler.SchemeName;
                options.DefaultChallengeScheme = TestAuthHandler.SchemeName;
            });
        });
    }
}
