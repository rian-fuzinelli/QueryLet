# Software Requirements Specification: Querylet

| | |
| --- | --- |
| **Version** | 0.1.0 |
| **Status** | Living document, updated with the code |
| **Format** | Based on ISO/IEC/IEEE 29148 |
| **Related** | [Architecture decisions](adr/README.md), [README](../README.md) |

## 1. Introduction

### 1.1 Purpose

This document states what Querylet must do and the qualities it must have. It is the reference for contributors and reviewers when deciding whether a change is in scope. How the system is built, and why, is recorded separately in the [ADRs](adr/README.md).

### 1.2 Scope

Querylet is a static, browser-based SQL formatter. A person pastes a SQL script, chooses a dialect and gets the same script back with consistent layout and keyword case.

**In scope:** formatting, preferences, copy and download of the result, sample queries, local draft storage, a project page.

**Planned (opt-in API):** sign-in with Google or GitHub, saved queries, collections and read-only share links, specified in [spec 001](../specs/001-api-mvp/spec.md) and governed by the [API constitution](../.specify/memory/constitution.md). See section 3.5.

**Out of scope:** executing queries, connecting to databases, validating SQL against a schema, linting, query optimisation, server-side formatting, email and password accounts.

### 1.3 Definitions

| Term | Meaning |
| --- | --- |
| Dialect | A SQL variant with its own syntax: PostgreSQL, MySQL, MariaDB, SQLite, SQL Server (T-SQL), Oracle (PL/SQL) or IBM Db2 |
| Batch | In T-SQL, a group of statements ended by a `GO` line. `GO` is a client command, not SQL |
| Semantic-preservation check | The comparison that proves formatting changed only whitespace and keyword case (see FR-07) |
| Draft | The text currently in the input editor |

## 2. Overall description

### 2.1 Product perspective

Querylet is a self-contained web application delivered as static files. It has two pages: a project page (`/`) and the formatter (`/app/`). The formatter needs no backend and makes no network requests after the page has loaded.

A planned, optional API ([ADR-0007](adr/0007-optional-api-for-saving-and-sharing.md)) adds saving and sharing. The formatter must keep working in full without it.

### 2.2 Users

| User | Goal |
| --- | --- |
| Developer or analyst | Make a query copied from a log, an ORM or a chat message readable |
| Reviewer | Normalise the layout of a query before a code review |
| Contributor | Understand what behaviour is protected before changing it |

### 2.3 Constraints and assumptions

- Runs in current evergreen browsers with Web Worker support.
- Formatting accuracy is bounded by the [sql-formatter](https://github.com/sql-formatter-org/sql-formatter) library ([ADR-0002](adr/0002-use-sql-formatter-library.md)). Known limitations are listed in the README and pinned by tests.
- The tool never validates SQL. A query that formats can still be invalid for its database.

## 3. Functional requirements

Priority uses MoSCoW: **M**ust, **S**hould, **C**ould.

### 3.1 Formatting

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-01 | The system shall format the input SQL for the selected dialect and show the result in a read-only output editor. | M |
| FR-02 | The system shall support PostgreSQL, MySQL, MariaDB, SQLite, SQL Server (T-SQL), Oracle (PL/SQL) and IBM Db2, and shall let the user switch dialect at any time. | M |
| FR-03 | Formatting shall run off the main thread, so a large script never freezes the interface. | M |
| FR-04 | For T-SQL, the system shall keep `GO` and `GO n` separators on their own lines by splitting the script into batches, formatting each, and restoring the separators. | M |
| FR-05 | When the SQL cannot be formatted, the system shall keep the input unchanged, explain the error, and offer to move the cursor to the reported line when one is known. | M |
| FR-06 | Formatting shall be triggered by a button and by a keyboard shortcut (Ctrl/⌘ + Enter). | M |
| FR-07 | After each format, the system shall compare input and output. Code is compared ignoring whitespace and letter case; string literals, quoted identifiers and comments must match exactly. If they differ, the output shall be shown with a visible warning. | M |

### 3.2 Preferences

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-10 | The user shall be able to choose keyword case (upper or lower). | M |
| FR-11 | The user shall be able to choose indentation (2 spaces, 4 spaces or tabs). | M |
| FR-12 | The user shall be able to choose the number of blank lines between statements (1 or 2). | S |
| FR-13 | The user shall be able to choose whether `AND` / `OR` start or end a line. | S |
| FR-14 | The user shall be able to choose whether keyword case also applies to data types. | C |
| FR-15 | Preferences shall persist in the browser, and invalid stored values shall fall back to defaults. | M |

### 3.3 Editing and output

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-20 | The input editor shall provide dialect-aware syntax highlighting, line numbers, bracket matching, undo history and automatic indentation. | M |
| FR-21 | The input panel shall show line, character and approximate statement counts. | S |
| FR-22 | The user shall be able to copy the formatted SQL and download it as a `.sql` file. | M |
| FR-23 | Clearing the input shall require a second confirming action, and the previous input shall remain restorable. | M |
| FR-24 | The user shall be able to move the output into the input. | S |
| FR-25 | The system shall offer sample queries; loading one shall switch to the dialect it needs. | S |
| FR-26 | The draft shall be saved locally so a reload does not lose work. | S |
| FR-27 | The output panel shall show one of: waiting, not formatted, formatting, formatted, needs review, out of date, or error. | M |

### 3.4 Interface

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-30 | The interface shall offer light and dark themes and remember the choice. | S |
| FR-31 | On narrow screens, the interface shall show one panel at a time with an Input / Output switch. | M |
| FR-32 | The project page shall include a working playground that uses the same formatter as the app. | S |

### 3.5 Saving and sharing (planned)

Status: specified, not implemented. The detailed requirements (FR-001 to FR-040 of the spec) live in [spec 001](../specs/001-api-mvp/spec.md); this section only records the product-level commitments.

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-50 | A person shall be able to sign in with Google or GitHub, without a separate sign-up, and sign out. | S |
| FR-51 | A signed-in person shall be able to save, list, open, edit and delete queries, with their dialect and preferences. | S |
| FR-52 | The owner of a query shall be able to create and revoke a public, read-only share link. Links do not expire by time. | S |
| FR-53 | A signed-in person shall be able to group queries into collections. | C |
| FR-54 | A person shall be able to delete their account and all of its data. | S |

## 4. Non-functional requirements

| ID | Category | Requirement |
| --- | --- | --- |
| NFR-01 | Privacy | The SQL shall leave the browser only when the person explicitly saves or shares it. Formatting never sends data anywhere. The deployed site shall make no third-party requests other than the sign-in redirect the person starts, and fonts shall be self-hosted. |
| NFR-02 | Privacy | The system shall use no analytics or tracking. Accounts are optional and required only for saving and sharing. |
| NFR-03 | Reliability | The formatter shall never throw to the interface; failures shall be returned as structured errors. |
| NFR-04 | Data safety | No action shall destroy the user's input without a way back (FR-23, FR-26). |
| NFR-05 | Performance | Editing shall stay responsive while a script is being formatted (FR-03). |
| NFR-06 | Accessibility | Every control shall be reachable by keyboard and have an accessible name. Focus shall be visible. Status changes shall be announced. Motion shall respect `prefers-reduced-motion`. |
| NFR-07 | Compatibility | The layout shall work from 375 px wide upwards without horizontal page scroll. |
| NFR-08 | Portability | The build shall be static files that work from any base path. |
| NFR-09 | Maintainability | Dialect differences shall be declared in one place. Formatting logic shall not import React. |
| NFR-10 | Quality | Typecheck, lint, tests and build shall pass in CI before a change is merged. |
| NFR-11 | Honesty | Documentation and UI shall state limitations rather than hide them. |

## 5. External interfaces

| Interface | Description |
| --- | --- |
| User interface | Browser UI. Shortcuts: format (Ctrl/⌘ + Enter), copy (Ctrl/⌘ + Shift + C), clear (Ctrl/⌘ + Shift + Backspace) |
| Local storage | Keys under the `querylet:` prefix hold preferences, theme and draft |
| Clipboard | Written on user action only |
| File download | A `.sql` file created locally |
| Network | None while formatting. With the planned API: requests to the Querylet API on sign-in, save, list, share and delete, and the Google or GitHub sign-in redirect |

## 6. Verification

| Requirements | Verified by |
| --- | --- |
| FR-01 to FR-07 | `tests/format.test.ts`, `tests/batches.test.ts`, `tests/scanner.test.ts`, `tests/dialects.test.ts` |
| FR-10 to FR-15 | `tests/preferences.test.ts` |
| FR-21 | `tests/statistics.test.ts` |
| FR-20 to FR-27, FR-31 | `tests/workspace.test.tsx` |
| FR-32 | `tests/landing.test.ts` |
| NFR-06, NFR-07 | Manual review in a browser at 375 px and 1366 px |
| NFR-10 | `.github/workflows/ci.yml` |
| FR-50 to FR-54 | Planned: the API integration tests defined in spec 001 |

Every sample query and fixture runs through the semantic-preservation check with several preference combinations, so a new fixture is covered automatically.
