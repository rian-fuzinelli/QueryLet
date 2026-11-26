using Microsoft.AspNetCore.Authentication;
using Querylet.Api.Modules.Users.Authentication;

namespace Querylet.Api.Modules.Users.Features.SignOut;

/// <summary><c>POST /api/auth/sign-out</c> ends the session (FR-004).</summary>
public static class SignOutEndpoint
{
    public static void Map(RouteGroupBuilder api)
    {
        ArgumentNullException.ThrowIfNull(api);

        api.MapPost("/auth/sign-out", async (HttpContext context) =>
            {
                await context.SignOutAsync(AuthenticationSetup.SessionScheme);
                return TypedResults.NoContent();
            })
            .AllowAnonymous()
            .WithName("SignOut")
            .WithTags("Auth");
    }
}
