using System.Security.Claims;
using FluentValidation;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Querylet.Api.Modules.Collections.Contracts;
using Querylet.Api.Modules.Queries.Domain;
using Querylet.Api.Modules.Shares.Contracts;
using Querylet.Api.Shared.Http;
using Querylet.Api.Shared.Paging;
using Querylet.Api.Shared.Persistence;
using Querylet.Api.Shared.Results;
using Querylet.Api.Shared.Validation;

namespace Querylet.Api.Modules.Queries.Features.ListQueries;

public sealed record ListQueriesRequest(
    [property: FromQuery(Name = "collection")] string? Collection,
    [property: FromQuery(Name = "cursor")] string? Cursor,
    [property: FromQuery(Name = "limit")] int? Limit)
{
    public const string NoCollection = "none";
    public const int DefaultLimit = 50;
    public const int MaxLimit = 100;
}

public sealed record QuerySummaryResponse(
    Guid Id,
    string Title,
    string Dialect,
    Guid? CollectionId,
    bool HasActiveShare,
    int SqlLength,
    DateTimeOffset UpdatedAt);

public sealed class ListQueriesValidator : AbstractValidator<ListQueriesRequest>
{
    public ListQueriesValidator()
    {
        RuleFor(r => r.Limit)
            .InclusiveBetween(1, ListQueriesRequest.MaxLimit)
            .When(r => r.Limit is not null)
            .WithMessage($"Use a limit between 1 and {ListQueriesRequest.MaxLimit}.");
        RuleFor(r => r.Cursor)
            .Must(value => Cursor.TryDecode(value, out _))
            .When(r => r.Cursor is not null)
            .WithMessage("Use the nextCursor value from the previous page.");
        RuleFor(r => r.Collection)
            .Must(value => value == ListQueriesRequest.NoCollection || Guid.TryParse(value, out _))
            .When(r => r.Collection is not null)
            .WithMessage("Use a collection id, or 'none' for queries without a collection.");
    }
}

/// <summary>Lists my queries, most recently updated first, in pages (FR-013, FR-035).</summary>
public sealed class ListQueriesHandler(QueryletDbContext db, ICollectionOwnership collections, IActiveShareLookup shares)
{
    public async Task<Result<Page<QuerySummaryResponse>>> HandleAsync(Guid accountId, ListQueriesRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        var queries = db.Set<SavedQuery>().AsNoTracking().Where(q => q.AccountId == accountId);

        if (request.Collection == ListQueriesRequest.NoCollection)
        {
            queries = queries.Where(q => q.CollectionId == null);
        }
        else if (Guid.TryParse(request.Collection, out var collectionId))
        {
            if (!await collections.IsOwnedByAsync(collectionId, accountId, cancellationToken))
            {
                return CollectionErrors.NotFound;
            }

            queries = queries.Where(q => q.CollectionId == collectionId);
        }

        if (Cursor.TryDecode(request.Cursor, out var cursor) && cursor is not null)
        {
            queries = queries.Where(q => q.UpdatedAt < cursor.UpdatedAt || (q.UpdatedAt == cursor.UpdatedAt && q.Id.CompareTo(cursor.Id) < 0));
        }

        var limit = request.Limit ?? ListQueriesRequest.DefaultLimit;
        var rows = await queries
            .OrderByDescending(q => q.UpdatedAt)
            .ThenByDescending(q => q.Id)
            .Take(limit + 1)
            .Select(q => new { q.Id, q.Title, q.Dialect, q.CollectionId, SqlLength = q.Sql.Length, q.UpdatedAt })
            .ToListAsync(cancellationToken);

        var page = rows.Take(limit).ToList();
        var active = await shares.WithActiveShareAsync(page.Select(r => r.Id).ToList(), cancellationToken);
        var next = rows.Count > limit ? new Cursor(page[^1].UpdatedAt, page[^1].Id).Encode() : null;

        return new Page<QuerySummaryResponse>(
            page.Select(r => new QuerySummaryResponse(r.Id, r.Title, r.Dialect, r.CollectionId, active.Contains(r.Id), r.SqlLength, r.UpdatedAt)).ToList(),
            next);
    }
}

public static class ListQueriesEndpoint
{
    public static void Map(RouteGroupBuilder api)
    {
        ArgumentNullException.ThrowIfNull(api);

        api.MapGet("/queries", async ([AsParameters] ListQueriesRequest request, ClaimsPrincipal user, ListQueriesHandler handler, CancellationToken cancellationToken) =>
                (await handler.HandleAsync(user.GetAccountId(), request, cancellationToken)).ToHttp(page => TypedResults.Ok(page)))
            .WithValidation<ListQueriesRequest>()
            .WithName("ListQueries")
            .WithTags("Queries");
    }
}
