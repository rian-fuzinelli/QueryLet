using System.Buffers.Text;
using Querylet.Api.Shared.Security;

namespace Querylet.Api.UnitTests.Shared;

public sealed class TokenGeneratorTests
{
    [Fact]
    public void Has_256_bits_and_is_url_safe()
    {
        var token = TokenGenerator.NewShareToken();

        Assert.Equal(43, token.Length);
        Assert.Matches("^[A-Za-z0-9_-]{43}$", token);
        Assert.Equal(32, Base64Url.DecodeFromChars(token).Length);
    }

    [Fact]
    public void Is_different_every_time()
    {
        var tokens = Enumerable.Range(0, 1000).Select(_ => TokenGenerator.NewShareToken()).ToHashSet();

        Assert.Equal(1000, tokens.Count);
    }
}
