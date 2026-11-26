using Microsoft.EntityFrameworkCore;
using Npgsql;
using Querylet.Api.IntegrationTests.Infrastructure;
using Querylet.Api.Modules.Collections.Domain;
using Querylet.Api.Modules.Queries.Domain;
using Querylet.Api.Modules.Shares.Domain;
using Querylet.Api.Modules.Users.Domain;

namespace Querylet.Api.IntegrationTests.Persistence;

public sealed class SchemaTests(QueryletApiFactory api) : IAsyncLifetime
{
    public async ValueTask InitializeAsync() => await api.ResetAsync();

    public ValueTask DisposeAsync() => ValueTask.CompletedTask;

    [Fact]
    public async Task Account_and_identity_round_trip()
    {
        var accountId = await api.AccountAsync("Ada", "ada@example.com", Provider.Google);

        var account = await api.WithDbAsync(db => db.Set<Account>().Include(a => a.Identities).SingleAsync(a => a.Id == accountId));

        Assert.Equal("Ada", account.DisplayName);
        Assert.Equal("ada@example.com", account.Email);
        var identity = Assert.Single(account.Identities);
        Assert.Equal(Provider.Google, identity.Provider);
        Assert.True(identity.EmailVerified);
    }

    [Fact]
    public async Task Query_round_trips_with_preferences_sql_and_version()
    {
        var accountId = await api.AccountAsync();
        const string sql = "select 'ação 🚀'\r\nfrom t\n\twhere a = 1  ";
        var preferences = new FormattingPreferences("lower", "tab", 2, "after", false);
        var query = SavedQuery.Create(accountId, "  Title ", sql, Dialects.TSql, preferences, null, api.Clock);
        await api.WithDbAsync(async db =>
        {
            db.Add(query);
            return await db.SaveChangesAsync();
        });

        var stored = await api.WithDbAsync(db => db.Set<SavedQuery>().AsNoTracking().SingleAsync(q => q.Id == query.Id));

        Assert.Equal(sql, stored.Sql);
        Assert.Equal("Title", stored.Title);
        Assert.Equal(Dialects.TSql, stored.Dialect);
        Assert.Equal(preferences, stored.Preferences);
        Assert.Equal(api.Clock.GetUtcNow(), stored.CreatedAt);
        Assert.NotEqual(0u, stored.Version);
    }

    [Fact]
    public async Task Version_changes_on_update()
    {
        var queryId = await api.QueryAsync(await api.AccountAsync());
        var before = await api.WithDbAsync(db => db.Set<SavedQuery>().AsNoTracking().Where(q => q.Id == queryId).Select(q => q.Version).SingleAsync());

        await api.WithDbAsync(async db =>
        {
            var query = await db.Set<SavedQuery>().SingleAsync(q => q.Id == queryId);
            query.Update("New", "select 2", Dialects.MySql, FormattingPreferences.Default, api.Clock);
            return await db.SaveChangesAsync();
        });

        var after = await api.WithDbAsync(db => db.Set<SavedQuery>().AsNoTracking().Where(q => q.Id == queryId).Select(q => q.Version).SingleAsync());
        Assert.NotEqual(before, after);
    }

    [Theory]
    [InlineData("dialect = 'cobol'")]
    [InlineData("keyword_case = 'loud'")]
    [InlineData("indentation = '8'")]
    [InlineData("lines_between_statements = 3")]
    [InlineData("logical_operator = 'middle'")]
    public async Task Check_constraints_reject_invalid_values(string assignment)
    {
        var queryId = await api.QueryAsync(await api.AccountAsync());

        var error = await Assert.ThrowsAsync<PostgresException>(() => api.WithDbAsync(db =>
#pragma warning disable EF1002 // Test-only SQL built from constant assignments.
            db.Database.ExecuteSqlRawAsync($"UPDATE queries SET {assignment} WHERE id = {{0}}", queryId)));
#pragma warning restore EF1002

        Assert.Equal(PostgresErrorCodes.CheckViolation, error.SqlState);
    }

    [Fact]
    public async Task Only_one_active_share_per_query()
    {
        var accountId = await api.AccountAsync();
        var queryId = await api.QueryAsync(accountId);
        await AddShareAsync(queryId, accountId, "token-1");

        var error = await Assert.ThrowsAsync<DbUpdateException>(() => AddShareAsync(queryId, accountId, "token-2"));

        Assert.Equal(PostgresErrorCodes.UniqueViolation, Assert.IsType<PostgresException>(error.InnerException).SqlState);
    }

    [Fact]
    public async Task Revoked_share_allows_a_new_active_one_and_keeps_its_token()
    {
        var accountId = await api.AccountAsync();
        var queryId = await api.QueryAsync(accountId);
        var first = await AddShareAsync(queryId, accountId, "token-1");
        await api.WithDbAsync(async db =>
        {
            (await db.Set<Share>().SingleAsync(s => s.Id == first)).Revoke(RevocationReason.Revoked, api.Clock);
            return await db.SaveChangesAsync();
        });

        await AddShareAsync(queryId, accountId, "token-2");

        var tombstone = await api.WithDbAsync(db => db.Set<Share>().AsNoTracking().SingleAsync(s => s.Token == "token-1"));
        Assert.False(tombstone.IsActive);
        Assert.Null(tombstone.QueryId);
        Assert.Equal(RevocationReason.Revoked, tombstone.RevocationReason);
    }

    [Fact]
    public async Task Deleting_a_query_with_an_active_share_is_refused_by_the_database()
    {
        var accountId = await api.AccountAsync();
        var queryId = await api.QueryAsync(accountId);
        await AddShareAsync(queryId, accountId, "token-1");

        var error = await Assert.ThrowsAsync<PostgresException>(() => api.WithDbAsync(db =>
            db.Set<SavedQuery>().Where(q => q.Id == queryId).ExecuteDeleteAsync()));

        Assert.Equal(PostgresErrorCodes.CheckViolation, error.SqlState);
    }

    [Fact]
    public async Task Deleting_a_collection_keeps_its_queries()
    {
        var accountId = await api.AccountAsync();
        var collectionId = await api.CollectionAsync(accountId);
        var queryId = await api.QueryAsync(accountId, collectionId: collectionId);

        await api.WithDbAsync(db => db.Set<Collection>().Where(c => c.Id == collectionId).ExecuteDeleteAsync());

        var query = await api.WithDbAsync(db => db.Set<SavedQuery>().AsNoTracking().SingleAsync(q => q.Id == queryId));
        Assert.Null(query.CollectionId);
    }

    [Fact]
    public async Task Deleting_an_account_removes_its_identities_collections_and_queries()
    {
        var accountId = await api.AccountAsync();
        await api.CollectionAsync(accountId);
        await api.QueryAsync(accountId);
        var otherAccount = await api.AccountAsync("Grace");
        await api.QueryAsync(otherAccount);

        await api.WithDbAsync(db => db.Set<Account>().Where(a => a.Id == accountId).ExecuteDeleteAsync());

        Assert.Equal(0, await api.WithDbAsync(db => db.Set<ExternalIdentity>().CountAsync(i => i.AccountId == accountId)));
        Assert.Equal(0, await api.WithDbAsync(db => db.Set<Collection>().CountAsync(c => c.AccountId == accountId)));
        Assert.Equal(0, await api.WithDbAsync(db => db.Set<SavedQuery>().CountAsync(q => q.AccountId == accountId)));
        Assert.Equal(1, await api.WithDbAsync(db => db.Set<SavedQuery>().CountAsync(q => q.AccountId == otherAccount)));
    }

    [Fact]
    public async Task Collection_names_are_unique_per_account_ignoring_case()
    {
        var accountId = await api.AccountAsync();
        await api.CollectionAsync(accountId, "Reports");
        await api.CollectionAsync(await api.AccountAsync("Grace"), "Reports");

        var error = await Assert.ThrowsAsync<DbUpdateException>(() => api.CollectionAsync(accountId, "REPORTS"));

        Assert.Equal(PostgresErrorCodes.UniqueViolation, Assert.IsType<PostgresException>(error.InnerException).SqlState);
    }

    private Task<Guid> AddShareAsync(Guid queryId, Guid accountId, string token) => api.WithDbAsync(async db =>
    {
        var share = Share.Create(queryId, accountId, token, api.Clock);
        db.Add(share);
        await db.SaveChangesAsync();
        return share.Id;
    });
}
