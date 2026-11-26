namespace Querylet.Api.Modules.Users.Domain;

public enum Provider
{
    Google,
    GitHub,
}

/// <summary>What a provider tells us about the person at sign-in. Nothing else is kept (NFR-008).</summary>
public sealed record ExternalProfile(
    Provider Provider,
    string ProviderUserId,
    string? Name,
    string? Login,
    string? Email,
    bool EmailVerified);

public sealed class Account
{
    public const int MaxDisplayNameLength = 100;
    public const string FallbackDisplayName = "Querylet user";

    private readonly List<ExternalIdentity> _identities = [];

    private Account()
    {
        DisplayName = FallbackDisplayName;
    }

    public Guid Id { get; private set; }

    public string DisplayName { get; private set; }

    /// <summary>The most recent verified email, if any provider gave one.</summary>
    public string? Email { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset LastSignInAt { get; private set; }

    public IReadOnlyCollection<ExternalIdentity> Identities => _identities;

    public static Account Create(ExternalProfile profile, TimeProvider clock)
    {
        ArgumentNullException.ThrowIfNull(profile);
        ArgumentNullException.ThrowIfNull(clock);
        var now = clock.GetUtcNow();
        var account = new Account { Id = Guid.NewGuid(), CreatedAt = now };
        account.Link(profile, clock);
        account.RecordSignIn(profile, clock);
        return account;
    }

    public ExternalIdentity Link(ExternalProfile profile, TimeProvider clock)
    {
        ArgumentNullException.ThrowIfNull(profile);
        ArgumentNullException.ThrowIfNull(clock);
        var identity = ExternalIdentity.Create(Id, profile, clock);
        _identities.Add(identity);
        return identity;
    }

    public void RecordSignIn(ExternalProfile profile, TimeProvider clock)
    {
        ArgumentNullException.ThrowIfNull(profile);
        ArgumentNullException.ThrowIfNull(clock);
        DisplayName = DisplayNameFrom(profile) ?? DisplayName;
        if (profile.EmailVerified && !string.IsNullOrWhiteSpace(profile.Email))
        {
            Email = profile.Email.Trim();
        }

        LastSignInAt = clock.GetUtcNow();
    }

    private static string? DisplayNameFrom(ExternalProfile profile)
    {
        var name = !string.IsNullOrWhiteSpace(profile.Name) ? profile.Name.Trim()
            : !string.IsNullOrWhiteSpace(profile.Login) ? profile.Login.Trim()
            : null;
        return name is null ? null : name[..Math.Min(name.Length, MaxDisplayNameLength)];
    }
}
