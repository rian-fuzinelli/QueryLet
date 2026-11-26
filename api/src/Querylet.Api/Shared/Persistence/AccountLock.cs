using Microsoft.EntityFrameworkCore;

namespace Querylet.Api.Shared.Persistence;

/// <summary>
/// Serialises writes that count items per account (limits, FR-040) with a transaction-scoped advisory lock,
/// without touching another module's table (research D-10). Call inside a transaction.
/// </summary>
public static class AccountLock
{
    public static Task AcquireAsync(QueryletDbContext db, Guid accountId, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(db);
        return db.Database.ExecuteSqlAsync(
            $"SELECT pg_advisory_xact_lock(hashtextextended({accountId.ToString()}, 0))",
            cancellationToken);
    }
}
