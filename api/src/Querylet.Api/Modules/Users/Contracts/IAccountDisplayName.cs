using Microsoft.EntityFrameworkCore;
using Querylet.Api.Modules.Users.Domain;
using Querylet.Api.Shared.Events;
using Querylet.Api.Shared.Persistence;

namespace Querylet.Api.Modules.Users.Contracts;

/// <summary>Raised before an account is deleted, inside the same transaction.</summary>
public sealed record AccountDeleting(Guid AccountId) : IDomainEvent;

/// <summary>Public contract: the display name shown on a shared query. Never the email.</summary>
public interface IAccountDisplayName
{
    Task<string?> FindAsync(Guid accountId, CancellationToken cancellationToken);
}

internal sealed class AccountDisplayName(QueryletDbContext db) : IAccountDisplayName
{
    public Task<string?> FindAsync(Guid accountId, CancellationToken cancellationToken) =>
        db.Set<Account>().Where(a => a.Id == accountId).Select(a => a.DisplayName).SingleOrDefaultAsync(cancellationToken);
}
