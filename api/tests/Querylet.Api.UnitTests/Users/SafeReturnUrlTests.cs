using Querylet.Api.Modules.Users.Features.SignIn;
using Querylet.Api.Shared.Options;

namespace Querylet.Api.UnitTests.Users;

public sealed class SafeReturnUrlTests
{
    private static readonly QueryletOptions Options = new() { App = new AppOptions { Origin = new Uri("https://querylet.dev") } };

    [Theory]
    [InlineData("https://querylet.dev/app/", "https://querylet.dev/app/")]
    [InlineData("https://querylet.dev/app/?q=1", "https://querylet.dev/app/?q=1")]
    [InlineData(null, "https://querylet.dev/app/")]
    [InlineData("", "https://querylet.dev/app/")]
    [InlineData("/app/", "https://querylet.dev/app/")]
    [InlineData("https://evil.example/app/", "https://querylet.dev/app/")]
    [InlineData("https://querylet.dev.evil.example/", "https://querylet.dev/app/")]
    [InlineData("http://querylet.dev/app/", "https://querylet.dev/app/")]
    [InlineData("https://querylet.dev:8443/app/", "https://querylet.dev/app/")]
    [InlineData("javascript:alert(1)", "https://querylet.dev/app/")]
    public void Only_the_app_origin_is_followed(string? returnUrl, string expected) =>
        Assert.Equal(expected, SignInEndpoints.SafeReturnUrl(returnUrl, Options));
}
