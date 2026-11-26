using System.Security.Claims;

namespace Querylet.Api.Shared.Http;

/// <summary>The session holds only the account id (ADR-0008).</summary>
public static class AccountClaims
{
    public const string AccountId = "account_id";

    public static Guid GetAccountId(this ClaimsPrincipal principal)
    {
        ArgumentNullException.ThrowIfNull(principal);
        return Guid.TryParse(principal.FindFirstValue(AccountId), out var id)
            ? id
            : throw new InvalidOperationException("The signed-in principal has no account id.");
    }

    public static bool TryGetAccountId(this ClaimsPrincipal principal, out Guid accountId)
    {
        ArgumentNullException.ThrowIfNull(principal);
        return Guid.TryParse(principal.FindFirstValue(AccountId), out accountId);
    }
}
