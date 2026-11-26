using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Querylet.Api.Modules.Users.Domain;

namespace Querylet.Api.Modules.Users.Persistence;

internal sealed class AccountConfiguration : IEntityTypeConfiguration<Account>
{
    public void Configure(EntityTypeBuilder<Account> builder)
    {
        builder.ToTable("accounts");
        builder.HasKey(account => account.Id);
        builder.Property(account => account.Id).ValueGeneratedNever();
        builder.Property(account => account.DisplayName).HasMaxLength(Account.MaxDisplayNameLength).IsRequired();
        builder.Property(account => account.Email).HasMaxLength(320);
        builder.HasMany(account => account.Identities)
            .WithOne()
            .HasForeignKey(identity => identity.AccountId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(account => account.Identities).UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}

internal sealed class ExternalIdentityConfiguration : IEntityTypeConfiguration<ExternalIdentity>
{
    public void Configure(EntityTypeBuilder<ExternalIdentity> builder)
    {
        builder.ToTable("external_identities", table =>
            table.HasCheckConstraint("ck_external_identities_provider", "provider IN ('google','github')"));
        builder.HasKey(identity => identity.Id);
        builder.Property(identity => identity.Id).ValueGeneratedNever();
        builder.Property(identity => identity.Provider)
            .HasConversion(provider => ProviderNames.ToWire(provider), value => ProviderNames.FromWire(value))
            .HasMaxLength(20);
        builder.Property(identity => identity.ProviderUserId).HasMaxLength(100).IsRequired();
        builder.Property(identity => identity.Email).HasMaxLength(320);
        builder.HasIndex(identity => new { identity.Provider, identity.ProviderUserId }).IsUnique();
    }
}

public static class ProviderNames
{
    public const string Google = "google";
    public const string GitHub = "github";

    public static string ToWire(Provider provider) => provider switch
    {
        Provider.Google => Google,
        Provider.GitHub => GitHub,
        _ => throw new ArgumentOutOfRangeException(nameof(provider), provider, null),
    };

    public static Provider FromWire(string value) => value switch
    {
        Google => Provider.Google,
        GitHub => Provider.GitHub,
        _ => throw new ArgumentOutOfRangeException(nameof(value), value, null),
    };

    public static bool TryParse(string? value, out Provider provider)
    {
        provider = default;
        if (value is not (Google or GitHub))
        {
            return false;
        }

        provider = FromWire(value);
        return true;
    }
}
