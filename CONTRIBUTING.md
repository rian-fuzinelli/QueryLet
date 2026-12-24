# Contributing to Querylet

Thanks for taking the time to contribute. Querylet aims to stay small and focused: a fast, private SQL formatter for the major relational databases. Changes that make that experience better are very welcome. Changes that add scope are best discussed in an issue first.

## Before you start

- **Bugs:** open an issue with the input SQL, the selected dialect, your preferences, and the output you expected. If the problem is in how SQL is laid out, check the [known limitations](README.md#known-limitations) first; many layout issues come from sql-formatter and are best reported [upstream](https://github.com/sql-formatter-org/sql-formatter/issues).
- **Features:** open an issue describing the problem you want to solve before writing code. New dialects, options or panels add maintenance, so we will want to agree on the approach first.

## Development setup

```bash
npm install
npm run dev
```

Before opening a pull request, run the same checks as CI:

```bash
npm run check   # typecheck, lint, test and build
```

## Guidelines

- **Keep formatting logic out of components.** Anything that touches SQL lives in `src/features/` or `src/lib/` and must not import React.
- **Dialect differences belong in `src/features/sql-formatter/dialects.ts`.** Avoid `if (dialect === ...)` checks elsewhere.
- **Never format SQL with regular expressions.** Formatting goes through sql-formatter. The scanner in `src/lib/sqlScanner.ts` only finds where strings and comments start and end.
- **Never lose user input.** Any action that replaces the input must keep the previous value restorable.
- **Add tests** for behaviour changes. Formatting changes need a case in `tests/format.test.ts`; new fixtures in `tests/fixtures/queries.ts` are automatically covered by the semantic-preservation checks.
- **Be honest in the UI and docs.** Don't describe a feature that doesn't exist, and document limitations rather than hiding them.
- **Match the visual system.** Use the existing colour tokens in `src/styles/index.css` and the primitives in `src/components/ui/`. Prefer fewer, quieter elements.
- Keep dependencies to a minimum. Explain any new one in the pull request.

## Commits and pull requests

- Keep pull requests focused on one change.
- Use [Conventional Commits](https://www.conventionalcommits.org/) in the imperative mood ("feat: add tabs option", not "Added tabs option").
- Describe what changed and why, and include before/after screenshots for UI changes.

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
