# ADR-0001: Format in the browser, in a Web Worker

- **Status:** Accepted
- **Date:** 2026-11-25

## Context

People paste production queries into a formatter. Those queries can contain table names, customer identifiers and literals. Many online formatters send the text to a server. We want a tool people can use at work without asking whether it is safe.

Formatting a large script can also take long enough to block the page if it runs on the main thread.

## Decision

All formatting runs in the user's browser. There is no backend and no network request after the page loads. The formatter runs in a dedicated Web Worker (`format.worker.ts`), reached through a small client (`formatClient.ts`) that tags each request with an id, so a slow format never blocks typing and a stale result is discarded.

## Alternatives considered

- **Server-side formatting API:** simpler to scale, but it means sending private SQL to a third party, which is the main thing we want to avoid.
- **Formatting on the main thread:** less code, but it freezes the editor on large scripts.

## Consequences

- Privacy is a property of the architecture and not a policy, so it can be stated plainly and checked in the browser's network tab.
- The site can be hosted as static files anywhere.
- The formatter must stay free of DOM and React imports so it can run in a worker.
- Features that need a server, such as shareable links, would require revisiting this decision.
