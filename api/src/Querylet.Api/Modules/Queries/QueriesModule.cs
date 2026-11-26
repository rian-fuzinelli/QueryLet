using Querylet.Api.Modules.Queries.Contracts;
using Querylet.Api.Modules.Queries.Features.DeleteQuery;
using Querylet.Api.Modules.Queries.Features.GetQuery;
using Querylet.Api.Modules.Queries.Features.ListQueries;
using Querylet.Api.Modules.Queries.Features.SaveQuery;
using Querylet.Api.Modules.Queries.Features.SetQueryCollection;
using Querylet.Api.Modules.Queries.Features.UpdateQuery;

namespace Querylet.Api.Modules.Queries;

public static class QueriesModule
{
    public static IServiceCollection AddQueriesModule(this IServiceCollection services)
    {
        services.AddScoped<IQueryOwnership, QueryOwnership>();
        services.AddScoped<ISharedQueryReader, SharedQueryReader>();
        services.AddScoped<IQueryCounts, QueryCounts>();
        services.AddScoped<SaveQueryHandler>();
        services.AddScoped<GetQueryHandler>();
        services.AddScoped<ListQueriesHandler>();
        services.AddScoped<UpdateQueryHandler>();
        services.AddScoped<DeleteQueryHandler>();
        services.AddScoped<SetQueryCollectionHandler>();
        return services;
    }

    public static RouteGroupBuilder MapQueriesModule(this RouteGroupBuilder api)
    {
        SaveQueryEndpoint.Map(api);
        ListQueriesEndpoint.Map(api);
        GetQueryEndpoint.Map(api);
        UpdateQueryEndpoint.Map(api);
        DeleteQueryEndpoint.Map(api);
        SetQueryCollectionEndpoint.Map(api);
        return api;
    }
}
