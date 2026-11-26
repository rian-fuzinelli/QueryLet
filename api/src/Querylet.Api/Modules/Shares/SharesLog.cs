namespace Querylet.Api.Modules.Shares;

/// <summary>Log messages of the Shares module. Query ids only; never tokens, SQL or titles.</summary>
internal static partial class SharesLog
{
    [LoggerMessage(EventId = 3001, Level = LogLevel.Information, Message = "Created a share link for query {QueryId}")]
    public static partial void ShareCreated(ILogger logger, Guid queryId);

    [LoggerMessage(EventId = 3002, Level = LogLevel.Information, Message = "Revoked the share link of query {QueryId}")]
    public static partial void ShareRevoked(ILogger logger, Guid queryId);
}
