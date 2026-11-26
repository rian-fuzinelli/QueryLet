namespace Querylet.Api.Modules.Queries;

/// <summary>Log messages of the Queries module. Ids and sizes only; never SQL or titles (NFR-002).</summary>
internal static partial class QueriesLog
{
    [LoggerMessage(EventId = 2001, Level = LogLevel.Information, Message = "Saved query {QueryId} ({SqlLength} characters)")]
    public static partial void QuerySaved(ILogger logger, Guid queryId, int sqlLength);

    [LoggerMessage(EventId = 2002, Level = LogLevel.Information, Message = "Deleted query {QueryId}")]
    public static partial void QueryDeleted(ILogger logger, Guid queryId);
}
