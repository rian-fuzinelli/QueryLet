using Microsoft.Extensions.Time.Testing;
using Querylet.Api.Modules.Users.Domain;

namespace Querylet.Api.UnitTests.Users;

public sealed class AccountTests
{
    private readonly FakeTimeProvider _clock = new(new DateTimeOffset(2026, 11, 26, 12, 0, 0, TimeSpan.Zero));

    private static ExternalProfile Profile(string? name = "Ada Lovelace", string? login = "ada", string? email = "ada@example.com", bool verified = true) =>
        new(Provider.GitHub, "12345", name, login, email, verified);

    [Fact]
    public void Create_takes_everything_from_the_provider()
    {
        var account = Account.Create(Profile(), _clock);

        Assert.NotEqual(Guid.Empty, account.Id);
        Assert.Equal("Ada Lovelace", account.DisplayName);
        Assert.Equal("ada@example.com", account.Email);
        Assert.Equal(_clock.GetUtcNow(), account.CreatedAt);
        Assert.Equal(_clock.GetUtcNow(), account.LastSignInAt);
        var identity = Assert.Single(account.Identities);
        Assert.Equal(Provider.GitHub, identity.Provider);
        Assert.Equal("12345", identity.ProviderUserId);
        Assert.Equal(account.Id, identity.AccountId);
        Assert.True(identity.EmailVerified);
    }

    [Fact]
    public void Display_name_falls_back_to_login_then_a_default()
    {
        Assert.Equal("ada", Account.Create(Profile(name: "  "), _clock).DisplayName);
        Assert.Equal(Account.FallbackDisplayName, Account.Create(Profile(name: null, login: null), _clock).DisplayName);
    }

    [Fact]
    public void Display_name_is_capped()
    {
        var account = Account.Create(Profile(name: new string('a', 300)), _clock);

        Assert.Equal(Account.MaxDisplayNameLength, account.DisplayName.Length);
    }

    [Fact]
    public void Unverified_email_is_not_the_account_email()
    {
        var account = Account.Create(Profile(verified: false), _clock);

        Assert.Null(account.Email);
        Assert.False(Assert.Single(account.Identities).EmailVerified);
    }

    [Fact]
    public void Missing_email_is_never_verified()
    {
        var account = Account.Create(Profile(email: null, verified: true), _clock);

        Assert.Null(account.Email);
        Assert.False(Assert.Single(account.Identities).EmailVerified);
    }

    [Fact]
    public void Sign_in_refreshes_name_and_time()
    {
        var account = Account.Create(Profile(), _clock);
        _clock.Advance(TimeSpan.FromDays(3));

        account.RecordSignIn(Profile(name: "Ada King"), _clock);

        Assert.Equal("Ada King", account.DisplayName);
        Assert.Equal(_clock.GetUtcNow(), account.LastSignInAt);
        Assert.NotEqual(account.CreatedAt, account.LastSignInAt);
    }

    [Fact]
    public void Link_adds_a_second_provider()
    {
        var account = Account.Create(Profile(), _clock);

        account.Link(new ExternalProfile(Provider.Google, "g-1", "Ada", null, "ada@example.com", true), _clock);

        Assert.Equal(2, account.Identities.Count);
    }
}
