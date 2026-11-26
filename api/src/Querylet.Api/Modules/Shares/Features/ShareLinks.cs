using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Querylet.Api.Modules.Queries.Contracts;
using Querylet.Api.Modules.Shares.Domain;
using Querylet.Api.Shared.Http;
using Querylet.Api.Shared.Options;
using Querylet.Api.Shared.Persistence;
using Querylet.Api.Shared.Results;
using Querylet.Api.Shared.Security;

namespace Querylet.Api.Modules.Shares.Features;

public sealed record ShareLinkResponse(string Token, Uri Url, DateTimeOffset CreatedAt);

/// <summary>Creating, reading and revoking the share link of one of my queries (FR-020, FR-021, FR-024, FR-026).</summary>
public sealed class ShareLinkHandler(
    QueryletDbContext db,
    IQueryOwnership queries,
    IOptions<QueryletOptions> options,
    TimeProvider clock,
    ILogger<ShareLinkHandler> logger)
{
    /// <summary>Returns the active link, creating it if needed. <c>Created</c> is false when it already existed.</summary>
    public async Task<Result<(ShareLinkResponse Link, bool Created)>> CreateAsync(Guid accountId, Guid queryId, CancellationToken cancellationToken)
    {
        if (!await queries.IsOwnedByAsync(queryId, accountId, cancellationToken))
        {
            return QueryErrors.NotFound;
        }

        var candidate = Share.Create(queryId, accountId, TokenGenerator.NewShareToken(), clock);

        // Two simultaneous requests get the same link: the partial unique index lets only one insert win (research D-07).
        var inserted = await db.Database.ExecuteSqlAsync(
            $"""
            INSERT INTO shares (id, token, query_id, account_id, created_at)
            VALUES ({candidate.Id}, {candidate.Token}, {queryId}, {accountId}, {candidate.CreatedAt})
            ON CONFLICT (query_id) WHERE revoked_at IS NULL DO NOTHING
            """,
            cancellationToken);

        var active = await ActiveAsync(queryId, cancellationToken);
        if (inserted == 1)
        {
            SharesLog.ShareCreated(logger, queryId);
        }

        return (ToResponse(active!), inserted == 1);
    }

    public async Task<Result<ShareLinkResponse>> GetAsync(Guid accountId, Guid queryId, CancellationToken cancellationToken)
    {
        if (!await queries.IsOwnedByAsync(queryId, accountId, cancellationToken))
        {
            return QueryErrors.NotFound;
        }

        var active = await ActiveAsync(queryId, cancellationToken);
        return active is null ? ShareErrors.NotFound : ToResponse(active);
    }

    public async Task<Result> RevokeAsync(Guid accountId, Guid queryId, CancellationToken cancellationToken)
    {
        if (!await queries.IsOwnedByAsync(queryId, accountId, cancellationToken))
        {
            return QueryErrors.NotFound;
        }

        var active = await db.Set<Share>().SingleOrDefaultAsync(s => s.QueryId == queryId && s.RevokedAt == null, cancellationToken);
        if (active is null)
        {
            return ShareErrors.NotFound;
        }

        active.Revoke(RevocationReason.Revoked, clock);
        await db.SaveChangesAsync(cancellationToken);
        SharesLog.ShareRevoked(logger, queryId);
        return Result.Success();
    }

    private Task<Share?> ActiveAsync(Guid queryId, CancellationToken cancellationToken) =>
        db.Set<Share>().AsNoTracking().SingleOrDefaultAsync(s => s.QueryId == queryId && s.RevokedAt == null, cancellationToken);

    private ShareLinkResponse ToResponse(Share share) =>
        new(share.Token, new Uri(options.Value.PublicShareBaseUrl!, share.Token), share.CreatedAt);
}

public static class ShareLinkEndpoints
{
    public static void Map(RouteGroupBuilder api)
    {
        ArgumentNullException.ThrowIfNull(api);

        api.MapPost("/queries/{queryId:guid}/share", async (Guid queryId, ClaimsPrincipal user, ShareLinkHandler handler, CancellationToken cancellationToken) =>
                (await handler.CreateAsync(user.GetAccountId(), queryId, cancellationToken)).ToHttp(result => result.Created
                    ? TypedResults.Created((string?)null, result.Link)
                    : (IResult)TypedResults.Ok(result.Link)))
            .WithName("CreateShare")
            .WithTags("Shares");

        api.MapGet("/queries/{queryId:guid}/share", async (Guid queryId, ClaimsPrincipal user, ShareLinkHandler handler, CancellationToken cancellationToken) =>
                (await handler.GetAsync(user.GetAccountId(), queryId, cancellationToken)).ToHttp(link => TypedResults.Ok(link)))
            .WithName("GetShare")
            .WithTags("Shares");

        api.MapDelete("/queries/{queryId:guid}/share", async (Guid queryId, ClaimsPrincipal user, ShareLinkHandler handler, CancellationToken cancellationToken) =>
                (await handler.RevokeAsync(user.GetAccountId(), queryId, cancellationToken)).ToHttp(() => TypedResults.NoContent()))
            .WithName("RevokeShare")
            .WithTags("Shares");
    }
}
