using Querylet.Api.Shared.Results;

namespace Querylet.Api.Modules.Shares.Domain;

public static class ShareErrors
{
    public static readonly Error NotFound = Error.NotFound("share-not-found", "There is no share link here.");

    public static readonly Error Gone = Error.Gone("share-gone", "This link is no longer available. Ask the owner for a new one.");
}
