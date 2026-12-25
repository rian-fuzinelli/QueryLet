# ADR-0004: Verify every result with a lexical scanner

- **Status:** Accepted
- **Date:** 2026-11-25

## Context

A formatter that quietly changes a string literal or drops a comment is worse than no formatter. The underlying library could have a bug, and a dialect we map imperfectly could mangle a rare construct. We cannot parse every dialect ourselves.

## Decision

After every successful format, Querylet compares the input and the output in a canonical form. Code is compared without letter case and without whitespace, except where a space is all that separates two words. The kind of each segment is compared too, so code that turns into a comment (`- -1` into `--1`) is a difference. String literals, quoted identifiers and comments must match exactly. If they differ, the result is still shown, with a warning that it needs review.

To find where strings, quoted identifiers and comments begin and end, Querylet uses a small lexical scanner (`src/lib/sqlScanner.ts`). It does not parse SQL. Its rules come from the dialect definition: bracketed identifiers, backtick identifiers, dollar-quoted strings, `E'...'` strings, Oracle `q'[...]'` strings, backslash escapes and `#` comments. The same scanner supports statement counts and T-SQL `GO` splitting, so a semicolon or `GO` inside a string is never counted.

## Alternatives considered

- **Trust the library:** no extra code, no protection.
- **Parse and compare syntax trees:** the strongest check, but it needs a full parser per dialect.
- **Block the output when the check fails:** safer, but it hides a result the user may still want to inspect.

## Consequences

- Users get a visible guarantee, and the project can say exactly what it checks.
- The scanner must stay correct for every dialect. A dialect that quotes text in a way the scanner does not know can cause false warnings.
- Every fixture and sample runs through this check in tests with several preference combinations.
