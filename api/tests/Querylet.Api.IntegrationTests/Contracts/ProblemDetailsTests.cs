using System.Reflection;
using System.Text.RegularExpressions;
using Querylet.Api.Shared.Http;
using Querylet.Api.Shared.Results;
using Querylet.Api.Shared.Validation;

namespace Querylet.Api.IntegrationTests.Contracts;

/// <summary>
/// Every error code the API can return is listed in the OpenAPI contract, and every code in the contract
/// is produced by the API, each with the status the contract documents (NFR-007).
/// </summary>
public sealed partial class ProblemDetailsTests
{
    private static readonly Dictionary<string, int> PlatformCodes = new()
    {
        [ValidationFilter<object>.Code] = 400,
        [ClientHeaderFilter.Code] = 400,
        ["unauthorized"] = 401,
        [PlatformSetup.RateLimitedCode] = 429,
        ["method-not-allowed"] = 405,
        ["internal-error"] = 500,
    };

    private static Dictionary<string, int> DomainCodes()
    {
        var codes = new Dictionary<string, int>();
        var errorTypes = typeof(Error).Assembly.GetTypes().Where(t => t.IsAbstract && t.IsSealed && t.Name.EndsWith("Errors", StringComparison.Ordinal));
        foreach (var type in errorTypes)
        {
            foreach (var field in type.GetFields(BindingFlags.Public | BindingFlags.Static).Where(f => f.FieldType == typeof(Error)))
            {
                var error = (Error)field.GetValue(null)!;
                codes[error.Code] = ResultMappings.StatusCodeOf(error.Type);
            }

            foreach (var method in type.GetMethods(BindingFlags.Public | BindingFlags.Static).Where(m => m.ReturnType == typeof(Error)))
            {
                var error = (Error)method.Invoke(null, [.. method.GetParameters().Select(_ => (object)1)])!;
                codes[error.Code] = ResultMappings.StatusCodeOf(error.Type);
            }
        }

        return codes;
    }

    private static HashSet<string> ContractCodes()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null && !File.Exists(Path.Combine(directory.FullName, "package.json")))
        {
            directory = directory.Parent;
        }

        Assert.NotNull(directory);
        var yaml = File.ReadAllText(Path.Combine(directory.FullName, "specs/001-api-mvp/contracts/openapi.yaml"));
        var block = CodeEnum().Match(yaml);
        Assert.True(block.Success, "The Problem.code enum was not found in the contract.");
        return block.Groups[1].Value.Split('\n').Select(line => line.Trim().TrimStart('-').Trim()).Where(line => line.Length > 0).ToHashSet();
    }

    [Fact]
    public void Contract_and_api_list_the_same_error_codes()
    {
        var produced = DomainCodes().Keys.Concat(PlatformCodes.Keys).ToHashSet();

        Assert.Equal(ContractCodes().Order(StringComparer.Ordinal), produced.Order(StringComparer.Ordinal));
    }

    [Theory]
    [InlineData("query-not-found", 404)]
    [InlineData("collection-not-found", 404)]
    [InlineData("share-not-found", 404)]
    [InlineData("share-gone", 410)]
    [InlineData("version-conflict", 409)]
    [InlineData("collection-name-taken", 409)]
    [InlineData("query-limit-reached", 409)]
    [InlineData("collection-limit-reached", 409)]
    public void Domain_errors_have_the_documented_status(string code, int status) =>
        Assert.Equal(status, DomainCodes()[code]);

    [GeneratedRegex(@"code:\s*\n\s*type: string\s*\n\s*enum:\s*\n((?:\s*- [a-z-]+\s*\n)+)")]
    private static partial Regex CodeEnum();
}
