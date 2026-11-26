using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Querylet.Api.IntegrationTests.Infrastructure;

namespace Querylet.Api.IntegrationTests.Security;

/// <summary>Every endpoint needs a session, except the few that must be public (FR-005).</summary>
public sealed class AuthorizationTests(QueryletApiFactory api)
{
    private static readonly HashSet<string> PublicRoutes =
    [
        "/health",
        "/openapi/{documentName}.json",
        "/api/auth/sign-in/{provider}",
        "/api/auth/complete",
        "/api/auth/sign-out",
        "/api/shares/{token}",
    ];

    [Fact]
    public void Every_endpoint_except_the_public_ones_requires_a_session()
    {
        var endpoints = api.Services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>().ToList();
        Assert.NotEmpty(endpoints);

        foreach (var endpoint in endpoints)
        {
            var route = endpoint.RoutePattern.RawText!;
            var allowsAnonymous = endpoint.Metadata.GetMetadata<IAllowAnonymous>() is not null;
            var requiresAuth = endpoint.Metadata.GetOrderedMetadata<IAuthorizeData>().Count > 0;
            var isPublic = PublicRoutes.Contains(route);

            if (isPublic)
            {
                Assert.True(allowsAnonymous || !requiresAuth, $"{route} should be public.");
            }
            else
            {
                Assert.True(requiresAuth && !allowsAnonymous, $"{route} must require a session.");
            }
        }
    }
}
