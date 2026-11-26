using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Querylet.Api.Modules.Users.Domain;
using Querylet.Api.Modules.Users.Persistence;
using Querylet.Api.Shared.Http;
using Querylet.Api.Shared.Persistence;
using Querylet.Api.Shared.Results;

namespace Querylet.Api.Modules.Users.Features.GetMe;

public sealed record AccountResponse(string DisplayName, string? Email, IReadOnlyList<string> Providers, DateTimeOffset CreatedAt);

/// <summary><c>GET /api/me</c>: the signed-in account.</summary>
public static class GetMeEndpoint
{
    public static void Map(RouteGroupBuilder api)
    {
        ArgumentNullException.ThrowIfNull(api);

        api.MapGet("/me", async (ClaimsPrincipal user, QueryletDbContext db, CancellationToken cancellationToken) =>
            {
                var accountId = user.GetAccountId();
                var account = await db.Set<Account>()
                    .AsNoTracking()
                    .Include(a => a.Identities)
                    .SingleOrDefaultAsync(a => a.Id == accountId, cancellationToken);

                return account is null
                    ? UserErrors.NotSignedIn.ToProblem()
                    : TypedResults.Ok(new AccountResponse(
                        account.DisplayName,
                        account.Email,
                        account.Identities.Select(i => ProviderNames.ToWire(i.Provider)).Distinct().Order(StringComparer.Ordinal).ToList(),
                        account.CreatedAt));
            })
            .WithName("GetMe")
            .WithTags("Account");
    }
}
