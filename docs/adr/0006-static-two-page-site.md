# ADR-0006: A static site with a project page and an app page

- **Status:** Accepted
- **Date:** 2026-11-25

## Context

New visitors need to understand what Querylet is and try it before committing. People who already use it want the editor immediately, with nothing in the way. Both must be free to host and need no server.

## Decision

Build two entry points with Vite: the project page at `/` and the formatter at `/app/`. The project page includes a small working playground that uses the same formatting engine, so a visitor can try it without leaving. Links between pages are relative, so the site works from any base path, such as GitHub Pages.

The two pages share styles, design tokens and the formatting engine. The editor itself (CodeMirror) loads only on the app page.

## Alternatives considered

- **One page with everything:** a heavy first load for people who only want to read.
- **A separate marketing site:** two projects to maintain and two sets of styles.
- **A single-page app with a router:** more code for two pages that share no navigation state.

## Consequences

- The project page stays light and the app stays focused.
- The playground is a second, simpler editor, so its behaviour must stay consistent with the app by sharing the formatter and preferences, not by copying logic.
- Deployment is a folder of static files.
