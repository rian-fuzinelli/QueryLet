using System.Security.Claims;
using Querylet.Api.Modules.Users.Domain;

namespace Querylet.Api.Modules.Users.Authentication;

/// <summary>Turns the claims a provider returned into the few facts Querylet keeps (NFR-008).</summary>
public static class ExternalProfileReader
{
    public const string GitHubNameClaim = "urn:github:name";

    public static ExternalProfile? Read(Provider provider, ClaimsPrincipal principal)
    {
        ArgumentNullException.ThrowIfNull(principal);
        var providerUserId = principal.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(providerUserId))
        {
            return null;
        }

        var email = principal.FindFirstValue(ClaimTypes.Email);
        var verified = string.Equals(principal.FindFirstValue(GitHubVerifiedEmail.EmailVerifiedClaim), "true", StringComparison.OrdinalIgnoreCase);

        return provider switch
        {
            Provider.GitHub => new ExternalProfile(provider, providerUserId, principal.FindFirstValue(GitHubNameClaim), principal.FindFirstValue(ClaimTypes.Name), email, verified),
            _ => new ExternalProfile(provider, providerUserId, principal.FindFirstValue(ClaimTypes.Name), null, email, verified),
        };
    }
}
