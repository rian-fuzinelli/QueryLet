using Microsoft.EntityFrameworkCore;
using Querylet.Api.Modules.Users.Domain;
using Querylet.Api.Shared.Persistence;

namespace Querylet.Api.Modules.Users.Authentication;

/// <summary>
/// Finds or creates the account for a provider sign-in (FR-002, FR-003):
/// the same provider identity signs in; a verified email shared with another verified identity links to it;
/// anything else creates a new account. No form, no password.
/// </summary>
public sealed class ExternalSignInHandler(QueryletDbContext db, TimeProvider clock, ILogger<ExternalSignInHandler> logger)
{
    public async Task<Guid> SignInAsync(ExternalProfile profile, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(profile);

        var identity = await db.Set<ExternalIdentity>()
            .SingleOrDefaultAsync(i => i.Provider == profile.Provider && i.ProviderUserId == profile.ProviderUserId, cancellationToken);

        Account account;
        if (identity is not null)
        {
            account = await LoadAsync(identity.AccountId, cancellationToken);
            identity.Refresh(profile);
            account.RecordSignIn(profile, clock);
        }
        else if (await FindByVerifiedEmailAsync(profile, cancellationToken) is { } existing)
        {
            account = existing;
            account.Link(profile, clock);
            account.RecordSignIn(profile, clock);
            UsersLog.IdentityLinked(logger, profile.Provider, account.Id);
        }
        else
        {
            account = Account.Create(profile, clock);
            db.Add(account);
            UsersLog.AccountCreated(logger, account.Id, profile.Provider);
        }

        await db.SaveChangesAsync(cancellationToken);
        return account.Id;
    }

    private Task<Account> LoadAsync(Guid accountId, CancellationToken cancellationToken) =>
        db.Set<Account>().Include(a => a.Identities).SingleAsync(a => a.Id == accountId, cancellationToken);

    private async Task<Account?> FindByVerifiedEmailAsync(ExternalProfile profile, CancellationToken cancellationToken)
    {
        if (!profile.EmailVerified || string.IsNullOrWhiteSpace(profile.Email))
        {
            return null;
        }

        var email = profile.Email.Trim().ToLowerInvariant();
#pragma warning disable CA1862 // Translated by EF Core to lower(email), which uses ix_external_identities_verified_email.
        var accountId = await db.Set<ExternalIdentity>()
            .Where(i => i.EmailVerified && i.Email!.ToLower() == email)
            .OrderBy(i => i.CreatedAt)
            .Select(i => (Guid?)i.AccountId)
            .FirstOrDefaultAsync(cancellationToken);
#pragma warning restore CA1862

        return accountId is { } id ? await LoadAsync(id, cancellationToken) : null;
    }
}
