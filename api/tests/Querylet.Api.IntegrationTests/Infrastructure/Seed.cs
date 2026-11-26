using Querylet.Api.Modules.Collections.Domain;
using Querylet.Api.Modules.Queries.Domain;
using Querylet.Api.Modules.Users.Domain;

namespace Querylet.Api.IntegrationTests.Infrastructure;

/// <summary>Writes test data straight to the database.</summary>
public static class Seed
{
    public static async Task<Guid> AccountAsync(this QueryletApiFactory api, string name = "Ada", string? email = "ada@example.com", Provider provider = Provider.GitHub)
    {
        ArgumentNullException.ThrowIfNull(api);
        var profile = new ExternalProfile(provider, Guid.NewGuid().ToString("N"), name, null, email, email is not null);
        var account = Account.Create(profile, api.Clock);
        return await api.WithDbAsync(async db =>
        {
            db.Add(account);
            await db.SaveChangesAsync();
            return account.Id;
        });
    }

    public static async Task<Guid> QueryAsync(this QueryletApiFactory api, Guid accountId, string title = "Orders", string sql = "select * from orders", Guid? collectionId = null)
    {
        ArgumentNullException.ThrowIfNull(api);
        var query = SavedQuery.Create(accountId, title, sql, Dialects.PostgreSql, FormattingPreferences.Default, collectionId, api.Clock);
        return await api.WithDbAsync(async db =>
        {
            db.Add(query);
            await db.SaveChangesAsync();
            return query.Id;
        });
    }

    public static async Task<Guid> CollectionAsync(this QueryletApiFactory api, Guid accountId, string name = "Reports")
    {
        ArgumentNullException.ThrowIfNull(api);
        var collection = Collection.Create(accountId, name, api.Clock);
        return await api.WithDbAsync(async db =>
        {
            db.Add(collection);
            await db.SaveChangesAsync();
            return collection.Id;
        });
    }
}
