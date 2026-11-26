using FluentValidation;
using Microsoft.AspNetCore.Http.HttpResults;
using Querylet.Api.Shared.Validation;

namespace Querylet.Api.UnitTests.Shared;

public sealed class ValidationFilterTests
{
    private sealed record SampleRequest(string Name);

    private sealed class SampleValidator : AbstractValidator<SampleRequest>
    {
        public SampleValidator() => RuleFor(request => request.Name).NotEmpty().WithMessage("Name is required.");
    }

    private static readonly ValidationFilter<SampleRequest> Filter = new(new SampleValidator());

    private static ValueTask<object?> Next(EndpointFilterInvocationContext _) => ValueTask.FromResult<object?>("handler ran");

    [Fact]
    public async Task Valid_request_reaches_the_handler()
    {
        var context = new DefaultEndpointFilterInvocationContext(new DefaultHttpContext(), new SampleRequest("ok"));

        var result = await Filter.InvokeAsync(context, Next);

        Assert.Equal("handler ran", result);
    }

    [Fact]
    public async Task Invalid_request_returns_400_with_errors_by_field()
    {
        var context = new DefaultEndpointFilterInvocationContext(new DefaultHttpContext(), new SampleRequest(""));

        var result = await Filter.InvokeAsync(context, Next);

        var problem = Assert.IsType<ProblemHttpResult>(result);
        Assert.Equal(400, problem.StatusCode);
        Assert.Equal("validation", problem.ProblemDetails.Extensions["code"]);
        var errors = Assert.IsType<Dictionary<string, string[]>>(problem.ProblemDetails.Extensions["errors"]);
        Assert.Equal(["Name is required."], errors["name"]);
    }

    [Fact]
    public async Task Missing_body_returns_400()
    {
        var context = new DefaultEndpointFilterInvocationContext(new DefaultHttpContext());

        var result = await Filter.InvokeAsync(context, Next);

        Assert.Equal(400, Assert.IsType<ProblemHttpResult>(result).StatusCode);
    }
}
