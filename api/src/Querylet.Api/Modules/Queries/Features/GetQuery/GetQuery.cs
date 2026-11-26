using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Querylet.Api.Modules.Queries.Contracts;
using Querylet.Api.Modules.Queries.Domain;
using Querylet.Api.Modules.Queries.Features.Common;
using Querylet.Api.Modules.Shares.Contracts;
using Querylet.Api.Shared.Http;
using Querylet.Api.Shared.Persistence;
using Querylet.Api.Shared.Results;

namespace Querylet.Api.Modules.Queries.Features.GetQuery;

/// <summary>Opens one of my queries (FR-014). Someone else's query is reported as not found.</summary>
public sealed class GetQueryHandler(QueryletDbContext db, IActiveShareLookup shares)
{
    public async Task<Result<QueryResponse>> HandleAsync(Guid accountId, Guid queryId, CancellationToken cancellationToken)
    {
        var query = await db.Set<SavedQuery>()
            .AsNoTracking()
            .SingleOrDefaultAsync(q => q.Id == queryId && q.AccountId == accountId, cancellationToken);
        if (query is null)
        {
            return QueryErrors.NotFound;
        }

        var active = await shares.WithActiveShareAsync([query.Id], cancellationToken);
        return QueryResponse.From(query, active.Contains(query.Id));
    }
}

public static class GetQueryEndpoint
{
    public static void Map(RouteGroupBuilder api)
    {
        ArgumentNullException.ThrowIfNull(api);

        api.MapGet("/queries/{queryId:guid}", async (Guid queryId, ClaimsPrincipal user, GetQueryHandler handler, CancellationToken cancellationToken) =>
                (await handler.HandleAsync(user.GetAccountId(), queryId, cancellationToken)).ToHttp(query => TypedResults.Ok(query)))
            .WithName("GetQuery")
            .WithTags("Queries");
    }
}
