using Microsoft.AspNetCore.Http.HttpResults;
using Querylet.Api.Shared.Results;

namespace Querylet.Api.UnitTests.Shared;

public sealed class ResultMappingsTests
{
    [Theory]
    [InlineData(ErrorType.Validation, 400)]
    [InlineData(ErrorType.Unauthorized, 401)]
    [InlineData(ErrorType.Forbidden, 403)]
    [InlineData(ErrorType.NotFound, 404)]
    [InlineData(ErrorType.Conflict, 409)]
    [InlineData(ErrorType.Gone, 410)]
    public void Error_becomes_problem_with_status_type_and_code(ErrorType type, int status)
    {
        var error = new Error(type, "some-code", "What to fix.");

        var problem = Assert.IsType<ProblemHttpResult>(error.ToProblem());

        Assert.Equal(status, problem.StatusCode);
        Assert.Equal("https://querylet.dev/problems/some-code", problem.ProblemDetails.Type);
        Assert.Equal("What to fix.", problem.ProblemDetails.Detail);
        Assert.Equal("some-code", problem.ProblemDetails.Extensions["code"]);
    }

    [Fact]
    public void Success_uses_the_success_callback()
    {
        Result<int> result = 7;

        var http = result.ToHttp(value => TypedResults.Ok(value));

        Assert.Equal(7, Assert.IsType<Ok<int>>(http).Value);
    }

    [Fact]
    public void Failure_skips_the_success_callback()
    {
        Result<int> result = Error.Conflict("taken", "Already taken.");

        var http = result.ToHttp(_ => throw new InvalidOperationException("Must not run."));

        Assert.Equal(409, Assert.IsType<ProblemHttpResult>(http).StatusCode);
    }
}
