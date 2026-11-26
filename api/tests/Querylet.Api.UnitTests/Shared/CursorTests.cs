using Querylet.Api.Shared.Paging;

namespace Querylet.Api.UnitTests.Shared;

public sealed class CursorTests
{
    [Fact]
    public void Round_trips()
    {
        var cursor = new Cursor(new DateTimeOffset(2026, 11, 26, 10, 30, 15, 123, TimeSpan.Zero), Guid.NewGuid());

        Assert.True(Cursor.TryDecode(cursor.Encode(), out var decoded));
        Assert.Equal(cursor, decoded);
    }

    [Fact]
    public void Is_url_safe()
    {
        var encoded = new Cursor(DateTimeOffset.UnixEpoch, Guid.NewGuid()).Encode();

        Assert.Matches("^[A-Za-z0-9_-]+$", encoded);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("not base64!")]
    [InlineData("YWJj")]
    [InlineData("MTIzOm5vdC1hLWd1aWQ")]
    public void Rejects_malformed_values(string? value)
    {
        Assert.False(Cursor.TryDecode(value, out var cursor));
        Assert.Null(cursor);
    }
}
