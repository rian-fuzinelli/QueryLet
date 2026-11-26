using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Options;
using Querylet.Api.Modules.Users.Authentication;
using Querylet.Api.Modules.Users.Domain;
using Querylet.Api.Modules.Users.Persistence;
using Querylet.Api.Shared.Http;
using Querylet.Api.Shared.Options;
using Querylet.Api.Shared.Results;

namespace Querylet.Api.Modules.Users.Features.SignIn;

/// <summary>
/// <c>GET /api/auth/sign-in/{provider}</c> sends the person to Google or GitHub (FR-001). The provider calls back
/// to the authentication middleware, which signs into the short-lived external cookie and redirects to
/// <c>GET /api/auth/complete</c>, where the account is found or created and the session cookie is issued.
/// </summary>
public static class SignInEndpoints
{
    public const string CompletePath = "/api/auth/complete";

    public static void Map(RouteGroupBuilder api)
    {
        ArgumentNullException.ThrowIfNull(api);

        api.MapGet("/auth/sign-in/{provider}", (string provider, string? returnUrl, IOptions<QueryletOptions> options) =>
            {
                if (!ProviderNames.TryParse(provider, out var parsed))
                {
                    return UserErrors.ProviderNotSupported.ToProblem();
                }

                var target = SafeReturnUrl(returnUrl, options.Value);
                var properties = new AuthenticationProperties
                {
                    RedirectUri = $"{CompletePath}?returnUrl={Uri.EscapeDataString(target)}",
                };
                return TypedResults.Challenge(properties, [AuthenticationSetup.SchemeOf(parsed)]);
            })
            .AllowAnonymous()
            .RequireRateLimiting(PlatformSetup.AuthRateLimit)
            .WithName("SignIn")
            .WithTags("Auth");

        api.MapGet("/auth/complete", async (string? returnUrl, HttpContext context, ExternalSignInHandler handler, IOptions<QueryletOptions> options) =>
            {
                var target = SafeReturnUrl(returnUrl, options.Value);
                var external = await context.AuthenticateAsync(AuthenticationSetup.ExternalScheme);
                // The provider comes from the identity the OAuth handler created, never from the request.
                var provider = external.Principal?.Identity?.AuthenticationType;
                var profile = external.Succeeded && ProviderNames.TryParse(provider, out var parsed)
                    ? ExternalProfileReader.Read(parsed, external.Principal!)
                    : null;

                await context.SignOutAsync(AuthenticationSetup.ExternalScheme);
                if (profile is null)
                {
                    return Results.Redirect(AppendQuery(target, "signin=failed"));
                }

                var accountId = await handler.SignInAsync(profile, context.RequestAborted);
                await context.SignInAsync(AuthenticationSetup.SessionScheme, AuthenticationSetup.SessionPrincipal(accountId));
                return Results.Redirect(target);
            })
            .AllowAnonymous()
            .RequireRateLimiting(PlatformSetup.AuthRateLimit)
            .ExcludeFromDescription();
    }

    /// <summary>Only URLs on the app's own origin are followed; anything else goes to the app root (no open redirect).</summary>
    public static string SafeReturnUrl(string? returnUrl, QueryletOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);
        var origin = options.App.Origin!;
        var fallback = new Uri(origin, "/app/").ToString();
        if (string.IsNullOrWhiteSpace(returnUrl) || !Uri.TryCreate(returnUrl, UriKind.Absolute, out var candidate))
        {
            return fallback;
        }

        var sameOrigin = string.Equals(candidate.Scheme, origin.Scheme, StringComparison.OrdinalIgnoreCase)
            && string.Equals(candidate.Host, origin.Host, StringComparison.OrdinalIgnoreCase)
            && candidate.Port == origin.Port;
        return sameOrigin ? candidate.ToString() : fallback;
    }

    private static string AppendQuery(string url, string query) => url + (url.Contains('?', StringComparison.Ordinal) ? "&" : "?") + query;
}
