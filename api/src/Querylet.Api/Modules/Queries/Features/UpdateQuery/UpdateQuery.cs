using System.Security.Claims;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Querylet.Api.Modules.Queries.Contracts;
using Querylet.Api.Modules.Queries.Domain;
using Querylet.Api.Modules.Queries.Features.Common;
using Querylet.Api.Modules.Shares.Contracts;
using Querylet.Api.Shared.Http;
using Querylet.Api.Shared.Options;
using Querylet.Api.Shared.Persistence;
using Querylet.Api.Shared.Results;
using Querylet.Api.Shared.Validation;

namespace Querylet.Api.Modules.Queries.Features.UpdateQuery;

public sealed record UpdateQueryRequest(string? Title, string? Sql, string? Dialect, PreferencesDto? Preferences, long? Version);

public sealed class UpdateQueryValidator : AbstractValidator<UpdateQueryRequest>
{
    public UpdateQueryValidator(IOptions<QueryletOptions> options)
    {
        ArgumentNullException.ThrowIfNull(options);
        QueryContentRules.Apply(this, r => r.Title, r => r.Sql, r => r.Dialect, r => r.Preferences, options.Value.Limits);
        RuleFor(r => r.Version).Must(QueryContentRules.IsVersion).WithMessage("Send the version you last read.");
    }
}

/// <summary>Updates one of my queries, refusing to overwrite a newer change (FR-014, edge case: concurrent edits).</summary>
public sealed class UpdateQueryHandler(QueryletDbContext db, IActiveShareLookup shares, TimeProvider clock)
{
    public async Task<Result<QueryResponse>> HandleAsync(Guid accountId, Guid queryId, UpdateQueryRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        var query = await db.Set<SavedQuery>().SingleOrDefaultAsync(q => q.Id == queryId && q.AccountId == accountId, cancellationToken);
        if (query is null)
        {
            return QueryErrors.NotFound;
        }

        db.Entry(query).Property(q => q.Version).OriginalValue = (uint)request.Version!.Value;
        query.Update(request.Title!, request.Sql!, request.Dialect!, request.Preferences!.ToDomain(), clock);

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

public static class UpdateQueryEndpoint
{
    public static void Map(RouteGroupBuilder api)
    {
        ArgumentNullException.ThrowIfNull(api);

        api.MapPut("/queries/{queryId:guid}", async (Guid queryId, UpdateQueryRequest request, ClaimsPrincipal user, UpdateQueryHandler handler, CancellationToken cancellationToken) =>
                (await handler.HandleAsync(user.GetAccountId(), queryId, request, cancellationToken)).ToHttp(query => TypedResults.Ok(query)))
            .WithValidation<UpdateQueryRequest>()
            .WithName("UpdateQuery")
            .WithTags("Queries");
    }
}
