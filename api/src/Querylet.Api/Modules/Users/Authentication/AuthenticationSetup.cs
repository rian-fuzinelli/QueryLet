using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.Google;
using Microsoft.AspNetCore.Authentication.OAuth;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Querylet.Api.Modules.Users.Domain;
using Querylet.Api.Shared.Http;
using Querylet.Api.Shared.Options;
using Querylet.Api.Shared.Persistence;

namespace Querylet.Api.Modules.Users.Authentication;

/// <summary>Cookie session plus Google and GitHub sign-in (ADR-0008, research D-04).</summary>
public static class AuthenticationSetup
{
    public const string SessionScheme = CookieAuthenticationDefaults.AuthenticationScheme;
    public const string ExternalScheme = "External";
    public const string GoogleScheme = "google";
    public const string GitHubScheme = "github";
    public const string SessionCookieName = "__Host-querylet";
    public const string GoogleCallbackPath = "/api/auth/callback/google";
    public const string GitHubCallbackPath = "/api/auth/callback/github";

    public static IServiceCollection AddQueryletAuthentication(this IServiceCollection services, IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(configuration);

        services.AddAuthentication(options =>
            {
                options.DefaultScheme = SessionScheme;
                options.DefaultSignInScheme = ExternalScheme;
            })
            .AddCookie(SessionScheme, options =>
            {
                options.Cookie.Name = SessionCookieName;
                options.Cookie.HttpOnly = true;
                options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
                options.Cookie.SameSite = SameSiteMode.Lax;
                options.Cookie.Path = "/";
                options.ExpireTimeSpan = TimeSpan.FromDays(14);
                options.SlidingExpiration = true;
                options.Events.OnRedirectToLogin = context => StatusOnly(context.Response, StatusCodes.Status401Unauthorized);
                options.Events.OnRedirectToAccessDenied = context => StatusOnly(context.Response, StatusCodes.Status403Forbidden);
                options.Events.OnValidatePrincipal = RejectDeletedAccountsAsync;
            })
            .AddCookie(ExternalScheme, options =>
            {
                options.Cookie.Name = "__Host-querylet-external";
                options.Cookie.HttpOnly = true;
                options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
                options.Cookie.SameSite = SameSiteMode.Lax;
                options.ExpireTimeSpan = TimeSpan.FromMinutes(10);
            })
            .AddGoogle(GoogleScheme, options =>
            {
                configuration.GetSection("Authentication:Google").Bind(options);
                options.SignInScheme = ExternalScheme;
                options.CallbackPath = GoogleCallbackPath;
                options.SaveTokens = false;
                options.ClaimActions.MapJsonKey(GitHubVerifiedEmail.EmailVerifiedClaim, "email_verified");
                options.Events.OnRemoteFailure = RedirectToAppAfterFailureAsync;
            })
            .AddGitHub(GitHubScheme, options =>
            {
                configuration.GetSection("Authentication:GitHub").Bind(options);
                options.SignInScheme = ExternalScheme;
                options.CallbackPath = GitHubCallbackPath;
                options.SaveTokens = false;
                options.Scope.Add("user:email");
                options.Events.OnCreatingTicket = GitHubVerifiedEmail.ApplyAsync;
                options.Events.OnRemoteFailure = RedirectToAppAfterFailureAsync;
            });

        services.AddAuthorization();
        return services;
    }

    public static string SchemeOf(Provider provider) => provider == Provider.Google ? GoogleScheme : GitHubScheme;

    private static Task StatusOnly(HttpResponse response, int statusCode)
    {
        response.StatusCode = statusCode;
        return Task.CompletedTask;
    }

    /// <summary>A session for a deleted account stops working at once (FR-006).</summary>
    private static async Task RejectDeletedAccountsAsync(CookieValidatePrincipalContext context)
    {
        if (context.Principal is null || !context.Principal.TryGetAccountId(out var accountId))
        {
            context.RejectPrincipal();
            return;
        }

        var db = context.HttpContext.RequestServices.GetRequiredService<QueryletDbContext>();
        var exists = await db.Set<Account>().AnyAsync(a => a.Id == accountId, context.HttpContext.RequestAborted);
        if (!exists)
        {
            context.RejectPrincipal();
            await context.HttpContext.SignOutAsync(SessionScheme);
        }
    }

    /// <summary>A cancelled or denied sign-in goes back to the app; no account is created.</summary>
    private static Task RedirectToAppAfterFailureAsync(RemoteFailureContext context)
    {
        var options = context.HttpContext.RequestServices.GetRequiredService<IOptions<QueryletOptions>>().Value;
        context.Response.Redirect(new Uri(options.App.Origin!, "/app/?signin=cancelled").ToString());
        context.HandleResponse();
        return Task.CompletedTask;
    }

    internal static ClaimsPrincipal SessionPrincipal(Guid accountId) =>
        new(new ClaimsIdentity([new Claim(AccountClaims.AccountId, accountId.ToString())], SessionScheme));
}
