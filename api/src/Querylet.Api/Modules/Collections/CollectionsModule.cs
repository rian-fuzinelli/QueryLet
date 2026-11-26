using Querylet.Api.Modules.Collections.Contracts;
using Querylet.Api.Modules.Collections.Features;

namespace Querylet.Api.Modules.Collections;

public static class CollectionsModule
{
    public static IServiceCollection AddCollectionsModule(this IServiceCollection services)
    {
        services.AddScoped<ICollectionOwnership, CollectionOwnership>();
        services.AddScoped<CollectionsHandler>();
        return services;
    }

    public static RouteGroupBuilder MapCollectionsModule(this RouteGroupBuilder api)
    {
        CollectionEndpoints.Map(api);
        return api;
    }
}
