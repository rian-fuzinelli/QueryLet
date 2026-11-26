# ADR-0007: An optional API for saving and sharing queries

- **Status:** Accepted
- **Date:** 2026-11-26
- **Complements:** [ADR-0001](0001-format-in-the-browser.md) (it does not supersede it)

## Context

People want to keep queries they format often, group them, and send a formatted query to a colleague as a link. None of this is possible without storage outside the browser. At the same time, the core promise of Querylet is that SQL never leaves the browser (ADR-0001, SRS NFR-01).

## Decision

Add a backend in `api/` (.NET 10, ASP.NET Core Minimal APIs, PostgreSQL) whose only job is to save, organise and share queries. Its rules are in the [technical constitution](../../.specify/memory/constitution.md).

- **Opt-in only.** The formatter keeps working with no account and no network. SQL is sent only when the user presses Save or Share.
- **No server-side formatting.** Formatting stays in the browser, so there is one formatter and one set of results.
- **No SQL in logs.** Logs and traces record ids and sizes, never query text.
- **Users can delete** a query, a collection or their whole account.

## Alternatives considered

- **Keep everything in the browser** (export/import files, links that carry the SQL in the URL fragment): no server, but no cross-device access, and long links break in chat tools.
- **Make the API part of the normal flow** (superseding ADR-0001): simpler UX for signed-in users, but it breaks the privacy promise for everyone.
- **A formatting endpoint for CLIs and CI:** useful, but it needs a second formatter in .NET whose output would drift from the web app. Out of scope for now.

## Consequences

- ADR-0001 still holds for the formatter. The SRS NFR-01 must be reworded to "SQL leaves the browser only on an explicit save or share", and accounts and share links move from out of scope to in scope when the first API spec is written.
- The project now has a server to run, a database to back up and personal data to protect. Identity (provider and tokens) needs its own ADR before the `Users` module is built.
- Dialect and preference values become a contract between `src/` and `api/` and must change together.
- The README and the project page must say clearly which features send data and which do not.
