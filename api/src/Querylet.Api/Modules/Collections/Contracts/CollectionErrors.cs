using Querylet.Api.Shared.Results;

namespace Querylet.Api.Modules.Collections.Contracts;

public static class CollectionErrors
{
    public static readonly Error NotFound = Error.NotFound("collection-not-found", "This collection does not exist, or it is not yours.");

    public static readonly Error NameTaken = Error.Conflict("collection-name-taken", "You already have a collection with this name.");

    public static Error LimitReached(int limit) => Error.Conflict(
        "collection-limit-reached",
        $"You have reached the limit of {limit} collections. Delete one to create another.");
}
