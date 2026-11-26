using Microsoft.Extensions.Time.Testing;
using Querylet.Api.Modules.Collections.Domain;

namespace Querylet.Api.UnitTests.Collections;

public sealed class CollectionTests
{
    private readonly FakeTimeProvider _clock = new(new DateTimeOffset(2026, 11, 26, 12, 0, 0, TimeSpan.Zero));

    [Fact]
    public void Create_trims_and_normalizes_the_name()
    {
        var collection = Collection.Create(Guid.NewGuid(), "  Relatórios ", _clock);

        Assert.Equal("Relatórios", collection.Name);
        Assert.Equal("RELATÓRIOS", collection.NormalizedName);
        Assert.Equal(collection.CreatedAt, collection.UpdatedAt);
    }

    [Fact]
    public void Names_that_differ_only_in_case_normalize_the_same()
    {
        Assert.Equal(Collection.Normalize("reports"), Collection.Normalize(" REPORTS "));
    }

    [Fact]
    public void Rename_updates_name_and_time()
    {
        var collection = Collection.Create(Guid.NewGuid(), "Old", _clock);
        _clock.Advance(TimeSpan.FromMinutes(5));

        collection.Rename("New", _clock);

        Assert.Equal("New", collection.Name);
        Assert.Equal("NEW", collection.NormalizedName);
        Assert.Equal(_clock.GetUtcNow(), collection.UpdatedAt);
        Assert.NotEqual(collection.CreatedAt, collection.UpdatedAt);
    }

    [Fact]
    public void Blank_name_is_rejected()
    {
        Assert.Throws<ArgumentException>(() => Collection.Create(Guid.NewGuid(), " ", _clock));
    }
}
