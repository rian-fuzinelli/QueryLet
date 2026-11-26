# Architecture decision records

Each record captures one significant decision: the context, the choice, and what it costs. They follow the [Michael Nygard format](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions) with a short list of alternatives.

Records are never edited to change history. If a decision changes, add a new record and mark the old one **Superseded by ADR-NNNN**.

| ADR | Title | Status |
| --- | --- | --- |
| [0001](0001-format-in-the-browser.md) | Format in the browser, in a Web Worker | Accepted |
| [0002](0002-use-sql-formatter-library.md) | Use sql-formatter instead of writing a formatter | Accepted |
| [0003](0003-codemirror-over-monaco.md) | CodeMirror 6 as the editor | Accepted |
| [0004](0004-semantic-preservation-check.md) | Verify every result with a lexical scanner | Accepted |
| [0005](0005-dialect-registry.md) | Declare dialect differences in one registry | Accepted |
| [0006](0006-static-two-page-site.md) | A static site with a project page and an app page | Accepted |
| [0007](0007-optional-api-for-saving-and-sharing.md) | An optional API for saving and sharing queries | Accepted |
| [0008](0008-social-login-with-google-and-github.md) | Social login with Google and GitHub, in a cookie session | Accepted |
| [0009](0009-module-boundaries-in-one-database.md) | Module boundaries inside one database | Accepted |

To add one, copy [`template.md`](template.md), use the next number, and add a row above.
