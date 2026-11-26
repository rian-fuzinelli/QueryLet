namespace Querylet.Api.Modules.Shares.Domain;

public enum RevocationReason
{
    Revoked,
    QueryDeleted,
    AccountDeleted,
}

/// <summary>
/// A public, read-only link to a query. It never expires by time (FR-022). Once revoked it stays as a
/// tombstone holding only the token and dates, so the link answers 410 instead of 404 (research D-07).
/// </summary>
public sealed class Share
{
    private Share()
    {
        Token = string.Empty;
    }

    public Guid Id { get; private set; }

    public string Token { get; private set; }

    public Guid? QueryId { get; private set; }

    public Guid? AccountId { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset? RevokedAt { get; private set; }

    public RevocationReason? RevocationReason { get; private set; }

    public bool IsActive => RevokedAt is null;

    public static Share Create(Guid queryId, Guid accountId, string token, TimeProvider clock)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(token);
        ArgumentNullException.ThrowIfNull(clock);
        return new Share
        {
            Id = Guid.NewGuid(),
            Token = token,
            QueryId = queryId,
            AccountId = accountId,
            CreatedAt = clock.GetUtcNow(),
        };
    }

    /// <summary>Turns the link into a tombstone. A revoked link never becomes active again.</summary>
    public void Revoke(RevocationReason reason, TimeProvider clock)
    {
        ArgumentNullException.ThrowIfNull(clock);
        if (!IsActive)
        {
            return;
        }

        RevokedAt = clock.GetUtcNow();
        RevocationReason = reason;
        QueryId = null;
        AccountId = null;
    }
}
