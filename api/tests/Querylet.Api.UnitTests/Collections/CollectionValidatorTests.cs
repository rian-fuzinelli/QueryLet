using Querylet.Api.Modules.Collections.Features;
using Querylet.Api.Shared.Options;
using MsOptions = Microsoft.Extensions.Options.Options;

namespace Querylet.Api.UnitTests.Collections;

public sealed class CollectionValidatorTests
{
    private static readonly CreateCollectionValidator Create = new(MsOptions.Create(new QueryletOptions()));
    private static readonly RenameCollectionValidator Rename = new(MsOptions.Create(new QueryletOptions()));

    [Fact]
    public void Name_of_80_passes_and_81_fails()
    {
        Assert.True(Create.Validate(new CreateCollectionRequest(new string('a', 80))).IsValid);
        Assert.False(Create.Validate(new CreateCollectionRequest(new string('a', 81))).IsValid);
    }

    [Fact]
    public void Name_length_ignores_surrounding_spaces() =>
        Assert.True(Create.Validate(new CreateCollectionRequest("   " + new string('a', 80) + " ")).IsValid);

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Blank_name_fails(string? name) => Assert.False(Create.Validate(new CreateCollectionRequest(name)).IsValid);

    [Fact]
    public void Rename_requires_a_version()
    {
        Assert.False(Rename.Validate(new RenameCollectionRequest("Name", null)).IsValid);
        Assert.True(Rename.Validate(new RenameCollectionRequest("Name", 1)).IsValid);
    }
}
