using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Querylet.Api.Modules.Queries.Domain;

namespace Querylet.Api.Modules.Queries.Persistence;

/// <summary>
/// The <c>queries</c> table. Foreign keys to <c>accounts</c> and <c>collections</c> live in the migration only,
/// so this module never references another module's entities (ADR-0009).
/// </summary>
internal sealed class SavedQueryConfiguration : IEntityTypeConfiguration<SavedQuery>
{
    public void Configure(EntityTypeBuilder<SavedQuery> builder)
    {
        builder.ToTable("queries", table =>
        {
            table.HasCheckConstraint("ck_queries_dialect", $"dialect IN ({InList(Dialects.All)})");
            table.HasCheckConstraint("ck_queries_keyword_case", $"keyword_case IN ({InList(FormattingPreferences.KeywordCases)})");
            table.HasCheckConstraint("ck_queries_indentation", $"indentation IN ({InList(FormattingPreferences.Indentations)})");
            table.HasCheckConstraint("ck_queries_lines_between_statements", "lines_between_statements IN (1, 2)");
            table.HasCheckConstraint("ck_queries_logical_operator", $"logical_operator IN ({InList(FormattingPreferences.LogicalOperators)})");
        });
        builder.HasKey(query => query.Id);
        builder.Property(query => query.Id).ValueGeneratedNever();
        builder.Property(query => query.Title).HasMaxLength(120).IsRequired();
        builder.Property(query => query.Sql).HasColumnType("text").IsRequired();
        builder.Property(query => query.Dialect).HasMaxLength(20).IsRequired();
        builder.Property(query => query.Version).IsRowVersion().HasColumnName("xmin");
        builder.ComplexProperty(query => query.Preferences, preferences =>
        {
            preferences.Property(p => p.KeywordCase).HasColumnName("keyword_case").HasMaxLength(5);
            preferences.Property(p => p.Indentation).HasColumnName("indentation").HasMaxLength(3);
            preferences.Property(p => p.LinesBetweenStatements).HasColumnName("lines_between_statements").HasColumnType("smallint");
            preferences.Property(p => p.LogicalOperator).HasColumnName("logical_operator").HasMaxLength(6);
            preferences.Property(p => p.CaseDataTypes).HasColumnName("case_data_types");
        });
        builder.HasIndex(query => new { query.AccountId, query.UpdatedAt, query.Id }).IsDescending(false, true, true);
        builder.HasIndex(query => new { query.AccountId, query.CollectionId, query.UpdatedAt, query.Id }).IsDescending(false, false, true, true);
    }

    private static string InList(IEnumerable<string> values) => string.Join(", ", values.Select(value => $"'{value}'"));
}
