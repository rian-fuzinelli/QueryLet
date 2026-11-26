namespace Querylet.Api.Modules.Queries.Domain;

/// <summary>A query a person saved. The SQL is kept exactly as sent (FR-012).</summary>
public sealed class SavedQuery
{
    private SavedQuery()
    {
        Title = string.Empty;
        Sql = string.Empty;
        Dialect = Dialects.PostgreSql;
        Preferences = FormattingPreferences.Default;
    }

    public Guid Id { get; private set; }

    public Guid AccountId { get; private set; }

    public Guid? CollectionId { get; private set; }

    public string Title { get; private set; }

    public string Sql { get; private set; }

    public string Dialect { get; private set; }

    public FormattingPreferences Preferences { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    /// <summary>Concurrency token (PostgreSQL <c>xmin</c>), exposed as <c>version</c>.</summary>
    public uint Version { get; private set; }

    public static SavedQuery Create(
        Guid accountId,
        string title,
        string sql,
        string dialect,
        FormattingPreferences preferences,
        Guid? collectionId,
        TimeProvider clock)
    {
        ArgumentNullException.ThrowIfNull(clock);
        var now = clock.GetUtcNow();
        var query = new SavedQuery { Id = Guid.NewGuid(), AccountId = accountId, CollectionId = collectionId, CreatedAt = now };
        query.SetContent(title, sql, dialect, preferences);
        query.UpdatedAt = now;
        return query;
    }

    public void Update(string title, string sql, string dialect, FormattingPreferences preferences, TimeProvider clock)
    {
        ArgumentNullException.ThrowIfNull(clock);
        SetContent(title, sql, dialect, preferences);
        UpdatedAt = clock.GetUtcNow();
    }

    public void MoveTo(Guid? collectionId, TimeProvider clock)
    {
        ArgumentNullException.ThrowIfNull(clock);
        CollectionId = collectionId;
        UpdatedAt = clock.GetUtcNow();
    }

    private void SetContent(string title, string sql, string dialect, FormattingPreferences preferences)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(title);
        ArgumentException.ThrowIfNullOrWhiteSpace(sql);
        ArgumentNullException.ThrowIfNull(preferences);
        if (!Dialects.IsKnown(dialect))
        {
            throw new ArgumentOutOfRangeException(nameof(dialect), dialect, "Unknown dialect.");
        }

        Title = title.Trim();
        Sql = sql;
        Dialect = dialect;
        Preferences = preferences;
    }
}
