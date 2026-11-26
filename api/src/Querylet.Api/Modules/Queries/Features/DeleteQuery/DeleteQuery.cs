using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Querylet.Api.Modules.Queries.Contracts;
using Querylet.Api.Modules.Queries.Domain;
using Querylet.Api.Shared.Events;
using Querylet.Api.Shared.Http;
using Querylet.Api.Shared.Persistence;
using Querylet.Api.Shared.Results;

namespace Querylet.Api.Modules.Queries.Features.DeleteQuery;

/// <summary>Deletes one of my queries. Subscribers (e.g. Shares) react in the same transaction (FR-014, ADR-0009).</summary>
public sealed class DeleteQueryHandler(QueryletDbContext db, IDomainEventDispatcher events, ILogger<DeleteQueryHandler> logger)
{
    public async Task<Result> HandleAsync(Guid accountId, Guid queryId, CancellationToken cancellationToken)
    {
        var query = await db.Set<SavedQuery>().SingleOrDefaultAsync(q => q.Id == queryId && q.AccountId == accountId, cancellationToken);
        if (query is null)
        {
            return QueryErrors.NotFound;
        }

        // Subscribers' changes are saved before the delete: cross-module foreign keys are not in the
        // EF model (ADR-0009), so EF cannot order the statements itself.
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await events.DispatchAsync(new QueryDeleting(query.Id, accountId), cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
        db.Remove(query);
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        QueriesLog.QueryDeleted(logger, query.Id);
        return Result.Success();
    }
}

public static class DeleteQueryEndpoint
{
    public static void Map(RouteGroupBuilder api)
    {
        ArgumentNullException.ThrowIfNull(api);

        api.MapDelete("/queries/{queryId:guid}", async (Guid queryId, ClaimsPrincipal user, DeleteQueryHandler handler, CancellationToken cancellationToken) =>
                (await handler.HandleAsync(user.GetAccountId(), queryId, cancellationToken)).ToHttp(() => TypedResults.NoContent()))
            .WithName("DeleteQuery")
            .WithTags("Queries");
    }
}
