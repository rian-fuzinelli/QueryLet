using Querylet.Api.Shared.Results;

namespace Querylet.Api.Modules.Queries.Contracts;

public static class QueryErrors
{
    public static readonly Error NotFound = Error.NotFound("query-not-found", "This query does not exist, or it is not yours.");

    public static Error LimitReached(int limit) => Error.Conflict(
        "query-limit-reached",
        $"You have reached the limit of {limit} saved queries. Delete some to save new ones.");
}
