using Microsoft.EntityFrameworkCore;
using Querylet.Api.Modules.Collections.Domain;
using Querylet.Api.Shared.Persistence;

namespace Querylet.Api.Modules.Collections.Contracts;

/// <summary>Public contract: does this collection belong to this account?</summary>
public interface ICollectionOwnership
{
    Task<bool> IsOwnedByAsync(Guid collectionId, Guid accountId, CancellationToken cancellationToken);
}

internal sealed class CollectionOwnership(QueryletDbContext db) : ICollectionOwnership
{
    public Task<bool> IsOwnedByAsync(Guid collectionId, Guid accountId, CancellationToken cancellationToken) =>
        db.Set<Collection>().AnyAsync(c => c.Id == collectionId && c.AccountId == accountId, cancellationToken);
}
