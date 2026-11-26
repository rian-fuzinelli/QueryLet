using Querylet.Api.Modules.Users.Authentication;

namespace Querylet.Api.UnitTests.Users;

public sealed class GitHubVerifiedEmailTests
{
    [Fact]
    public void Picks_the_primary_verified_email()
    {
        const string json = """
            [
              { "email": "old@example.com", "primary": false, "verified": true },
              { "email": "ada@example.com", "primary": true, "verified": true }
            ]
            """;

        Assert.Equal("ada@example.com", GitHubVerifiedEmail.PickPrimaryVerified(json));
    }

    [Fact]
    public void Ignores_an_unverified_primary()
    {
        const string json = """[ { "email": "ada@example.com", "primary": true, "verified": false } ]""";

        Assert.Null(GitHubVerifiedEmail.PickPrimaryVerified(json));
    }

    [Fact]
    public void Ignores_a_verified_secondary()
    {
        const string json = """[ { "email": "ada@example.com", "primary": false, "verified": true } ]""";

        Assert.Null(GitHubVerifiedEmail.PickPrimaryVerified(json));
    }

    [Theory]
    [InlineData("[]")]
    [InlineData("{}")]
    public void Unexpected_shapes_give_no_email(string json) =>
        Assert.Null(GitHubVerifiedEmail.PickPrimaryVerified(json));
}
