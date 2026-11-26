using System.Security.Claims;
using FluentValidation;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Querylet.Api.Modules.Users.Authentication;
using Querylet.Api.Modules.Users.Contracts;
using Querylet.Api.Modules.Users.Domain;
using Querylet.Api.Shared.Events;
using Querylet.Api.Shared.Http;
using Querylet.Api.Shared.Persistence;
using Querylet.Api.Shared.Results;
using Querylet.Api.Shared.Validation;

namespace Querylet.Api.Modules.Users.Features.DeleteAccount;

public sealed record DeleteAccountRequest(string? Confirmation)
{
    public const string ExpectedConfirmation = "DELETE";
}

public sealed class DeleteAccountValidator : AbstractValidator<DeleteAccountRequest>
{
    public DeleteAccountValidator() =>
        RuleFor(r => r.Confirmation)
            .Equal(DeleteAccountRequest.ExpectedConfirmation, StringComparer.Ordinal)
            .WithMessage($"To delete your account, send confirmation '{DeleteAccountRequest.ExpectedConfirmation}'.");
}

/// <summary>
/// Deletes the account and everything in it (FR-006, NFR-003). Subscribers turn share links into tombstones
/// first; the database then removes identities, collections and queries by cascade, in one transaction.
/// </summary>
public sealed class DeleteAccountHandler(QueryletDbContext db, IDomainEventDispatcher events, ILogger<DeleteAccountHandler> logger)
{
    public async Task<Result> HandleAsync(Guid accountId, CancellationToken cancellationToken)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await events.DispatchAsync(new AccountDeleting(accountId), cancellationToken);
        await db.SaveChangesAsync(cancellationToken);

        var deleted = await db.Set<Account>().Where(a => a.Id == accountId).ExecuteDeleteAsync(cancellationToken);
        if (deleted == 0)
        {
            return UserErrors.NotSignedIn;
        }

        await transaction.CommitAsync(cancellationToken);
        UsersLog.AccountDeleted(logger, accountId);
        return Result.Success();
    }
}

public static class DeleteAccountEndpoint
{
    public static void Map(RouteGroupBuilder api)
    {
        ArgumentNullException.ThrowIfNull(api);

        api.MapDelete("/me", async ([FromBody] DeleteAccountRequest request, ClaimsPrincipal user, HttpContext context, DeleteAccountHandler handler, CancellationToken cancellationToken) =>
            {
                var result = await handler.HandleAsync(user.GetAccountId(), cancellationToken);
                if (result.IsSuccess)
                {
                    await context.SignOutAsync(AuthenticationSetup.SessionScheme);
                }

                return result.ToHttp(() => TypedResults.NoContent());
            })
            .WithValidation<DeleteAccountRequest>()
            .WithName("DeleteAccount")
            .WithTags("Account");
    }
}
