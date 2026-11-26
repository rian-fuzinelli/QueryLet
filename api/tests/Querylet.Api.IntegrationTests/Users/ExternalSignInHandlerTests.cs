using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Querylet.Api.IntegrationTests.Infrastructure;
using Querylet.Api.Modules.Users.Authentication;
using Querylet.Api.Modules.Users.Domain;

namespace Querylet.Api.IntegrationTests.Users;

public sealed class ExternalSignInHandlerTests(QueryletApiFactory api) : IAsyncLifetime
{
    public async ValueTask InitializeAsync() => await api.ResetAsync();

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    private async Task<Guid> SignInAsync(ExternalProfile profile)
    {
        await using var scope = api.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<ExternalSignInHandler>().SignInAsync(profile, TestContext.Current.CancellationToken);
    }

    private static ExternalProfile GitHub(string id = "gh-1", string? email = "ada@example.com", bool verified = true) =>
        new(Provider.GitHub, id, "Ada Lovelace", "ada", email, verified);

    private static ExternalProfile Google(string id = "g-1", string? email = "ada@example.com", bool verified = true) =>
        new(Provider.Google, id, "Ada", null, email, verified);

    private Task<int> AccountCountAsync() => api.WithDbAsync(db => db.Set<Account>().CountAsync());

    [Fact]
    public async Task First_sign_in_creates_account_without_form()
    {
        var accountId = await SignInAsync(GitHub());

        var account = await api.WithDbAsync(db => db.Set<Account>().Include(a => a.Identities).SingleAsync(a => a.Id == accountId));
        Assert.Equal("Ada Lovelace", account.DisplayName);
        Assert.Equal("ada@example.com", account.Email);
        Assert.Single(account.Identities);
    }

    [Fact]
    public async Task Same_identity_signs_into_the_same_account()
    {
        var first = await SignInAsync(GitHub());
        api.Clock.Advance(TimeSpan.FromDays(1));

        var second = await SignInAsync(GitHub() with { Name = "Ada King" });

        Assert.Equal(first, second);
        Assert.Equal(1, await AccountCountAsync());
        var account = await api.WithDbAsync(db => db.Set<Account>().SingleAsync());
        Assert.Equal("Ada King", account.DisplayName);
        Assert.Equal(api.Clock.GetUtcNow(), account.LastSignInAt);
    }

    [Fact]
    public async Task Verified_same_email_links_providers()
    {
        var viaGitHub = await SignInAsync(GitHub(email: "Ada@Example.com"));

        var viaGoogle = await SignInAsync(Google(email: "ada@example.com"));

        Assert.Equal(viaGitHub, viaGoogle);
        var identities = await api.WithDbAsync(db => db.Set<ExternalIdentity>().Where(i => i.AccountId == viaGitHub).CountAsync());
        Assert.Equal(2, identities);
    }

    [Fact]
    public async Task Unverified_email_never_links()
    {
        await SignInAsync(GitHub(email: "ada@example.com", verified: true));

        await SignInAsync(Google(email: "ada@example.com", verified: false));

        Assert.Equal(2, await AccountCountAsync());
    }

    [Fact]
    public async Task Email_verified_only_on_the_new_side_does_not_link_to_an_unverified_identity()
    {
        await SignInAsync(GitHub(email: "ada@example.com", verified: false));

        await SignInAsync(Google(email: "ada@example.com", verified: true));

        Assert.Equal(2, await AccountCountAsync());
    }

    [Fact]
    public async Task Provider_without_email_still_creates_an_account()
    {
        var accountId = await SignInAsync(GitHub(email: null, verified: false));

        var account = await api.WithDbAsync(db => db.Set<Account>().SingleAsync(a => a.Id == accountId));
        Assert.Null(account.Email);
    }

    [Fact]
    public async Task Stores_only_id_name_and_email()
    {
        await SignInAsync(GitHub());

        var columns = await api.WithDbAsync(db => db.Database
            .SqlQueryRaw<string>("SELECT column_name AS \"Value\" FROM information_schema.columns WHERE table_name IN ('accounts','external_identities')")
            .ToListAsync());

        Assert.DoesNotContain(columns, c => c.Contains("token", StringComparison.OrdinalIgnoreCase) || c.Contains("password", StringComparison.OrdinalIgnoreCase));
    }
}
