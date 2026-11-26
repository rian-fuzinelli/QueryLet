using FluentValidation;
using Querylet.Api.Modules.Queries.Domain;
using Querylet.Api.Shared.Options;

namespace Querylet.Api.Modules.Queries.Features.Common;

public sealed record PreferencesDto(
    string KeywordCase,
    string Indentation,
    int LinesBetweenStatements,
    string LogicalOperator,
    bool CaseDataTypes)
{
    public FormattingPreferences ToDomain() => new(KeywordCase, Indentation, LinesBetweenStatements, LogicalOperator, CaseDataTypes);

    public static PreferencesDto From(FormattingPreferences preferences)
    {
        ArgumentNullException.ThrowIfNull(preferences);
        return new(preferences.KeywordCase, preferences.Indentation, preferences.LinesBetweenStatements, preferences.LogicalOperator, preferences.CaseDataTypes);
    }
}

public sealed record QueryResponse(
    Guid Id,
    string Title,
    string Sql,
    string Dialect,
    PreferencesDto Preferences,
    Guid? CollectionId,
    bool HasActiveShare,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    long Version)
{
    public static QueryResponse From(SavedQuery query, bool hasActiveShare)
    {
        ArgumentNullException.ThrowIfNull(query);
        return new(
            query.Id,
            query.Title,
            query.Sql,
            query.Dialect,
            PreferencesDto.From(query.Preferences),
            query.CollectionId,
            hasActiveShare,
            query.CreatedAt,
            query.UpdatedAt,
            query.Version);
    }
}

/// <summary>Validation rules shared by saving and updating a query (FR-011, FR-016, FR-017).</summary>
public static class QueryContentRules
{
    public static void Apply<T>(
        AbstractValidator<T> validator,
        Func<T, string?> title,
        Func<T, string?> sql,
        Func<T, string?> dialect,
        Func<T, PreferencesDto?> preferences,
        LimitsOptions limits)
    {
        ArgumentNullException.ThrowIfNull(validator);
        ArgumentNullException.ThrowIfNull(limits);

        validator.RuleFor(request => title(request))
            .Must(value => !string.IsNullOrWhiteSpace(value)).WithMessage("Give the query a title.")
            .Must(value => value is null || value.Trim().Length <= limits.MaxTitleLength)
            .WithMessage($"The title can have at most {limits.MaxTitleLength} characters.")
            .OverridePropertyName("title");

        validator.RuleFor(request => sql(request))
            .Must(value => !string.IsNullOrWhiteSpace(value)).WithMessage("The SQL cannot be empty.")
            .Must(value => value is null || value.Length <= limits.MaxSqlLength)
            .WithMessage($"The SQL can have at most {limits.MaxSqlLength} characters.")
            .OverridePropertyName("sql");

        validator.RuleFor(request => dialect(request))
            .Must(Dialects.IsKnown)
            .WithMessage($"Use one of: {string.Join(", ", Dialects.All)}.")
            .OverridePropertyName("dialect");

        validator.RuleFor(request => preferences(request))
            .NotNull().WithMessage("Send the formatting preferences.")
            .OverridePropertyName("preferences");

        validator.When(request => preferences(request) is not null, () =>
        {
            validator.RuleFor(request => preferences(request)!.KeywordCase)
                .Must(value => FormattingPreferences.KeywordCases.Contains(value))
                .WithMessage("Use 'upper' or 'lower'.")
                .OverridePropertyName("preferences.keywordCase");
            validator.RuleFor(request => preferences(request)!.Indentation)
                .Must(value => FormattingPreferences.Indentations.Contains(value))
                .WithMessage("Use '2', '4' or 'tab'.")
                .OverridePropertyName("preferences.indentation");
            validator.RuleFor(request => preferences(request)!.LinesBetweenStatements)
                .Must(value => FormattingPreferences.LinesBetweenStatementsValues.Contains(value))
                .WithMessage("Use 1 or 2.")
                .OverridePropertyName("preferences.linesBetweenStatements");
            validator.RuleFor(request => preferences(request)!.LogicalOperator)
                .Must(value => FormattingPreferences.LogicalOperators.Contains(value))
                .WithMessage("Use 'before' or 'after'.")
                .OverridePropertyName("preferences.logicalOperator");
        });
    }

    public static bool IsVersion(long? version) => version is >= 0 and <= uint.MaxValue;
}
