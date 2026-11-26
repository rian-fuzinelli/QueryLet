using Microsoft.EntityFrameworkCore;
using Querylet.Api.Modules.Queries.Domain;
using Querylet.Api.Shared.Events;
using Querylet.Api.Shared.Persistence;

namespace Querylet.Api.Modules.Queries.Contracts;

/// <summary>Raised before a query is deleted, inside the same transaction.</summary>
public sealed record QueryDeleting(Guid QueryId, Guid AccountId) : IDomainEvent;

/// <summary>Public contract: does this query belong to this account?</summary>
public interface IQueryOwnership
{
    Task<bool> IsOwnedByAsync(Guid queryId, Guid accountId, CancellationToken cancellationToken);
}

/// <summary>The public view of a query, for share links. Holds no ids or personal data.</summary>
public sealed record SharedQueryView(
    Guid AccountId,
    string Title,
    string Sql,
    string Dialect,
    string KeywordCase,
    string Indentation,
    int LinesBetweenStatements,
    string LogicalOperator,
    bool CaseDataTypes,
    DateTimeOffset UpdatedAt);

/// <summary>Public contract: read the latest version of a query for a share link.</summary>
public interface ISharedQueryReader
{
    Task<SharedQueryView?> ReadAsync(Guid queryId, CancellationToken cancellationToken);
}

/// <summary>Public contract: how many of an account's queries are in each collection.</summary>
public interface IQueryCounts
{
    Task<IReadOnlyDictionary<Guid, int>> ByCollectionAsync(Guid accountId, CancellationToken cancellationToken);
}

internal sealed class QueryCounts(QueryletDbContext db) : IQueryCounts
{
    public async Task<IReadOnlyDictionary<Guid, int>> ByCollectionAsync(Guid accountId, CancellationToken cancellationToken) =>
        await db.Set<SavedQuery>()
            .Where(q => q.AccountId == accountId && q.CollectionId != null)
            .GroupBy(q => q.CollectionId!.Value)
            .Select(g => new { CollectionId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(g => g.CollectionId, g => g.Count, cancellationToken);
}

internal sealed class QueryOwnership(QueryletDbContext db) : IQueryOwnership
{
    public Task<bool> IsOwnedByAsync(Guid queryId, Guid accountId, CancellationToken cancellationToken) =>
        db.Set<SavedQuery>().AnyAsync(q => q.Id == queryId && q.AccountId == accountId, cancellationToken);
}

internal sealed class SharedQueryReader(QueryletDbContext db) : ISharedQueryReader
{
    public Task<SharedQueryView?> ReadAsync(Guid queryId, CancellationToken cancellationToken) =>
        db.Set<SavedQuery>()
            .AsNoTracking()
            .Where(q => q.Id == queryId)
            .Select(q => new SharedQueryView(
                q.AccountId,
                q.Title,
                q.Sql,
                q.Dialect,
                q.Preferences.KeywordCase,
                q.Preferences.Indentation,
                q.Preferences.LinesBetweenStatements,
                q.Preferences.LogicalOperator,
                q.Preferences.CaseDataTypes,
                q.UpdatedAt))
            .SingleOrDefaultAsync(cancellationToken);
}
