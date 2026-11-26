namespace Querylet.Api.Shared.Results;

public static class CommonErrors
{
    public static readonly Error VersionConflict = Error.Conflict(
        "version-conflict",
        "Someone changed this since you opened it. Reload it and apply your change again.");
}
