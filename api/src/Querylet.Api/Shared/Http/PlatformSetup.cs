using System.Threading.RateLimiting;
using FluentValidation;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Querylet.Api.Shared.Events;
using Querylet.Api.Shared.Options;
using Querylet.Api.Shared.Persistence;

namespace Querylet.Api.Shared.Http;

/// <summary>Cross-cutting setup shared by every module: options, database, errors, CORS, rate limits, OpenAPI.</summary>
public static class PlatformSetup
{
    public const string TestingEnvironment = "Testing";
    public const string SharesRateLimit = "shares";
    public const string AuthRateLimit = "auth";
    public const string RateLimitedCode = "rate-limited";

    public static IServiceCollection AddQueryletPlatform(this IServiceCollection services, IConfiguration configuration, IHostEnvironment environment)
    {
        ArgumentNullException.ThrowIfNull(configuration);
        ArgumentNullException.ThrowIfNull(environment);

        services.AddOptions<QueryletOptions>().Bind(configuration.GetSection(QueryletOptions.Section)).ValidateOnStart();
        services.AddSingleton<IValidateOptions<QueryletOptions>, QueryletOptionsValidator>();

        // Session cookies are encrypted with Data Protection keys. Outside development and tests they must
        // survive restarts, so a key directory is required (plan, risks).
        var dataProtection = services.AddDataProtection().SetApplicationName("querylet-api");
        var keysPath = configuration[$"{QueryletOptions.Section}:{nameof(QueryletOptions.DataProtectionKeysPath)}"];
        if (!string.IsNullOrWhiteSpace(keysPath))
        {
            dataProtection.PersistKeysToFileSystem(new DirectoryInfo(keysPath));
        }
        else if (!environment.IsDevelopment() && !environment.IsEnvironment(TestingEnvironment))
        {
            throw new InvalidOperationException(
                "Querylet:DataProtectionKeysPath is required outside Development, so sessions survive restarts.");
        }

        services.AddSingleton(TimeProvider.System);
        services.AddScoped<IDomainEventDispatcher, DomainEventDispatcher>();
        services.AddValidatorsFromAssemblyContaining<QueryletDbContext>(includeInternalTypes: true);

        var connectionString = configuration.GetConnectionString("Querylet")
            ?? throw new InvalidOperationException("The connection string 'Querylet' is required.");
        services.AddDbContext<QueryletDbContext>(options => options.UseNpgsql(connectionString));

        services.AddProblemDetails(options => options.CustomizeProblemDetails = context =>
        {
            // Responses produced by the framework (401 from authentication, 404 for unknown routes, 500)
            // get the same stable code and type as the ones the handlers return (NFR-007).
            var problem = context.ProblemDetails;
            if (problem.Extensions.ContainsKey("code"))
            {
                return;
            }

            var code = problem.Status switch
            {
                StatusCodes.Status401Unauthorized => "unauthorized",
                StatusCodes.Status403Forbidden => "forbidden",
                StatusCodes.Status404NotFound => "not-found",
                StatusCodes.Status405MethodNotAllowed => "method-not-allowed",
                _ => "internal-error",
            };
            problem.Extensions["code"] = code;
            problem.Type = Results.ResultMappings.ProblemTypeBase + code;
            if (code == "unauthorized")
            {
                problem.Detail = "Sign in with Google or GitHub to continue.";
            }
        });
        services.AddCors();
        services.AddOpenApi();
        services.Configure<ForwardedHeadersOptions>(options =>
            options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto);

        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.OnRejected = (context, _) => new ValueTask(ProblemWriter.WriteAsync(
                context.HttpContext,
                StatusCodes.Status429TooManyRequests,
                RateLimitedCode,
                "Too many requests. Wait a minute and try again."));
            options.AddPolicy(SharesRateLimit, context => PerClientIp(context, permitsPerMinute: 60));
            options.AddPolicy(AuthRateLimit, context => PerClientIp(context, permitsPerMinute: 20));
        });

        return services;
    }

    public static WebApplication UseQueryletPlatform(this WebApplication app)
    {
        ArgumentNullException.ThrowIfNull(app);

        app.UseForwardedHeaders();
        app.UseExceptionHandler();
        app.UseStatusCodePages();

        var origin = app.Services.GetRequiredService<IOptions<QueryletOptions>>().Value.App.Origin!;
        app.UseCors(policy => policy
            .WithOrigins(origin.GetLeftPart(UriPartial.Authority))
            .AllowCredentials()
            .AllowAnyHeader()
            .AllowAnyMethod());

        app.UseRateLimiter();
        app.MapOpenApi();
        return app;
    }

    public static async Task MigrateDatabaseAsync(this WebApplication app)
    {
        ArgumentNullException.ThrowIfNull(app);
        if (!app.Environment.IsDevelopment() && !app.Environment.IsEnvironment(TestingEnvironment))
        {
            return;
        }

        await using var scope = app.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<QueryletDbContext>().Database.MigrateAsync();
    }

    private static RateLimitPartition<string> PerClientIp(HttpContext context, int permitsPerMinute) =>
        RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions { PermitLimit = permitsPerMinute, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 });
}
