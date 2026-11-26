# ADR-0002: Use sql-formatter instead of writing a formatter

- **Status:** Accepted
- **Date:** 2026-11-25

## Context

SQL formatting is hard to do correctly. Each dialect has its own quoting, operators and clauses. A regular-expression formatter breaks on strings, comments and nested queries, and a bug there can change what a query means.

## Decision

Formatting is delegated to [sql-formatter](https://github.com/sql-formatter-org/sql-formatter). Querylet imports only the dialect definitions it supports, so the others stay out of the bundle. Querylet adds what the library does not do (see ADR-0004 and the T-SQL `GO` handling) and never formats SQL with regular expressions.

## Alternatives considered

- **Write our own parser and printer:** full control, but a large and risky project with no benefit to the user.
- **Regular-expression formatting:** small, but unsafe around literals and comments.

## Consequences

- Layout quirks come from the library. We list them as known limitations in the README and pin each with a test, so a library upgrade that changes one is noticed.
- Dialect coverage follows the library. Adding a dialect means mapping it to a formatter dialect, an editor grammar and the scanner rules it needs (ADR-0005).
- A formatter is not a validator. Querylet states that it does not check whether SQL is valid.
