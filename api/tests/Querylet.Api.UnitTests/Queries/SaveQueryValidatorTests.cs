using Querylet.Api.Modules.Queries.Features.Common;
using Querylet.Api.Modules.Queries.Features.SaveQuery;
using Querylet.Api.Modules.Queries.Features.UpdateQuery;
using Querylet.Api.Shared.Options;
using MsOptions = Microsoft.Extensions.Options.Options;

namespace Querylet.Api.UnitTests.Queries;

public sealed class SaveQueryValidatorTests
{
    private static readonly PreferencesDto Preferences = new("upper", "2", 1, "before", true);
    private static readonly SaveQueryValidator Validator = new(MsOptions.Create(new QueryletOptions()));

    private static SaveQueryRequest Request(string? title = "Orders", string? sql = "select 1", string? dialect = "postgresql", PreferencesDto? preferences = null) =>
        new(title, sql, dialect, preferences ?? Preferences, null);

    private static IEnumerable<string> FailedFields(SaveQueryRequest request) =>
        Validator.Validate(request).Errors.Select(e => e.PropertyName);

    [Fact]
    public void Valid_request_passes() => Assert.True(Validator.Validate(Request()).IsValid);

    [Fact]
    public void Title_of_120_passes_and_121_fails()
    {
        Assert.True(Validator.Validate(Request(title: new string('a', 120))).IsValid);
        Assert.Contains("title", FailedFields(Request(title: new string('a', 121))));
    }

    [Fact]
    public void Title_length_ignores_surrounding_spaces()
    {
        Assert.True(Validator.Validate(Request(title: "  " + new string('a', 120) + "  ")).IsValid);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Blank_title_fails(string? title) => Assert.Contains("title", FailedFields(Request(title: title)));

    [Fact]
    public void Sql_of_200000_passes_and_200001_fails()
    {
        Assert.True(Validator.Validate(Request(sql: new string('x', 200_000))).IsValid);
        Assert.Contains("sql", FailedFields(Request(sql: new string('x', 200_001))));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData(" \n\t ")]
    public void Blank_sql_fails(string? sql) => Assert.Contains("sql", FailedFields(Request(sql: sql)));

    [Theory]
    [InlineData("cobol")]
    [InlineData("PostgreSQL")]
    [InlineData(null)]
    public void Unknown_dialect_fails(string? dialect) => Assert.Contains("dialect", FailedFields(Request(dialect: dialect)));

    [Theory]
    [InlineData("postgresql")]
    [InlineData("mysql")]
    [InlineData("mariadb")]
    [InlineData("sqlite")]
    [InlineData("tsql")]
    [InlineData("oracle")]
    [InlineData("db2")]
    public void Every_dialect_passes(string dialect) => Assert.True(Validator.Validate(Request(dialect: dialect)).IsValid);

    [Fact]
    public void Invalid_preferences_name_the_field()
    {
        var fields = FailedFields(Request(preferences: new PreferencesDto("loud", "8", 3, "middle", true))).ToList();

        Assert.Contains("preferences.keywordCase", fields);
        Assert.Contains("preferences.indentation", fields);
        Assert.Contains("preferences.linesBetweenStatements", fields);
        Assert.Contains("preferences.logicalOperator", fields);
    }

    [Fact]
    public void Missing_preferences_fail()
    {
        var request = new SaveQueryRequest("t", "select 1", "postgresql", null, null);

        Assert.Contains("preferences", Validator.Validate(request).Errors.Select(e => e.PropertyName));
    }

    [Theory]
    [InlineData(null, false)]
    [InlineData(-1L, false)]
    [InlineData(0L, true)]
    [InlineData(4294967295L, true)]
    [InlineData(4294967296L, false)]
    public void Update_requires_a_valid_version(long? version, bool valid)
    {
        var validator = new UpdateQueryValidator(MsOptions.Create(new QueryletOptions()));

        var result = validator.Validate(new UpdateQueryRequest("t", "select 1", "postgresql", Preferences, version));

        Assert.Equal(valid, result.IsValid);
    }
}
