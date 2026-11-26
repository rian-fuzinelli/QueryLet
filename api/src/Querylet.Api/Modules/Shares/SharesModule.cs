using Querylet.Api.Modules.Queries.Contracts;
using Querylet.Api.Modules.Shares.Contracts;
using Querylet.Api.Modules.Shares.Events;
using Querylet.Api.Modules.Shares.Features;
using Querylet.Api.Modules.Users.Contracts;
using Querylet.Api.Shared.Events;

namespace Querylet.Api.Modules.Shares;

public static class SharesModule
{
    public static IServiceCollection AddSharesModule(this IServiceCollection services)
    {
        services.AddScoped<IActiveShareLookup, ActiveShareLookup>();
        services.AddScoped<ShareLinkHandler>();
        services.AddScoped<OpenSharedQueryHandler>();
        services.AddScoped<IDomainEventSubscriber<QueryDeleting>, TombstoneOnQueryDeleting>();
        services.AddScoped<IDomainEventSubscriber<AccountDeleting>, TombstoneOnAccountDeleting>();
        return services;
    }

    public static RouteGroupBuilder MapSharesModule(this RouteGroupBuilder api)
    {
        ShareLinkEndpoints.Map(api);
        OpenSharedQueryEndpoint.Map(api);
        return api;
    }
}
