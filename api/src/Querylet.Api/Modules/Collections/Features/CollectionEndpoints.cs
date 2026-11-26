using System.Security.Claims;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Npgsql;
using Querylet.Api.Modules.Collections.Contracts;
using Querylet.Api.Modules.Collections.Domain;
using Querylet.Api.Modules.Queries.Contracts;
using Querylet.Api.Shared.Http;
using Querylet.Api.Shared.Options;
using Querylet.Api.Shared.Persistence;
using Querylet.Api.Shared.Results;
using Querylet.Api.Shared.Validation;

namespace Querylet.Api.Modules.Collections.Features;

public sealed record CreateCollectionRequest(string? Name);

public sealed record RenameCollectionRequest(string? Name, long? Version);

public sealed record CollectionResponse(Guid Id, string Name, int QueryCount, DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt, long Version);

public sealed record CollectionListResponse(IReadOnlyList<CollectionResponse> Items);

internal static class CollectionNameRules
{
    public static void Apply<T>(AbstractValidator<T> validator, Func<T, string?> name, LimitsOptions limits) =>
        validator.RuleFor(request => name(request))
            .Must(value => !string.IsNullOrWhiteSpace(value)).WithMessage("Give the collection a name.")
            .Must(value => value is null || value.Trim().Length <= limits.MaxCollectionNameLength)
            .WithMessage($"The name can have at most {limits.MaxCollectionNameLength} characters.")
            .OverridePropertyName("name");
}

public sealed class CreateCollectionValidator : AbstractValidator<CreateCollectionRequest>
{
    public CreateCollectionValidator(IOptions<QueryletOptions> options)
    {
        ArgumentNullException.ThrowIfNull(options);
        CollectionNameRules.Apply(this, r => r.Name, options.Value.Limits);
    }
}

public sealed class RenameCollectionValidator : AbstractValidator<RenameCollectionRequest>
{
    public RenameCollectionValidator(IOptions<QueryletOptions> options)
    {
        ArgumentNullException.ThrowIfNull(options);
        CollectionNameRules.Apply(this, r => r.Name, options.Value.Limits);
        RuleFor(r => r.Version).Must(v => v is >= 0 and <= uint.MaxValue).WithMessage("Send the version you last read.");
    }
}

/// <summary>Creating, listing, renaming and deleting my collections (FR-030, FR-031, FR-034, FR-040).</summary>
public sealed class CollectionsHandler(QueryletDbContext db, IQueryCounts queryCounts, IOptions<QueryletOptions> options, TimeProvider clock)
{
    public async Task<Result<CollectionResponse>> CreateAsync(Guid accountId, CreateCollectionRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await AccountLock.AcquireAsync(db, accountId, cancellationToken);

        var limit = options.Value.Limits.MaxCollectionsPerAccount;
        if (await db.Set<Collection>().CountAsync(c => c.AccountId == accountId, cancellationToken) >= limit)
        {
            return CollectionErrors.LimitReached(limit);
        }

        var collection = Collection.Create(accountId, request.Name!, clock);
        if (await NameTakenAsync(accountId, collection.NormalizedName, except: null, cancellationToken))
        {
            return CollectionErrors.NameTaken;
        }

        db.Add(collection);
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return ToResponse(collection, queryCount: 0);
    }

    public async Task<CollectionListResponse> ListAsync(Guid accountId, CancellationToken cancellationToken)
    {
        var collections = await db.Set<Collection>()
            .AsNoTracking()
            .Where(c => c.AccountId == accountId)
            .OrderBy(c => c.NormalizedName)
            .ToListAsync(cancellationToken);
        var counts = await queryCounts.ByCollectionAsync(accountId, cancellationToken);

        return new CollectionListResponse(collections.Select(c => ToResponse(c, counts.GetValueOrDefault(c.Id))).ToList());
    }

    public async Task<Result<CollectionResponse>> RenameAsync(Guid accountId, Guid collectionId, RenameCollectionRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var collection = await db.Set<Collection>().SingleOrDefaultAsync(c => c.Id == collectionId && c.AccountId == accountId, cancellationToken);
        if (collection is null)
        {
            return CollectionErrors.NotFound;
        }

        if (await NameTakenAsync(accountId, Collection.Normalize(request.Name!), except: collectionId, cancellationToken))
        {
            return CollectionErrors.NameTaken;
        }

        db.Entry(collection).Property(c => c.Version).OriginalValue = (uint)request.Version!.Value;
        collection.Rename(request.Name!, clock);
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            return CommonErrors.VersionConflict;
        }
        catch (DbUpdateException exception) when (exception.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            return CollectionErrors.NameTaken;
        }

        var counts = await queryCounts.ByCollectionAsync(accountId, cancellationToken);
        return ToResponse(collection, counts.GetValueOrDefault(collection.Id));
    }

    public async Task<Result> DeleteAsync(Guid accountId, Guid collectionId, CancellationToken cancellationToken)
    {
        var deleted = await db.Set<Collection>()
            .Where(c => c.Id == collectionId && c.AccountId == accountId)
            .ExecuteDeleteAsync(cancellationToken);
        return deleted == 1 ? Result.Success() : CollectionErrors.NotFound;
    }

    private Task<bool> NameTakenAsync(Guid accountId, string normalizedName, Guid? except, CancellationToken cancellationToken) =>
        db.Set<Collection>().AnyAsync(c => c.AccountId == accountId && c.NormalizedName == normalizedName && c.Id != except, cancellationToken);

    private static CollectionResponse ToResponse(Collection collection, int queryCount) =>
        new(collection.Id, collection.Name, queryCount, collection.CreatedAt, collection.UpdatedAt, collection.Version);
}

public static class CollectionEndpoints
{
    public static void Map(RouteGroupBuilder api)
    {
        ArgumentNullException.ThrowIfNull(api);

        api.MapGet("/collections", async (ClaimsPrincipal user, CollectionsHandler handler, CancellationToken cancellationToken) =>
                TypedResults.Ok(await handler.ListAsync(user.GetAccountId(), cancellationToken)))
            .WithName("ListCollections")
            .WithTags("Collections");

        api.MapPost("/collections", async (CreateCollectionRequest request, ClaimsPrincipal user, CollectionsHandler handler, CancellationToken cancellationToken) =>
                (await handler.CreateAsync(user.GetAccountId(), request, cancellationToken))
                    .ToHttp(collection => TypedResults.Created($"/api/collections/{collection.Id}", collection)))
            .WithValidation<CreateCollectionRequest>()
            .WithName("CreateCollection")
            .WithTags("Collections");

        api.MapPut("/collections/{collectionId:guid}", async (Guid collectionId, RenameCollectionRequest request, ClaimsPrincipal user, CollectionsHandler handler, CancellationToken cancellationToken) =>
                (await handler.RenameAsync(user.GetAccountId(), collectionId, request, cancellationToken)).ToHttp(collection => TypedResults.Ok(collection)))
            .WithValidation<RenameCollectionRequest>()
            .WithName("RenameCollection")
            .WithTags("Collections");

        api.MapDelete("/collections/{collectionId:guid}", async (Guid collectionId, ClaimsPrincipal user, CollectionsHandler handler, CancellationToken cancellationToken) =>
                (await handler.DeleteAsync(user.GetAccountId(), collectionId, cancellationToken)).ToHttp(() => TypedResults.NoContent()))
            .WithName("DeleteCollection")
            .WithTags("Collections");
    }
}
