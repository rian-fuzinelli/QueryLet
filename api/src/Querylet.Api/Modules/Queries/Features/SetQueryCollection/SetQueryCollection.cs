using System.Security.Claims;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Querylet.Api.Modules.Collections.Contracts;
using Querylet.Api.Modules.Queries.Contracts;
using Querylet.Api.Modules.Queries.Domain;
using Querylet.Api.Modules.Queries.Features.Common;
using Querylet.Api.Modules.Shares.Contracts;
using Querylet.Api.Shared.Http;
using Querylet.Api.Shared.Persistence;
using Querylet.Api.Shared.Results;
using Querylet.Api.Shared.Validation;

namespace Querylet.Api.Modules.Queries.Features.SetQueryCollection;

/// <summary><c>CollectionId = null</c> takes the query out of its collection.</summary>
public sealed record SetQueryCollectionRequest(Guid? CollectionId, long? Version);

public sealed class SetQueryCollectionValidator : AbstractValidator<SetQueryCollectionRequest>
{
    public SetQueryCollectionValidator() =>
        RuleFor(r => r.Version).Must(QueryContentRules.IsVersion).WithMessage("Send the version you last read.");
}

/// <summary>Puts one of my queries in one of my collections, moves it, or takes it out (FR-032, FR-033).</summary>
public sealed class SetQueryCollectionHandler(
    QueryletDbContext db,
    ICollectionOwnership collections,
    IActiveShareLookup shares,
    TimeProvider clock)
{
    public async Task<Result<QueryResponse>> HandleAsync(Guid accountId, Guid queryId, SetQueryCollectionRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        var query = await db.Set<SavedQuery>().SingleOrDefaultAsync(q => q.Id == queryId && q.AccountId == accountId, cancellationToken);
        if (query is null)
        {
            return QueryErrors.NotFound;
        }

        if (request.CollectionId is { } collectionId && !await collections.IsOwnedByAsync(collectionId, accountId, cancellationToken))
        {
            return CollectionErrors.NotFound;
        }

        db.Entry(query).Property(q => q.Version).OriginalValue = (uint)request.Version!.Value;
        query.MoveTo(request.CollectionId, clock);
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            return CommonErrors.VersionConflict;
        }

        var active = await shares.WithActiveShareAsync([query.Id], cancellationToken);
        return QueryResponse.From(query, active.Contains(query.Id));
    }
}

public static class SetQueryCollectionEndpoint
{
    public static void Map(RouteGroupBuilder api)
    {
        ArgumentNullException.ThrowIfNull(api);

        api.MapPut("/queries/{queryId:guid}/collection", async (Guid queryId, SetQueryCollectionRequest request, ClaimsPrincipal user, SetQueryCollectionHandler handler, CancellationToken cancellationToken) =>
                (await handler.HandleAsync(user.GetAccountId(), queryId, request, cancellationToken)).ToHttp(query => TypedResults.Ok(query)))
            .WithValidation<SetQueryCollectionRequest>()
            .WithName("SetQueryCollection")
            .WithTags("Queries");
    }
}
