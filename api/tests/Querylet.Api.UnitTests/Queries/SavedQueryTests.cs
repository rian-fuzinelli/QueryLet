using Microsoft.Extensions.Time.Testing;
using Querylet.Api.Modules.Queries.Domain;

namespace Querylet.Api.UnitTests.Queries;

public sealed class SavedQueryTests
{
    private readonly FakeTimeProvider _clock = new(new DateTimeOffset(2026, 11, 26, 12, 0, 0, TimeSpan.Zero));
    private readonly Guid _account = Guid.NewGuid();

    private SavedQuery NewQuery(string sql = "select 1", string title = "Orders") =>
        SavedQuery.Create(_account, title, sql, Dialects.PostgreSql, FormattingPreferences.Default, null, _clock);

    [Fact]
    public void Sql_is_kept_exactly_as_sent()
    {
        const string sql = "  select 'ação 🚀'\r\nfrom t\n\twhere x = 1  ";

        Assert.Equal(sql, NewQuery(sql).Sql);
    }

    [Fact]
    public void Title_is_trimmed()
    {
        Assert.Equal("Orders", NewQuery(title: "  Orders \t").Title);
    }

    [Fact]
    public void Create_sets_both_dates()
    {
        var query = NewQuery();

        Assert.Equal(_clock.GetUtcNow(), query.CreatedAt);
        Assert.Equal(query.CreatedAt, query.UpdatedAt);
        Assert.Equal(_account, query.AccountId);
        Assert.Null(query.CollectionId);
    }

    [Fact]
    public void Update_changes_updated_at_only()
    {
        var query = NewQuery();
        var created = query.CreatedAt;
        _clock.Advance(TimeSpan.FromHours(1));
        var preferences = FormattingPreferences.Default with { KeywordCase = "lower" };

        query.Update("New title", "select 2", Dialects.MySql, preferences, _clock);

        Assert.Equal(created, query.CreatedAt);
        Assert.Equal(_clock.GetUtcNow(), query.UpdatedAt);
        Assert.Equal(("New title", "select 2", Dialects.MySql, preferences), (query.Title, query.Sql, query.Dialect, query.Preferences));
    }

    [Fact]
    public void Move_sets_and_clears_the_collection()
    {
        var query = NewQuery();
        var collection = Guid.NewGuid();

        query.MoveTo(collection, _clock);
        Assert.Equal(collection, query.CollectionId);

        query.MoveTo(null, _clock);
        Assert.Null(query.CollectionId);
    }

    [Fact]
    public void Unknown_dialect_is_rejected()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() =>
            SavedQuery.Create(_account, "t", "select 1", "cobol", FormattingPreferences.Default, null, _clock));
    }

    [Fact]
    public void Blank_sql_is_rejected()
    {
        Assert.Throws<ArgumentException>(() => NewQuery(sql: "   "));
    }

    [Fact]
    public void There_are_seven_dialects()
    {
        Assert.Equal(7, Dialects.All.Count);
        Assert.True(Dialects.IsKnown("tsql"));
        Assert.False(Dialects.IsKnown("TSQL"));
        Assert.False(Dialects.IsKnown(null));
    }
}
