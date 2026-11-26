using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Querylet.Api.Modules.Queries.Contracts;
using Querylet.Api.Modules.Shares.Domain;
using Querylet.Api.Modules.Users.Contracts;
using Querylet.Api.Shared.Http;
using Querylet.Api.Shared.Persistence;
using Querylet.Api.Shared.Results;

namespace Querylet.Api.Modules.Shares.Features;

public sealed record SharedPreferences(string KeywordCase, string Indentation, int LinesBetweenStatements, string LogicalOperator, bool CaseDataTypes);

/// <summary>The public view of a shared query: no ids, no email, no other queries (FR-023).</summary>
public sealed record SharedQueryResponse(
    string Title,
    string Sql,
    string Dialect,
    SharedPreferences Preferences,
    string OwnerDisplayName,
    DateTimeOffset UpdatedAt);

/// <summary>Opens a share link without a session: the latest version, 404 if it never existed, 410 if revoked (FR-023, FR-025).</summary>
public sealed partial class OpenSharedQueryHandler(QueryletDbContext db, ISharedQueryReader queries, IAccountDisplayName accounts)
{
    public async Task<Result<SharedQueryResponse>> HandleAsync(string token, CancellationToken cancellationToken)
    {
        if (!TokenPattern().IsMatch(token))
        {
            return ShareErrors.NotFound;
        }

        var share = await db.Set<Share>().AsNoTracking().SingleOrDefaultAsync(s => s.Token == token, cancellationToken);
        if (share is null)
        {
            return ShareErrors.NotFound;
        }

        if (!share.IsActive || share.QueryId is not { } queryId)
        {
            return ShareErrors.Gone;
        }

        var query = await queries.ReadAsync(queryId, cancellationToken);
        if (query is null)
        {
            return ShareErrors.Gone;
        }

        var owner = await accounts.FindAsync(query.AccountId, cancellationToken) ?? string.Empty;
        return new SharedQueryResponse(
            query.Title,
            query.Sql,
            query.Dialect,
            new SharedPreferences(query.KeywordCase, query.Indentation, query.LinesBetweenStatements, query.LogicalOperator, query.CaseDataTypes),
            owner,
            query.UpdatedAt);
    }

    [GeneratedRegex("^[A-Za-z0-9_-]{43}$")]
    private static partial Regex TokenPattern();
}

public static class OpenSharedQueryEndpoint
{
    public static void Map(RouteGroupBuilder api)
    {
        ArgumentNullException.ThrowIfNull(api);

        api.MapGet("/shares/{token}", async (string token, OpenSharedQueryHandler handler, CancellationToken cancellationToken) =>
                (await handler.HandleAsync(token, cancellationToken)).ToHttp(query => TypedResults.Ok(query)))
            .AllowAnonymous()
            .RequireRateLimiting(PlatformSetup.SharesRateLimit)
            .WithName("OpenSharedQuery")
            .WithTags("Shares");
    }
}
