using Microsoft.EntityFrameworkCore;
using Querylet.Api.Modules.Queries.Contracts;
using Querylet.Api.Modules.Shares.Domain;
using Querylet.Api.Shared.Events;
using Querylet.Api.Shared.Persistence;

namespace Querylet.Api.Modules.Shares.Events;

/// <summary>When a query is deleted, its link answers 410 from then on (US2, scenario 6).</summary>
internal sealed class TombstoneOnQueryDeleting(QueryletDbContext db, TimeProvider clock) : IDomainEventSubscriber<QueryDeleting>
{
    public async Task HandleAsync(QueryDeleting domainEvent, CancellationToken cancellationToken)
    {
        var active = await db.Set<Share>().SingleOrDefaultAsync(s => s.QueryId == domainEvent.QueryId && s.RevokedAt == null, cancellationToken);
        active?.Revoke(RevocationReason.QueryDeleted, clock);
    }
}
