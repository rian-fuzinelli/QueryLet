using Microsoft.Extensions.Time.Testing;
using Querylet.Api.Modules.Shares.Domain;

namespace Querylet.Api.UnitTests.Shares;

public sealed class ShareTests
{
    private readonly FakeTimeProvider _clock = new(new DateTimeOffset(2026, 11, 26, 12, 0, 0, TimeSpan.Zero));

    private Share NewShare() => Share.Create(Guid.NewGuid(), Guid.NewGuid(), "token", _clock);

    [Fact]
    public void New_share_is_active()
    {
        var share = NewShare();

        Assert.True(share.IsActive);
        Assert.NotNull(share.QueryId);
        Assert.NotNull(share.AccountId);
        Assert.Null(share.RevocationReason);
    }

    [Fact]
    public void Active_share_has_no_expiry()
    {
        var share = NewShare();

        _clock.Advance(TimeSpan.FromDays(3650));

        Assert.True(share.IsActive);
    }

    [Theory]
    [InlineData(RevocationReason.Revoked)]
    [InlineData(RevocationReason.QueryDeleted)]
    [InlineData(RevocationReason.AccountDeleted)]
    public void Revoke_leaves_a_tombstone_without_links(RevocationReason reason)
    {
        var share = NewShare();
        _clock.Advance(TimeSpan.FromMinutes(1));

        share.Revoke(reason, _clock);

        Assert.False(share.IsActive);
        Assert.Equal(reason, share.RevocationReason);
        Assert.Equal(_clock.GetUtcNow(), share.RevokedAt);
        Assert.Null(share.QueryId);
        Assert.Null(share.AccountId);
        Assert.Equal("token", share.Token);
    }

    [Fact]
    public void Revoking_twice_keeps_the_first_reason()
    {
        var share = NewShare();
        share.Revoke(RevocationReason.Revoked, _clock);
        var revokedAt = share.RevokedAt;
        _clock.Advance(TimeSpan.FromDays(1));

        share.Revoke(RevocationReason.AccountDeleted, _clock);

        Assert.Equal(RevocationReason.Revoked, share.RevocationReason);
        Assert.Equal(revokedAt, share.RevokedAt);
    }
}
