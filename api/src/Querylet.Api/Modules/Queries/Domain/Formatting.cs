namespace Querylet.Api.Modules.Queries.Domain;

/// <summary>The dialects of the web formatter (src/features/sql-formatter/dialects.ts). Both sides MUST change together.</summary>
public static class Dialects
{
    public const string PostgreSql = "postgresql";
    public const string MySql = "mysql";
    public const string MariaDb = "mariadb";
    public const string Sqlite = "sqlite";
    public const string TSql = "tsql";
    public const string Oracle = "oracle";
    public const string Db2 = "db2";

    public static readonly IReadOnlyList<string> All = [PostgreSql, MySql, MariaDb, Sqlite, TSql, Oracle, Db2];

    public static bool IsKnown(string? value) => value is not null && All.Contains(value, StringComparer.Ordinal);
}

/// <summary>The formatting preferences of the web formatter (src/features/sql-formatter/preferences.ts).</summary>
public sealed record FormattingPreferences(
    string KeywordCase,
    string Indentation,
    int LinesBetweenStatements,
    string LogicalOperator,
    bool CaseDataTypes)
{
    public static readonly IReadOnlyList<string> KeywordCases = ["upper", "lower"];
    public static readonly IReadOnlyList<string> Indentations = ["2", "4", "tab"];
    public static readonly IReadOnlyList<int> LinesBetweenStatementsValues = [1, 2];
    public static readonly IReadOnlyList<string> LogicalOperators = ["before", "after"];

    public static readonly FormattingPreferences Default = new("upper", "2", 1, "before", true);
}
