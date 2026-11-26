using Microsoft.EntityFrameworkCore;
using Querylet.Api.Modules.Shares.Domain;
using Querylet.Api.Modules.Users.Contracts;
using Querylet.Api.Shared.Events;
using Querylet.Api.Shared.Persistence;

namespace Querylet.Api.Modules.Shares.Events;

/// <summary>When an account is deleted, all of its links answer 410 from then on (US4, scenario 2).</summary>
internal sealed class TombstoneOnAccountDeleting(QueryletDbContext db, TimeProvider clock) : IDomainEventSubscriber<AccountDeleting>
{
    public async Task HandleAsync(AccountDeleting domainEvent, CancellationToken cancellationToken)
    {
        var active = await db.Set<Share>().Where(s => s.AccountId == domainEvent.AccountId && s.RevokedAt == null).ToListAsync(cancellationToken);
        foreach (var share in active)
        {
            share.Revoke(RevocationReason.AccountDeleted, clock);
        }
    }
}
