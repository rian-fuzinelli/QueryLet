<p align="center">
  <img src="public/favicon.svg" width="44" height="44" alt="" />
</p>

<h1 align="center">Querylet</h1>

<p align="center">Make SQL readable.</p>

Querylet is a small, browser-based SQL formatter for **SQL Server (T-SQL)** and **PostgreSQL**. Paste a query, press <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Enter</kbd>, and copy or download the result.

There is no account, no backend and no tracking. Formatting runs entirely in your browser, in a Web Worker, so your SQL never leaves your machine.

## Screenshots

![Querylet in dark mode, formatting a PostgreSQL CTE](docs/screenshots/workspace-dark.png)

<details>
<summary>Project page, light theme and mobile</summary>

![The Querylet project page](docs/screenshots/project-page.png)

![Querylet in light mode, formatting a T-SQL script with GO batches](docs/screenshots/workspace-light.png)

<img src="docs/screenshots/mobile.png" width="320" alt="Querylet on a phone-sized screen" />

</details>

## Features

The site has two pages: a short project page at `/` that explains what Querylet does, and the formatter itself at `/app/`.

- **A real SQL editor.** [CodeMirror 6](https://codemirror.net/) with dialect-aware syntax highlighting, line numbers, bracket matching, undo history and automatic indentation. Keywords, strings, numbers, comments, functions, data types and identifiers are visually distinct.
- **Dialect-aware formatting** powered by [sql-formatter](https://github.com/sql-formatter-org/sql-formatter): SELECT, JOIN, WHERE, GROUP BY, HAVING, ORDER BY, INSERT, UPDATE, DELETE, WITH (CTEs), CASE, subqueries and scripts with multiple statements.
- **T-SQL `GO` batches.** `GO` (and `GO n`) separators are kept on their own lines. sql-formatter does not understand `GO`, so Querylet splits the script into batches, formats each one and puts the separators back.
- **A safety check on every result.** After formatting, Querylet compares the input and output with whitespace removed and keyword case ignored, while string literals, quoted identifiers and comments must match exactly. If anything else changed, the output is shown with a warning instead of silently passing.
- **Errors that keep your input.** If the formatter cannot parse the SQL, the input stays untouched, the error explains what went wrong, and **Go to line** jumps to the reported position.
- **Formatting preferences**, saved in your browser:
  - Keyword case: UPPERCASE or lowercase
  - Indentation: 2 spaces, 4 spaces or tabs
  - Blank lines between statements: 1 or 2
  - AND / OR placement: start or end of line
  - Whether keyword case also applies to data types
- **Actions:** format, copy, download as `.sql`, clear (with a second-press confirmation), restore the previous input, and use the output as the new input.
- **Statistics** in the file header: lines, characters and an approximate statement count, plus a check-style formatting status on the output.
- **Sample queries** covering joins, CTEs, aggregation, INSERT, UPDATE and dialect-specific syntax.
- **Your draft is kept** in local storage, so a reload or a closed tab does not lose work.
- Dark and light themes, keyboard shortcuts, and a single-panel layout with an Input / Output switch on small screens.

### Keyboard shortcuts

| Action | Windows / Linux | macOS |
| --- | --- | --- |
| Format SQL | <kbd>Ctrl</kbd> <kbd>Enter</kbd> | <kbd>⌘</kbd> <kbd>Enter</kbd> |
| Copy formatted SQL | <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>C</kbd> | <kbd>⌘</kbd> <kbd>Shift</kbd> <kbd>C</kbd> |
| Clear input (press twice) | <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>Backspace</kbd> | <kbd>⌘</kbd> <kbd>Shift</kbd> <kbd>Backspace</kbd> |

Standard editor shortcuts (undo, redo, indent with <kbd>Tab</kbd>, and so on) work as usual. Press <kbd>Esc</kbd> then <kbd>Tab</kbd> to move focus out of the editor.

## Supported SQL dialects

| Dialect | Formatter dialect | Notes |
| --- | --- | --- |
| SQL Server (T-SQL) | `transactsql` | `[bracketed]` identifiers, `@variables`, `N'...'` strings, `TOP`, `APPLY`, `MERGE`, `GO` batches |
| PostgreSQL | `postgresql` | `::` casts, JSON operators, `$1` parameters, dollar-quoted strings, `E'...'` strings, `ON CONFLICT`, `RETURNING` |

### Known limitations

Querylet formats SQL with sql-formatter 15, which is a formatter rather than a full parser for either dialect. These are the limitations we know about. Each one is pinned by a test in [`tests/format.test.ts`](tests/format.test.ts), so a library upgrade that changes the behaviour will be noticed.

- **Identifiers that are also keywords are cased like keywords.** For example, a column named `month` becomes `MONTH` with uppercase keywords. Unquoted identifiers are case-insensitive in PostgreSQL. In SQL Server they are case-insensitive under the default collations, but **a database with a case-sensitive collation can treat `MONTH` and `month` as different names**. If you use one, choose lowercase keywords or quote such identifiers.
- **T-SQL table hints** such as `WITH (NOLOCK)` are laid out as if they started a `WITH` clause. The SQL is unchanged; only the layout looks odd.
- **The T-SQL `OUTPUT` clause** is not recognised as a clause, so it stays on the line of the preceding expression and keeps its original case.
- **PostgreSQL dollar-quoted bodies** (`$$ ... $$`), such as function bodies, are left exactly as written and are not formatted inside.
- **Blank lines in the input are not preserved.** sql-formatter rebuilds all whitespace. Querylet controls the spacing between statements instead.
- **Right-aligned keywords are not offered.** sql-formatter's `tabularRight` style is deprecated and not reliable enough to expose.
- **The statement count is approximate.** It counts semicolons (and `GO` in T-SQL) outside strings and comments. T-SQL statements written without semicolons count as one.
- Querylet does **not** validate or execute SQL. A query that formats successfully can still be invalid for your database.

## Installation

Requirements: Node.js 20 or newer and npm.

```bash
git clone https://github.com/rian-fuzinelli/querylet.git
cd querylet
npm install
npm run dev
```

Then open the URL that Vite prints (usually http://localhost:5173). The formatter is at `/app/`.

To build a static site you can host anywhere:

```bash
npm run build     # outputs to dist/
npm run preview   # serves the production build locally
```

## Development

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm test` | Run the unit and integration tests once (Vitest) |
| `npm run test:watch` | Run tests in watch mode |
| `npm run lint` | Lint with oxlint (warnings fail the run) |
| `npm run typecheck` | Type-check with TypeScript in strict mode |
| `npm run build` | Type-check and build for production |
| `npm run check` | Typecheck, lint, test and build, as CI does |

### Project structure

```
src/
  app/                    Formatter shell: wires state, shortcuts and layout together
  landing/                Project page (served at /)
  components/
    editor/               CodeMirror wrapper, input and output panels, samples menu
    layout/               Header, footer and logo
    settings/             Formatting preferences popover
    toolbar/              Primary actions
    ui/                   Small primitives: buttons, tooltip, segmented control, toast
  features/
    sql-formatter/        Formatting engine: dialects, preferences, GO batches,
                          safety check, Web Worker and its client
    query-examples/       Sample queries
    query-statistics/     Line, character and statement counts
  hooks/                  Workspace state, preferences, theme and small utilities
  lib/                    Framework-free helpers: SQL scanner, storage, clipboard, download
  styles/                 Tailwind entry point and design tokens
tests/                    Vitest suites and fixtures
index.html                Project page entry
app/index.html            Formatter entry
```

Formatting logic never imports React, and components never call sql-formatter directly. All dialect-specific behaviour is declared in [`src/features/sql-formatter/dialects.ts`](src/features/sql-formatter/dialects.ts), and every formatting option is derived from one place, [`preferences.ts`](src/features/sql-formatter/preferences.ts).

## Tech stack

- [React 19](https://react.dev/) and [TypeScript](https://www.typescriptlang.org/) (strict)
- [Vite](https://vite.dev/)
- [Tailwind CSS 4](https://tailwindcss.com/)
- [CodeMirror 6](https://codemirror.net/) with [`@codemirror/lang-sql`](https://github.com/codemirror/lang-sql)
- [sql-formatter](https://github.com/sql-formatter-org/sql-formatter)
- [Lucide](https://lucide.dev/) icons
- GitHub's native system font stack for the interface, and [JetBrains Mono](https://www.jetbrains.com/lp/mono/) for code, self-hosted through Fontsource so the app makes no third-party requests
- [Vitest](https://vitest.dev/) and Testing Library, [oxlint](https://oxc.rs/docs/guide/usage/linter)

CodeMirror was chosen over Monaco because it gives a complete editing experience at a fraction of the bundle size, works well on mobile, and is straightforward to theme.

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request, and note that this project follows a [Code of Conduct](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE)
