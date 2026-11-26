using System.Diagnostics.CodeAnalysis;

namespace Querylet.Api.Modules.Collections.Domain;

/// <summary>A named group of one person's queries. Names are unique per person, ignoring case (FR-031).</summary>
[SuppressMessage("Naming", "CA1711", Justification = "Named after the product concept (a collection of queries); it is an entity, not a .NET collection type.")]
public sealed class Collection
{
    private Collection()
    {
        Name = string.Empty;
        NormalizedName = string.Empty;
    }

    public Guid Id { get; private set; }

    public Guid AccountId { get; private set; }

    public string Name { get; private set; }

    public string NormalizedName { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public uint Version { get; private set; }

    public static Collection Create(Guid accountId, string name, TimeProvider clock)
    {
        ArgumentNullException.ThrowIfNull(clock);
        var now = clock.GetUtcNow();
        var collection = new Collection { Id = Guid.NewGuid(), AccountId = accountId, CreatedAt = now };
        collection.Rename(name, clock);
        return collection;
    }

    public void Rename(string name, TimeProvider clock)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(name);
        ArgumentNullException.ThrowIfNull(clock);
        Name = name.Trim();
        NormalizedName = Normalize(name);
        UpdatedAt = clock.GetUtcNow();
    }

    public static string Normalize(string name)
    {
        ArgumentNullException.ThrowIfNull(name);
        return name.Trim().ToUpperInvariant();
    }
}
