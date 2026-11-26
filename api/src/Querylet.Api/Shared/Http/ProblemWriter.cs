using Microsoft.AspNetCore.Mvc;
using Querylet.Api.Shared.Results;

namespace Querylet.Api.Shared.Http;

/// <summary>Writes Problem Details from middleware and handlers that run outside an endpoint.</summary>
public static class ProblemWriter
{
    public static async Task WriteAsync(HttpContext context, int statusCode, string code, string detail)
    {
        ArgumentNullException.ThrowIfNull(context);
        context.Response.StatusCode = statusCode;
        var problems = context.RequestServices.GetRequiredService<IProblemDetailsService>();
        await problems.WriteAsync(new ProblemDetailsContext
        {
            HttpContext = context,
            ProblemDetails = new ProblemDetails
            {
                Status = statusCode,
                Type = ResultMappings.ProblemTypeBase + code,
                Detail = detail,
                Extensions = { ["code"] = code },
            },
        });
    }
}
