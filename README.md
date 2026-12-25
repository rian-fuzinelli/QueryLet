<p align="center">
  <img src="public/favicon.svg" width="48" height="48" alt="" />
</p>

<h1 align="center">Querylet</h1>

<p align="center"><strong>Make SQL readable.</strong><br />A free, open-source SQL formatter that runs entirely in your browser.</p>

<p align="center">
  <a href="https://github.com/rian-fuzinelli/querylet/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/rian-fuzinelli/querylet/actions/workflows/ci.yml/badge.svg" /></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-6c5ce7" /></a>
  <img alt="Node 20+" src="https://img.shields.io/badge/node-%3E%3D20-3c873a" />
</p>

![Querylet formatting a PostgreSQL query in dark mode](docs/screenshots/workspace-dark.png)

**[Open Querylet](https://rian-fuzinelli.github.io/QueryLet/)** and format a query. Nothing to install.

## Contents

- [Overview](#overview)
- [Features](#features)
- [Supported SQL dialects](#supported-sql-dialects)
- [Quick start](#quick-start)
- [Usage](#usage)
- [Documentation](#documentation)
- [Architecture](#architecture)
- [Development](#development)
- [Known limitations](#known-limitations)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)

## Overview

Paste a query, press <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Enter</kbd>, and copy or download the result.

The formatter needs no account, no backend and no tracking. Formatting runs in a Web Worker in your browser, so the SQL you format never leaves your machine. After every format it checks that only whitespace and keyword case changed, and warns you if anything else did.

It formats SQL. It does not run queries or validate them against a database.

### What sends data, and what does not

| Feature | Sends data? |
| --- | --- |
| Formatting, preferences, samples, copy, download, draft | **No.** Everything stays in your browser |
| Saving, sharing and collections *(self-hosted API only)* | **Only when you choose to.** Signing in with Google or GitHub, then pressing Save or Share, sends that query to the Querylet API |

The public site is the formatter alone: it has no sign-in, and saving and sharing are off. They work when you run the [API](api/README.md) yourself.

## Features

- **Seven dialects**, switchable at any time, each with its own syntax rules.
- **A real SQL editor.** [CodeMirror 6](https://codemirror.net/) with dialect-aware highlighting, line numbers, bracket matching, undo history and automatic indentation.
- **A safety check on every result.** Code is compared ignoring letter case and spacing, except where a space separates two words, and code that became part of a comment counts as a change. String literals, quoted identifiers and comments must match exactly. If they do not, the output is shown with a warning.
- **T-SQL `GO` batches.** `GO` and `GO n` stay on their own lines.
- **Errors that keep your input.** If the SQL cannot be parsed, the input is untouched and **Go to line** jumps to the reported position.
- **Preferences saved in your browser:** keyword case, indentation (2 spaces, 4 spaces, tabs), blank lines between statements, `AND` / `OR` placement, and whether case applies to data types.
- **Actions:** format, copy, download as `.sql`, clear (confirmed by a second press), restore the previous input, and use the output as the new input.
- **Sample queries** for joins, CTEs, aggregation, upserts, window functions and dialect-specific syntax.
- **Your draft is kept** in local storage, so a reload does not lose work.
- Light and dark themes, keyboard shortcuts, and a one-panel layout with an Input / Output switch on small screens.

<details>
<summary>More screenshots</summary>

![The Querylet project page](docs/screenshots/project-page.png)

![Querylet in light mode, formatting a T-SQL script with GO batches](docs/screenshots/workspace-light.png)

<img src="docs/screenshots/mobile.png" width="320" alt="Querylet on a phone-sized screen" />

</details>

## Supported SQL dialects

| Dialect | Formatter dialect | Handled by the scanner and editor |
| --- | --- | --- |
| PostgreSQL | `postgresql` | `::` casts, JSON operators, `$1` parameters, dollar-quoted strings, `E'...'` strings |
| MySQL | `mysql` | Backtick identifiers, `#` comments, backslash escapes |
| MariaDB | `mariadb` | Backtick identifiers, `#` comments, backslash escapes |
| SQLite | `sqlite` | Backtick and `[bracket]` identifiers |
| SQL Server (T-SQL) | `transactsql` | `[bracketed]` identifiers, `@variables`, `N'...'` strings, `GO` batches |
| Oracle (PL/SQL) | `plsql` | Standard quoting |
| IBM Db2 | `db2` | Standard quoting |

Adding a dialect is described in [ADR-0005](docs/adr/0005-dialect-registry.md).

## Quick start

Requirements: Node.js 20 or newer (`.nvmrc` pins 22) and npm.

```bash
git clone https://github.com/rian-fuzinelli/querylet.git
cd querylet
npm install
npm run dev
```

Open the URL that Vite prints (usually http://localhost:5173). The project page is at `/` and the formatter is at `/app/`.

To build static files you can host anywhere:

```bash
npm run build     # outputs to dist/
npm run preview   # serves the production build locally
```

The site at [rian-fuzinelli.github.io/QueryLet](https://rian-fuzinelli.github.io/QueryLet/) is deployed by CI from `main`, once every check passes. It is built with `VITE_ACCOUNTS=off`, which leaves out sign-in and saving.

## Usage

1. Choose a dialect.
2. Paste your SQL into **Your SQL**, or pick a query from **Samples**.
3. Press **Format SQL**.
4. Copy or download the result.

| Action | Windows / Linux | macOS |
| --- | --- | --- |
| Format SQL | <kbd>Ctrl</kbd> <kbd>Enter</kbd> | <kbd>⌘</kbd> <kbd>Enter</kbd> |
| Copy formatted SQL | <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>C</kbd> | <kbd>⌘</kbd> <kbd>Shift</kbd> <kbd>C</kbd> |
| Clear input (press twice) | <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>Backspace</kbd> | <kbd>⌘</kbd> <kbd>Shift</kbd> <kbd>Backspace</kbd> |

Standard editor shortcuts work as usual, including <kbd>Tab</kbd> to indent. Press <kbd>Esc</kbd> then <kbd>Tab</kbd> to move focus out of the editor.

## Documentation

| Document | What it answers |
| --- | --- |
| [Software Requirements Specification](docs/srs.md) | What Querylet must do, the qualities it must have, and how each is verified |
| [Architecture decision records](docs/adr/README.md) | Why it is built this way, and what each choice costs |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How to propose and submit a change |
| [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | How we treat each other |

The decisions at a glance:

| ADR | Decision |
| --- | --- |
| [0001](docs/adr/0001-format-in-the-browser.md) | Format in the browser, in a Web Worker |
| [0002](docs/adr/0002-use-sql-formatter-library.md) | Use `sql-formatter` instead of writing a formatter |
| [0003](docs/adr/0003-codemirror-over-monaco.md) | CodeMirror 6 as the editor |
| [0004](docs/adr/0004-semantic-preservation-check.md) | Verify every result with a lexical scanner |
| [0005](docs/adr/0005-dialect-registry.md) | Declare dialect differences in one registry |
| [0006](docs/adr/0006-static-two-page-site.md) | A static site with a project page and an app page |
| [0007](docs/adr/0007-optional-api-for-saving-and-sharing.md) | An optional API for saving and sharing queries |
| [0008](docs/adr/0008-social-login-with-google-and-github.md) | Social login with Google and GitHub, in a cookie session |

## Architecture

```
src/
  app/                    Formatter shell: wires state, shortcuts and layout together
  landing/                Project page (served at /)
  assets/dialects/        Database logos
  components/
    editor/               CodeMirror wrapper, input and output panels, samples menu
    layout/               Header, footer and logo
    settings/             Formatting preferences popover
    toolbar/              Primary actions
    ui/                   Small primitives: buttons, menu, tooltip, segmented control, toast
  features/
    sql-formatter/        Dialect registry, preferences, GO batches, safety check,
                          Web Worker and its client
    query-examples/       Sample queries
    query-statistics/     Line, character and statement counts
  hooks/                  Workspace state, preferences, theme and small utilities
  lib/                    Framework-free helpers: SQL scanner, storage, clipboard, download
  styles/                 Tailwind entry point and design tokens
tests/                    Vitest suites and fixtures
docs/                     SRS, ADRs and screenshots
```

Formatting logic never imports React, and components never call `sql-formatter` directly. Dialect behaviour is declared in [`dialects.ts`](src/features/sql-formatter/dialects.ts), and every formatting option is derived from [`preferences.ts`](src/features/sql-formatter/preferences.ts).

**Stack:** React 19, TypeScript (strict), Vite, Tailwind CSS 4, CodeMirror 6, `sql-formatter`, Lucide icons, JetBrains Mono and Inter self-hosted through Fontsource (no third-party requests), Vitest, Testing Library and oxlint. Database logos are from [Devicon](https://devicon.dev/) and [Iconify's logos set](https://icon-sets.iconify.design/logos/), and belong to their owners.

## Development

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm test` | Run the tests once (Vitest) |
| `npm run test:watch` | Run tests in watch mode |
| `npm run lint` | Lint with oxlint (warnings fail the run) |
| `npm run typecheck` | Type-check in strict mode |
| `npm run build` | Type-check and build for production |
| `npm run check` | Typecheck, lint, test and build, as CI does |

The optional API lives in [`api/`](api/README.md) and has its own gate: `dotnet build` and `dotnet test` (Docker must be running).

## Known limitations

Querylet formats SQL with [sql-formatter](https://github.com/sql-formatter-org/sql-formatter) 15, which is a formatter and not a full parser for any dialect. Where a limitation is pinned by a test, it is in [`tests/format.test.ts`](tests/format.test.ts), so a library upgrade that changes the behaviour is noticed.

- **Identifiers that are also keywords are cased like keywords.** A column named `month` becomes `MONTH` with uppercase keywords. This is harmless where identifiers are case-insensitive. **A SQL Server database with a case-sensitive collation can treat `MONTH` and `month` as different names**; if you use one, choose lowercase keywords or quote such identifiers.
- **The check looks at words and segments, not at grammar.** A space added or removed inside an operator, such as `> =` for `>=`, is not reported.
- **T-SQL table hints** such as `WITH (NOLOCK)` are laid out as if they started a `WITH` clause. The SQL is unchanged; only the layout looks odd.
- **The T-SQL `OUTPUT` clause** is not recognised as a clause, so it stays on the line of the preceding expression and keeps its original case.
- **PostgreSQL dollar-quoted bodies** (`$$ ... $$`), such as function bodies, are left exactly as written.
- **Blank lines in the input are not preserved.** Querylet controls the spacing between statements instead.
- **Right-aligned keywords are not offered.** The library's `tabularRight` style is deprecated.
- **The statement count is approximate.** It counts semicolons (and `GO` in T-SQL) outside strings and comments, so T-SQL statements written without semicolons count as one.
- **MySQL, MariaDB, SQLite, Oracle and Db2** were added after the first release and have fewer dedicated tests than PostgreSQL and T-SQL. Please report layout problems with the input, dialect and preferences.
- Querylet does **not** validate or execute SQL. A query that formats successfully can still be invalid for your database.

## Roadmap

**Optional saving and sharing.** An API in [`api/`](api/README.md) (.NET 10) to save queries, organise them in collections and share them with a read-only link. Sign-in is with Google or GitHub only, with no sign-up form. The formatter keeps working without it.

| Document | Status |
| --- | --- |
| [ADR-0007](docs/adr/0007-optional-api-for-saving-and-sharing.md): an optional API | Accepted |
| [ADR-0008](docs/adr/0008-social-login-with-google-and-github.md): social login | Accepted |
| [API constitution](.specify/memory/constitution.md) | 1.1.0 |
| [Spec 001: API MVP](specs/001-api-mvp/spec.md) | Implemented in [`api/`](api/README.md); web app integration in [spec 002](specs/002-web-integration/spec.md) |

Specs follow a spec-driven flow: constitution → specify → plan → tasks → implement.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first, and note that this project follows a [Code of Conduct](CODE_OF_CONDUCT.md). For a larger change, open an issue so we can agree on the approach. Changes that affect architecture should add or supersede an [ADR](docs/adr/README.md).

## License

[MIT](LICENSE)
