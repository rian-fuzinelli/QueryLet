# ADR-0008: Social login with Google and GitHub, in a cookie session

- **Status:** Accepted
- **Date:** 2026-11-26
- **Related:** [ADR-0007](0007-optional-api-for-saving-and-sharing.md), [spec 001](../../specs/001-api-mvp/spec.md)

## Context

Saving and sharing queries (ADR-0007) needs to know who owns what. People should get there with as little friction as possible: Querylet is a utility, not a product people want to sign up for. Storing passwords would also make Querylet responsible for credentials it does not need.

The app is a browser client. Whatever holds the session is exposed to the page's JavaScript unless it is kept out of reach.

## Decision

- **Sign-in only with Google or GitHub**, through their OAuth 2.0 / OpenID Connect flows. There is no sign-up form, no password and no email confirmation. The account is created on first sign-in from the provider's user id, display name and email.
- **One account per person across providers** when both providers return the same **verified** email. Otherwise, each provider identity is its own account.
- **The API holds the session** in an encrypted, `HttpOnly`, `Secure`, `SameSite=Lax` cookie, issued by ASP.NET Core cookie authentication after the OAuth callback. The browser never sees an access token.
- **Provider tokens are not persisted.** They are used once to read the profile during sign-in and then discarded.
- **State-changing requests** require a custom request header in addition to the cookie, so a cross-site form cannot trigger them (CSRF defence on top of `SameSite`).
- **The API and the web app are served from the same site** (for example `querylet.dev` and `api.querylet.dev`), so the cookie works without third-party cookies. CORS allows only the app's origin, with credentials.
- Packages: `Microsoft.AspNetCore.Authentication.Google` and `AspNet.Security.OAuth.GitHub` (constitution 1.1.0).

## Alternatives considered

- **Email and password:** a sign-up form, password storage, reset flows and breach risk, for no benefit to this product.
- **Magic links by email:** no password, but it needs an email sending service and still has a sign-up step.
- **JWT bearer tokens stored in the browser:** stateless, but a token in `localStorage` is readable by any script on the page, and revocation on sign-out needs extra machinery.
- **A hosted identity service (Auth0, Clerk, Entra):** less code, but a new external dependency that sees every sign-in, at odds with the privacy stance.

## Consequences

- People sign in with one click, and Querylet stores no credentials.
- Accounts depend on Google and GitHub being available. A person who loses access to their provider account loses access to Querylet, unless the other provider has the same verified email.
- A GitHub user with a private email has an account without email; it cannot be merged with a Google account.
- Deploying the API and the app on different sites would break the cookie session and requires revisiting this decision.
- Sign-out and account deletion must invalidate the session server-side (cookie validation checks that the account still exists).
- Tests need a fake authentication scheme for integration tests, since real providers cannot be called from CI.
