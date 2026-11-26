# ADR-0003: CodeMirror 6 as the editor

- **Status:** Accepted
- **Date:** 2026-11-25

## Context

The input and output are the product, so they must feel like a real code editor: highlighting, line numbers, undo, bracket matching, and good behaviour on a phone. The bundle should stay small because this is a utility people open briefly.

## Decision

Use [CodeMirror 6](https://codemirror.net/) with `@codemirror/lang-sql`. Colours come from CSS variables, so one editor theme serves both light and dark mode. Function calls are highlighted by a small view plugin, because the SQL grammar tags many built-in functions as keywords.

## Alternatives considered

- **Monaco:** richer, but much larger, heavier to theme and weaker on mobile.
- **A textarea over a highlighted copy:** very small, but without CodeMirror's undo handling, bracket matching and selection behaviour. The project page's playground uses this approach on purpose, because it is only a preview.

## Consequences

- A complete editing experience at a modest cost in bundle size.
- Editor behaviour is configured in two files: `SqlEditor.tsx` and `editorExtensions.ts`.
- Each new dialect needs a grammar choice. Where CodeMirror has no matching grammar (Db2), the standard SQL grammar is used.
