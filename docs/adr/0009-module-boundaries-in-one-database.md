# ADR-0009: Module boundaries inside one database

- **Status:** Accepted
- **Date:** 2026-11-26
- **Related:** [constitution, principle III](../../.specify/memory/constitution.md), [spec 001 plan](../../specs/001-api-mvp/plan.md)

## Context

The API has four modules (`Users`, `Queries`, `Collections`, `Shares`). The constitution forbids a module from using another module's internal types. But some operations cross modules and must be atomic: deleting an account removes queries and collections and turns share links into tombstones; deleting a query revokes its link. Partial failure here would leave personal data behind or a link pointing at nothing.

## Decision

- **One PostgreSQL database and one `DbContext`** (`Shared/Persistence`). Each module owns the EF Core configuration of its own entities; foreign keys across modules are allowed in the schema.
- **Reads across modules go through public contracts** in `Modules/<M>/Contracts/` (for example `IQueryOwnership`, `ICollectionOwnership`, `ISharedQueryReader`, `IActiveShareLookup`, `IAccountDisplayName`). Only types in `Contracts/` may be referenced from another module.
- **Side effects across modules use synchronous in-process domain events** (`QueryDeleting`, `AccountDeleting`), dispatched by a small `DomainEventDispatcher` in `Shared/` inside the same transaction, before `SaveChangesAsync`.
- No mediator library and no message broker.

## Alternatives considered

- **A `DbContext` (or schema) per module:** stronger isolation, but account deletion would need cross-context transactions or eventual consistency.
- **MediatR or a similar library:** familiar, but new technology that the constitution does not include, for a need that a 30-line dispatcher covers.
- **Outbox and a message broker:** right for separate services; here it only adds delay and infrastructure.

## Consequences

- Cross-module operations are atomic, and their tests run against one real database.
- Module boundaries are enforced by an architecture test (`ModuleBoundaryTests`): a module may reference only another module's `Contracts/` namespace. Errors other modules return (for example `QueryErrors`) therefore live in `Contracts/` too.
- Foreign keys between modules exist only in the migration, not in the EF model, so EF cannot order statements across modules. A handler that raises an event and then deletes MUST save the subscribers' changes first, inside one transaction (found by the test "deleting a shared query makes its link 410").
- Splitting a module into its own service later means replacing in-process events with messages; the contracts already mark where the seams are.
