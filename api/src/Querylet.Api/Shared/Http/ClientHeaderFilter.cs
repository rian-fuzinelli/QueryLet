using Querylet.Api.Shared.Results;

namespace Querylet.Api.Shared.Http;

/// <summary>
/// Requests that change data must carry <c>X-Querylet-Client: web</c>. A cross-site form cannot set it,
/// and a cross-origin fetch that sets it is stopped by CORS (research D-05).
/// </summary>
public sealed class ClientHeaderFilter : IEndpointFilter
{
    public const string HeaderName = "X-Querylet-Client";
    public const string HeaderValue = "web";
    public const string Code = "csrf-header-missing";

    public ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        ArgumentNullException.ThrowIfNull(context);
        ArgumentNullException.ThrowIfNull(next);

        var request = context.HttpContext.Request;
        if (ChangesData(request.Method) && !string.Equals(request.Headers[HeaderName], HeaderValue, StringComparison.Ordinal))
        {
            return ValueTask.FromResult<object?>(ResultMappings.Problem(
                StatusCodes.Status400BadRequest,
                Code,
                $"Send the header '{HeaderName}: {HeaderValue}' with requests that change data."));
        }

        return next(context);
    }

    private static bool ChangesData(string method) =>
        HttpMethods.IsPost(method) || HttpMethods.IsPut(method) || HttpMethods.IsPatch(method) || HttpMethods.IsDelete(method);
}
