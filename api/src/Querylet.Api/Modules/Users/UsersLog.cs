using Querylet.Api.Modules.Users.Domain;

namespace Querylet.Api.Modules.Users;

/// <summary>Log messages of the Users module. Ids only; never names or emails (NFR-002).</summary>
internal static partial class UsersLog
{
    [LoggerMessage(EventId = 1001, Level = LogLevel.Information, Message = "Created account {AccountId} from {Provider}")]
    public static partial void AccountCreated(ILogger logger, Guid accountId, Provider provider);

    [LoggerMessage(EventId = 1002, Level = LogLevel.Information, Message = "Linked a {Provider} identity to account {AccountId} by verified email")]
    public static partial void IdentityLinked(ILogger logger, Provider provider, Guid accountId);

    [LoggerMessage(EventId = 1003, Level = LogLevel.Information, Message = "Deleted account {AccountId}")]
    public static partial void AccountDeleted(ILogger logger, Guid accountId);
}
