# ADR-0005: Declare dialect differences in one registry

- **Status:** Accepted
- **Date:** 2026-11-25

## Context

Querylet began with two dialects and now supports seven. Differences such as quoting, comment syntax and batch separators affect the scanner, the formatter, the statistics and the UI. Scattering `if (dialect === 'tsql')` checks would make each new dialect a hunt through the code.

## Decision

`src/features/sql-formatter/dialects.ts` is the single registry. Each dialect declares its label and the syntax facts the scanner needs: `bracketIdentifiers`, `backtickIdentifiers`, `dollarQuotedStrings`, `escapeStrings`, `backslashStrings`, `hashComments` and `batchSeparator`. Other code reads these flags.

The mapping to the formatter library (`format.ts`) and to the editor grammar (`editorExtensions.ts`) are typed `Record<DialectId, ...>` tables, so the build fails if a dialect is added without them. The logos live in `DialectIcon.tsx`, with the same guarantee.

## Alternatives considered

- **Dialect checks where needed:** quick at first, costly to extend.
- **A plugin system:** more flexible than seven built-in dialects need.

## Consequences

- Adding a dialect means: one registry entry, one formatter mapping, one editor grammar, one logo, one sample query and tests. The compiler lists what is missing.
- The contributing guide forbids dialect checks outside the registry.
