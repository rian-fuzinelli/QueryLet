using Querylet.Api.Shared.Persistence;

namespace Querylet.Api.UnitTests.Shared;

public sealed class SnakeCaseConventionTests
{
    [Theory]
    [InlineData("Queries", "queries")]
    [InlineData("SavedQuery", "saved_query")]
    [InlineData("AccountId", "account_id")]
    [InlineData("PK_Queries", "pk_queries")]
    [InlineData("IX_Queries_AccountId_UpdatedAt", "ix_queries_account_id_updated_at")]
    [InlineData("Preferences_KeywordCase", "preferences_keyword_case")]
    [InlineData("SQLText", "sql_text")]
    [InlineData("xmin", "xmin")]
    [InlineData("already_snake", "already_snake")]
    public void Converts_names(string input, string expected) =>
        Assert.Equal(expected, SnakeCaseConvention.ToSnakeCase(input));
}
