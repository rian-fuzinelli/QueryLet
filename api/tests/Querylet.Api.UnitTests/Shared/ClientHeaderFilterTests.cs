using Microsoft.AspNetCore.Http.HttpResults;
using Querylet.Api.Shared.Http;

namespace Querylet.Api.UnitTests.Shared;

public sealed class ClientHeaderFilterTests
{
    private static readonly ClientHeaderFilter Filter = new();

    private static ValueTask<object?> Next(EndpointFilterInvocationContext _) => ValueTask.FromResult<object?>("handler ran");

    private static DefaultEndpointFilterInvocationContext Context(string method, string? header)
    {
        var http = new DefaultHttpContext();
        http.Request.Method = method;
        if (header is not null)
        {
            http.Request.Headers[ClientHeaderFilter.HeaderName] = header;
        }

        return new DefaultEndpointFilterInvocationContext(http);
    }

    [Theory]
    [InlineData("POST")]
    [InlineData("PUT")]
    [InlineData("PATCH")]
    [InlineData("DELETE")]
    public async Task Changing_requests_without_header_get_400(string method)
    {
        var result = await Filter.InvokeAsync(Context(method, null), Next);

        var problem = Assert.IsType<ProblemHttpResult>(result);
        Assert.Equal(400, problem.StatusCode);
        Assert.Equal("csrf-header-missing", problem.ProblemDetails.Extensions["code"]);
    }

    [Fact]
    public async Task Wrong_header_value_gets_400()
    {
        Assert.IsType<ProblemHttpResult>(await Filter.InvokeAsync(Context("POST", "evil"), Next));
    }

    [Fact]
    public async Task Changing_request_with_header_passes()
    {
        Assert.Equal("handler ran", await Filter.InvokeAsync(Context("POST", "web"), Next));
    }

    [Fact]
    public async Task Reading_request_needs_no_header()
    {
        Assert.Equal("handler ran", await Filter.InvokeAsync(Context("GET", null), Next));
    }
}
