using System.Text.RegularExpressions;
using Querylet.Api.Modules.Queries.Domain;

namespace Querylet.Api.IntegrationTests.Contracts;

/// <summary>
/// The API accepts exactly the dialects and preferences of the web formatter. If someone adds a value on
/// one side only, this fails (constitution, technical constraints).
/// </summary>
public sealed partial class FrontendContractTests
{
    private static string RepositoryFile(string relativePath)
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null && !File.Exists(Path.Combine(directory.FullName, "package.json")))
        {
            directory = directory.Parent;
        }

        Assert.NotNull(directory);
        return File.ReadAllText(Path.Combine(directory.FullName, relativePath));
    }

    private static string[] UnionValues(string source, string typeName)
    {
        var match = Regex.Match(source, $@"export type {typeName} = ([^\n]+)");
        Assert.True(match.Success, $"Type {typeName} not found.");
        return QuotedValue().Matches(match.Groups[1].Value).Select(m => m.Groups[1].Value).Order(StringComparer.Ordinal).ToArray();
    }

    [Fact]
    public void Dialects_match_the_web_formatter()
    {
        var source = RepositoryFile("src/features/sql-formatter/dialects.ts");

        Assert.Equal(Dialects.All.Order(StringComparer.Ordinal), UnionValues(source, "DialectId"));
    }

    [Fact]
    public void Preferences_match_the_web_formatter()
    {
        var source = RepositoryFile("src/features/sql-formatter/preferences.ts");

        Assert.Equal(FormattingPreferences.KeywordCases.Order(StringComparer.Ordinal), UnionValues(source, "KeywordCase"));
        Assert.Equal(FormattingPreferences.Indentations.Order(StringComparer.Ordinal), UnionValues(source, "Indentation"));
        Assert.Equal(FormattingPreferences.LogicalOperators.Order(StringComparer.Ordinal), UnionValues(source, "LogicalOperatorPlacement"));
        Assert.Contains("linesBetweenStatements: 1 | 2", source, StringComparison.Ordinal);
        Assert.Equal([1, 2], FormattingPreferences.LinesBetweenStatementsValues);
        Assert.Contains("caseDataTypes: boolean", source, StringComparison.Ordinal);
    }

    [GeneratedRegex("'([^']+)'")]
    private static partial Regex QuotedValue();
}
