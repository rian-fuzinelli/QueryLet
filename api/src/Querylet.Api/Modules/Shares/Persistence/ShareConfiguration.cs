using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Querylet.Api.Modules.Shares.Domain;

namespace Querylet.Api.Modules.Shares.Persistence;

/// <summary>
/// The <c>shares</c> table. At most one active link per query; revoked links stay as tombstones (research D-07).
/// Foreign keys to <c>queries</c> and <c>accounts</c> (ON DELETE SET NULL) live in the migration (ADR-0009).
/// </summary>
internal sealed class ShareConfiguration : IEntityTypeConfiguration<Share>
{
    public void Configure(EntityTypeBuilder<Share> builder)
    {
        builder.ToTable("shares", table =>
        {
            table.HasCheckConstraint("ck_shares_revocation_consistent", "(revoked_at IS NULL) = (revocation_reason IS NULL)");
            table.HasCheckConstraint("ck_shares_active_has_owner", "revoked_at IS NOT NULL OR (query_id IS NOT NULL AND account_id IS NOT NULL)");
            table.HasCheckConstraint("ck_shares_revocation_reason", "revocation_reason IN ('revoked','query_deleted','account_deleted')");
        });
        builder.HasKey(share => share.Id);
        builder.Property(share => share.Id).ValueGeneratedNever();
        builder.Property(share => share.Token).HasMaxLength(64).IsRequired();
        builder.Property(share => share.RevocationReason)
            .HasConversion(
                reason => reason == null ? null : RevocationReasonNames.ToWire(reason.Value),
                value => value == null ? null : RevocationReasonNames.FromWire(value))
            .HasMaxLength(20);
        builder.Ignore(share => share.IsActive);
        builder.HasIndex(share => share.Token).IsUnique();
        builder.HasIndex(share => share.QueryId).IsUnique().HasFilter("revoked_at IS NULL").HasDatabaseName("ux_shares_active_query");
        builder.HasIndex(share => share.AccountId);
    }
}

internal static class RevocationReasonNames
{
    public static string ToWire(RevocationReason reason) => reason switch
    {
        RevocationReason.Revoked => "revoked",
        RevocationReason.QueryDeleted => "query_deleted",
        RevocationReason.AccountDeleted => "account_deleted",
        _ => throw new ArgumentOutOfRangeException(nameof(reason), reason, null),
    };

    public static RevocationReason FromWire(string value) => value switch
    {
        "revoked" => RevocationReason.Revoked,
        "query_deleted" => RevocationReason.QueryDeleted,
        "account_deleted" => RevocationReason.AccountDeleted,
        _ => throw new ArgumentOutOfRangeException(nameof(value), value, null),
    };
}
