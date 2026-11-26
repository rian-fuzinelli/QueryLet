# Querylet API

The optional backend for saving, organising and sharing queries ([spec 001](../specs/001-api-mvp/spec.md)). The formatter in `src/` works without it.

ASP.NET Core Minimal APIs on .NET 10, PostgreSQL through EF Core, sign-in with Google or GitHub only. The rules this code follows are in the [constitution](../.specify/memory/constitution.md); the design is in the [plan](../specs/001-api-mvp/plan.md).

## Requirements

| Tool | Check |
| --- | --- |
| .NET SDK 10 (`global.json` pins 10.0.4xx) | `dotnet --list-sdks` |
| Docker, running | `docker version` |

## Validation gate

Run both before every commit (constitution, principle IX). CI runs the same commands.

```bash
cd api
dotnet build   # zero warnings: warnings are errors
dotnet test    # unit tests + integration tests against PostgreSQL in a container
```

## Run locally

```bash
docker run -d --name querylet-db -p 5432:5432 -e POSTGRES_PASSWORD=querylet -e POSTGRES_DB=querylet postgres:17-alpine

cd api/src/Querylet.Api
dotnet user-secrets set "ConnectionStrings:Querylet" "Host=localhost;Database=querylet;Username=postgres;Password=querylet"
dotnet user-secrets set "Authentication:Google:ClientId" "<id>"
dotnet user-secrets set "Authentication:Google:ClientSecret" "<secret>"
dotnet user-secrets set "Authentication:GitHub:ClientId" "<id>"
dotnet user-secrets set "Authentication:GitHub:ClientSecret" "<secret>"
dotnet run
```

The API listens on `http://localhost:5080`, applies migrations (Development only) and serves the OpenAPI document at `/openapi/v1.json`. OAuth callbacks are `/api/auth/callback/google` and `/api/auth/callback/github`.

## Configuration

| Key | Example | Notes |
| --- | --- | --- |
| `ConnectionStrings:Querylet` | `Host=…;Database=querylet;…` | Required |
| `Querylet:App:Origin` | `https://querylet.dev` | Web app origin: CORS and sign-in return URLs |
| `Querylet:PublicShareBaseUrl` | `https://querylet.dev/s/` | Must end with `/` |
| `Querylet:DataProtectionKeysPath` | `/var/querylet/keys` | Required outside Development |
| `Querylet:Limits:*` | `MaxQueriesPerAccount=1000` | See the plan |
| `Authentication:Google:*`, `Authentication:GitHub:*` | | Secrets: user-secrets or environment variables only |

The app and the API must be on the same site (for example `querylet.dev` and `api.querylet.dev`) for the session cookie to work ([ADR-0008](../docs/adr/0008-social-login-with-google-and-github.md)).

## Layout

```
src/Querylet.Api/
  Modules/Users | Queries | Collections | Shares
    Domain/        entities and rules
    Persistence/   EF Core configuration of the module's tables
    Contracts/     the only types other modules may use
    Features/      one folder per use case: endpoint, request, validator, handler
  Shared/          Result, errors, validation, persistence, options, HTTP plumbing
tests/
  Querylet.Api.UnitTests/         domain, validators, architecture rule
  Querylet.Api.IntegrationTests/  HTTP endpoints against a real PostgreSQL
```

Modules talk only through `Contracts/` and in-process events ([ADR-0009](../docs/adr/0009-module-boundaries-in-one-database.md)); `ModuleBoundaryTests` fails the build otherwise.

## Migrations

```bash
cd api && dotnet tool restore
cd src/Querylet.Api
dotnet ef migrations add <Name> -o Shared/Persistence/Migrations
dotnet ef migrations script --idempotent   # what to run in production
```

Foreign keys between modules are written by hand in the migration, not in the EF model.
