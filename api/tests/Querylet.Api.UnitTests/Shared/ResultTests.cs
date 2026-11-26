using Querylet.Api.Shared.Results;

namespace Querylet.Api.UnitTests.Shared;

public sealed class ResultTests
{
    private static readonly Error SomeError = Error.NotFound("thing-not-found", "No such thing.");

    [Fact]
    public void Success_has_value_and_no_error()
    {
        Result<int> result = 42;

        Assert.True(result.IsSuccess);
        Assert.Equal(42, result.Value);
        Assert.Throws<InvalidOperationException>(() => result.Error);
    }

    [Fact]
    public void Failure_has_error_and_no_value()
    {
        Result<int> result = SomeError;

        Assert.True(result.IsFailure);
        Assert.Equal(SomeError, result.Error);
        Assert.Throws<InvalidOperationException>(() => result.Value);
    }

    [Fact]
    public void Non_generic_result_converts_from_error()
    {
        Result result = SomeError;

        Assert.True(result.IsFailure);
        Assert.True(Result.Success().IsSuccess);
    }

    [Theory]
    [InlineData(ErrorType.Validation)]
    [InlineData(ErrorType.NotFound)]
    [InlineData(ErrorType.Gone)]
    public void Factories_set_the_type(ErrorType type)
    {
        var error = type switch
        {
            ErrorType.Validation => Error.Validation("c", "m"),
            ErrorType.NotFound => Error.NotFound("c", "m"),
            _ => Error.Gone("c", "m"),
        };

        Assert.Equal(type, error.Type);
    }
}
