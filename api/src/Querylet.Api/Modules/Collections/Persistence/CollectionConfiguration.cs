using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Querylet.Api.Modules.Collections.Domain;

namespace Querylet.Api.Modules.Collections.Persistence;

/// <summary>The <c>collections</c> table. The foreign key to <c>accounts</c> lives in the migration (ADR-0009).</summary>
internal sealed class CollectionConfiguration : IEntityTypeConfiguration<Collection>
{
    public void Configure(EntityTypeBuilder<Collection> builder)
    {
        builder.ToTable("collections");
        builder.HasKey(collection => collection.Id);
        builder.Property(collection => collection.Id).ValueGeneratedNever();
        builder.Property(collection => collection.Name).HasMaxLength(80).IsRequired();
        builder.Property(collection => collection.NormalizedName).HasMaxLength(80).IsRequired();
        builder.Property(collection => collection.Version).IsRowVersion().HasColumnName("xmin");
        builder.HasIndex(collection => new { collection.AccountId, collection.NormalizedName }).IsUnique();
        builder.HasIndex(collection => new { collection.AccountId, collection.UpdatedAt, collection.Id }).IsDescending(false, true, true);
    }
}
