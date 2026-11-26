using Querylet.Api.Modules.Collections;
using Querylet.Api.Modules.Queries;
using Querylet.Api.Modules.Shares;
using Querylet.Api.Modules.Users;
using Querylet.Api.Shared.Http;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddQueryletPlatform(builder.Configuration, builder.Environment);
builder.Services.AddUsersModule(builder.Configuration);
builder.Services.AddQueriesModule();
builder.Services.AddCollectionsModule();
builder.Services.AddSharesModule();

var app = builder.Build();

app.UseQueryletPlatform();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/health", () => TypedResults.Ok()).AllowAnonymous();

app.MapGroup("/api")
    .AddEndpointFilter<ClientHeaderFilter>()
    .RequireAuthorization()
    .MapUsersModule()
    .MapQueriesModule()
    .MapCollectionsModule()
    .MapSharesModule();

await app.MigrateDatabaseAsync();
await app.RunAsync();
