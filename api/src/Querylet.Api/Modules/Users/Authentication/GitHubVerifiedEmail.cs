using System.Net.Http.Headers;
using System.Security.Claims;
using System.Text.Json;
using AspNet.Security.OAuth.GitHub;
using Microsoft.AspNetCore.Authentication.OAuth;

namespace Querylet.Api.Modules.Users.Authentication;

/// <summary>
/// GitHub's profile email can be unverified or missing. Reads <c>/user/emails</c> and keeps only the
/// primary, verified address, so account linking never trusts an unverified email (research D-04).
/// </summary>
public static class GitHubVerifiedEmail
{
    public const string EmailVerifiedClaim = "email_verified";

    public static async Task ApplyAsync(OAuthCreatingTicketContext context)
    {
        ArgumentNullException.ThrowIfNull(context);
        var identity = context.Identity ?? throw new InvalidOperationException("The GitHub ticket has no identity.");

        using var request = new HttpRequestMessage(HttpMethod.Get, GitHubAuthenticationDefaults.UserEmailsEndpoint);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", context.AccessToken);
        request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/vnd.github+json"));
        using var response = await context.Backchannel.SendAsync(request, context.HttpContext.RequestAborted);

        var email = response.IsSuccessStatusCode
            ? PickPrimaryVerified(await response.Content.ReadAsStringAsync(context.HttpContext.RequestAborted))
            : null;

        foreach (var claim in identity.FindAll(ClaimTypes.Email).ToList())
        {
            identity.RemoveClaim(claim);
        }

        if (email is not null)
        {
            identity.AddClaim(new Claim(ClaimTypes.Email, email));
            identity.AddClaim(new Claim(EmailVerifiedClaim, "true"));
        }
    }

    /// <summary>Returns the primary email if GitHub marks it verified; otherwise null.</summary>
    public static string? PickPrimaryVerified(string json)
    {
        using var document = JsonDocument.Parse(json);
        if (document.RootElement.ValueKind != JsonValueKind.Array)
        {
            return null;
        }

        foreach (var entry in document.RootElement.EnumerateArray())
        {
            var primary = entry.TryGetProperty("primary", out var p) && p.ValueKind == JsonValueKind.True;
            var verified = entry.TryGetProperty("verified", out var v) && v.ValueKind == JsonValueKind.True;
            if (primary && verified && entry.TryGetProperty("email", out var e) && e.ValueKind == JsonValueKind.String)
            {
                return e.GetString();
            }
        }

        return null;
    }
}
