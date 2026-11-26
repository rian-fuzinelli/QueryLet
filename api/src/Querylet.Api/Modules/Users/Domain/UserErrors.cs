using Querylet.Api.Shared.Results;

namespace Querylet.Api.Modules.Users.Domain;

public static class UserErrors
{
    public static readonly Error NotSignedIn = Error.Unauthorized("unauthorized", "Sign in with Google or GitHub to continue.");

    public static readonly Error ProviderNotSupported = Error.Validation("validation", "Sign in with 'google' or 'github'.");
}
