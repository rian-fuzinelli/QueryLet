using Microsoft.EntityFrameworkCore;
using Querylet.Api.Modules.Shares.Domain;
using Querylet.Api.Shared.Persistence;

namespace Querylet.Api.Modules.Shares.Contracts;

/// <summary>Public contract: which of these queries have an active share link (FR-026).</summary>
public interface IActiveShareLookup
{
    Task<IReadOnlySet<Guid>> WithActiveShareAsync(IReadOnlyCollection<Guid> queryIds, CancellationToken cancellationToken);
}

internal sealed class ActiveShareLookup(QueryletDbContext db) : IActiveShareLookup
{
    public async Task<IReadOnlySet<Guid>> WithActiveShareAsync(IReadOnlyCollection<Guid> queryIds, CancellationToken cancellationToken)
    {
        if (queryIds.Count == 0)
        {
            return new HashSet<Guid>();
        }

        var ids = await db.Set<Share>()
            .Where(s => s.RevokedAt == null && s.QueryId != null && queryIds.Contains(s.QueryId.Value))
            .Select(s => s.QueryId!.Value)
            .ToListAsync(cancellationToken);
        return ids.ToHashSet();
    }
}
