using System.Security.Claims;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Querylet.Api.Modules.Collections.Contracts;
using Querylet.Api.Modules.Queries.Contracts;
using Querylet.Api.Modules.Queries.Domain;
using Querylet.Api.Modules.Queries.Features.Common;
using Querylet.Api.Shared.Http;
using Querylet.Api.Shared.Options;
using Querylet.Api.Shared.Persistence;
using Querylet.Api.Shared.Results;
using Querylet.Api.Shared.Validation;

namespace Querylet.Api.Modules.Queries.Features.SaveQuery;

public sealed record SaveQueryRequest(string? Title, string? Sql, string? Dialect, PreferencesDto? Preferences, Guid? CollectionId);

public sealed class SaveQueryValidator : AbstractValidator<SaveQueryRequest>
{
    public SaveQueryValidator(IOptions<QueryletOptions> options)
    {
        ArgumentNullException.ThrowIfNull(options);
        QueryContentRules.Apply(this, r => r.Title, r => r.Sql, r => r.Dialect, r => r.Preferences, options.Value.Limits);
    }
}

/// <summary>Saves a query (FR-010) within the account limit (FR-040).</summary>
public sealed class SaveQueryHandler(
    QueryletDbContext db,
    ICollectionOwnership collections,
    IOptions<QueryletOptions> options,
    TimeProvider clock,
    ILogger<SaveQueryHandler> logger)
{
    public async Task<Result<QueryResponse>> HandleAsync(Guid accountId, SaveQueryRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        if (request.CollectionId is { } collectionId && !await collections.IsOwnedByAsync(collectionId, accountId, cancellationToken))
        {
            return CollectionErrors.NotFound;
        }

        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await AccountLock.AcquireAsync(db, accountId, cancellationToken);

        var limit = options.Value.Limits.MaxQueriesPerAccount;
        if (await db.Set<SavedQuery>().CountAsync(q => q.AccountId == accountId, cancellationToken) >= limit)
        {
            return QueryErrors.LimitReached(limit);
        }

        var query = SavedQuery.Create(
            accountId,
            request.Title!,
            request.Sql!,
            request.Dialect!,
            request.Preferences!.ToDomain(),
            request.CollectionId,
            clock);
        db.Add(query);
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        QueriesLog.QuerySaved(logger, query.Id, query.Sql.Length);
        return QueryResponse.From(query, hasActiveShare: false);
    }
}

public static class SaveQueryEndpoint
{
    public static void Map(RouteGroupBuilder api)
    {
        ArgumentNullException.ThrowIfNull(api);

        api.MapPost("/queries", async (SaveQueryRequest request, ClaimsPrincipal user, SaveQueryHandler handler, CancellationToken cancellationToken) =>
                (await handler.HandleAsync(user.GetAccountId(), request, cancellationToken))
                    .ToHttp(query => TypedResults.Created($"/api/queries/{query.Id}", query)))
            .WithValidation<SaveQueryRequest>()
            .WithName("SaveQuery")
            .WithTags("Queries");
    }
}
