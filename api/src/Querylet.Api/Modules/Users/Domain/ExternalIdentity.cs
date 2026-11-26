namespace Querylet.Api.Modules.Users.Domain;

/// <summary>The link between an account and a Google or GitHub user.</summary>
public sealed class ExternalIdentity
{
    private ExternalIdentity()
    {
        ProviderUserId = string.Empty;
    }

    public Guid Id { get; private set; }

    public Guid AccountId { get; private set; }

    public Provider Provider { get; private set; }

    public string ProviderUserId { get; private set; }

    public string? Email { get; private set; }

    public bool EmailVerified { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    internal static ExternalIdentity Create(Guid accountId, ExternalProfile profile, TimeProvider clock) => new()
    {
        Id = Guid.NewGuid(),
        AccountId = accountId,
        Provider = profile.Provider,
        ProviderUserId = profile.ProviderUserId,
        Email = string.IsNullOrWhiteSpace(profile.Email) ? null : profile.Email.Trim(),
        EmailVerified = profile.EmailVerified && !string.IsNullOrWhiteSpace(profile.Email),
        CreatedAt = clock.GetUtcNow(),
    };

    public void Refresh(ExternalProfile profile)
    {
        ArgumentNullException.ThrowIfNull(profile);
        Email = string.IsNullOrWhiteSpace(profile.Email) ? null : profile.Email.Trim();
        EmailVerified = profile.EmailVerified && Email is not null;
    }
}
