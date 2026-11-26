using Querylet.Api.Modules.Users.Authentication;
using Querylet.Api.Modules.Users.Contracts;
using Querylet.Api.Modules.Users.Features.DeleteAccount;
using Querylet.Api.Modules.Users.Features.GetMe;
using Querylet.Api.Modules.Users.Features.SignIn;
using Querylet.Api.Modules.Users.Features.SignOut;

namespace Querylet.Api.Modules.Users;

public static class UsersModule
{
    public static IServiceCollection AddUsersModule(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddQueryletAuthentication(configuration);
        services.AddScoped<ExternalSignInHandler>();
        services.AddScoped<IAccountDisplayName, AccountDisplayName>();
        services.AddScoped<DeleteAccountHandler>();
        return services;
    }

    public static RouteGroupBuilder MapUsersModule(this RouteGroupBuilder api)
    {
        SignInEndpoints.Map(api);
        SignOutEndpoint.Map(api);
        GetMeEndpoint.Map(api);
        DeleteAccountEndpoint.Map(api);
        return api;
    }
}
