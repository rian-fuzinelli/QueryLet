using Microsoft.Extensions.Options;

namespace Querylet.Api.Shared.Options;

public sealed class QueryletOptions
{
    public const string Section = "Querylet";

    public AppOptions App { get; init; } = new();

    /// <summary>Where the web app shows a shared query, e.g. https://querylet.dev/s/ (must end with '/').</summary>
    public Uri? PublicShareBaseUrl { get; init; }

    /// <summary>Directory for Data Protection keys. Required outside Development and tests.</summary>
    public string? DataProtectionKeysPath { get; init; }

    public LimitsOptions Limits { get; init; } = new();
}

public sealed class AppOptions
{
    /// <summary>Origin of the web app, e.g. https://querylet.dev. Used for CORS and sign-in return URLs.</summary>
    public Uri? Origin { get; init; }
}

public sealed class LimitsOptions
{
    public int MaxQueriesPerAccount { get; init; } = 1000;

    public int MaxCollectionsPerAccount { get; init; } = 100;

    public int MaxSqlLength { get; init; } = 200_000;

    public int MaxTitleLength { get; init; } = 120;

    public int MaxCollectionNameLength { get; init; } = 80;
}

public sealed class QueryletOptionsValidator : IValidateOptions<QueryletOptions>
{
    public ValidateOptionsResult Validate(string? name, QueryletOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);
        var failures = new List<string>();

        if (options.App.Origin is not { IsAbsoluteUri: true } origin || origin.AbsolutePath != "/")
        {
            failures.Add("Querylet:App:Origin must be an absolute origin such as https://querylet.dev.");
        }

        if (options.PublicShareBaseUrl is not { IsAbsoluteUri: true } shareBase || !shareBase.AbsolutePath.EndsWith('/'))
        {
            failures.Add("Querylet:PublicShareBaseUrl must be an absolute URL ending with '/'.");
        }

        var limits = options.Limits;
        if (limits.MaxQueriesPerAccount <= 0 || limits.MaxCollectionsPerAccount <= 0 || limits.MaxSqlLength <= 0
            || limits.MaxTitleLength <= 0 || limits.MaxCollectionNameLength <= 0)
        {
            failures.Add("Querylet:Limits values must be positive.");
        }

        return failures.Count == 0 ? ValidateOptionsResult.Success : ValidateOptionsResult.Fail(failures);
    }
}
