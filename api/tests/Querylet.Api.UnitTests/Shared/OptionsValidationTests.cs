using Querylet.Api.Shared.Options;

namespace Querylet.Api.UnitTests.Shared;

public sealed class OptionsValidationTests
{
    private static readonly QueryletOptionsValidator Validator = new();

    private static QueryletOptions Valid(LimitsOptions? limits = null) => new()
    {
        App = new AppOptions { Origin = new Uri("https://querylet.dev") },
        PublicShareBaseUrl = new Uri("https://querylet.dev/s/"),
        Limits = limits ?? new LimitsOptions(),
    };

    [Fact]
    public void Accepts_valid_options_with_spec_defaults()
    {
        var options = Valid();

        Assert.True(Validator.Validate(null, options).Succeeded);
        Assert.Equal(1000, options.Limits.MaxQueriesPerAccount);
        Assert.Equal(100, options.Limits.MaxCollectionsPerAccount);
        Assert.Equal(200_000, options.Limits.MaxSqlLength);
        Assert.Equal(120, options.Limits.MaxTitleLength);
        Assert.Equal(80, options.Limits.MaxCollectionNameLength);
    }

    [Fact]
    public void Rejects_missing_origin()
    {
        var options = new QueryletOptions { PublicShareBaseUrl = new Uri("https://querylet.dev/s/") };

        Assert.True(Validator.Validate(null, options).Failed);
    }

    [Fact]
    public void Rejects_origin_with_a_path()
    {
        var options = new QueryletOptions
        {
            App = new AppOptions { Origin = new Uri("https://querylet.dev/app/") },
            PublicShareBaseUrl = new Uri("https://querylet.dev/s/"),
        };

        Assert.True(Validator.Validate(null, options).Failed);
    }

    [Fact]
    public void Rejects_share_base_without_trailing_slash()
    {
        var options = new QueryletOptions
        {
            App = new AppOptions { Origin = new Uri("https://querylet.dev") },
            PublicShareBaseUrl = new Uri("https://querylet.dev/s"),
        };

        Assert.True(Validator.Validate(null, options).Failed);
    }

    [Fact]
    public void Rejects_non_positive_limits()
    {
        Assert.True(Validator.Validate(null, Valid(new LimitsOptions { MaxSqlLength = 0 })).Failed);
    }
}
