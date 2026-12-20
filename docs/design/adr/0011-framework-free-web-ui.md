# ADR-0011: Build the web UI with plain HTML, CSS and JavaScript

| | |
|---|---|
| **Status** | Accepted |
| **Decided** | 2026-11-13, in PR #1 |
| **Recorded** | 2026-12-19 |
| **Deciders** | Rupeshwar Rao |
| **Requirements** | BR-02, BR-07, BR-08, C-04, FR-UI-\*, FR-SEC-09 |

## Context

The UI is two pages: search and file viewer. It must work under a strict Content-Security-Policy (`default-src 'self'`), never render repository content as HTML, and be served by the C++ binary without a Node.js toolchain in the build or the Docker image.

## Options considered

1. **React / Vue / Svelte SPA**: rich component model, but needs a JS build pipeline, and third-party code ships in the bundle.
2. **htmx / Alpine.js**: small, but still third-party scripts; some features rely on inline attributes that CSP restricts.
3. **Plain HTML + CSS + ES2020 JavaScript** with a tiny shared helper module.

## Decision

We will write the UI in plain HTML, CSS and JavaScript (`common.js`, `app.js`, `file.js`), with no third-party assets. All DOM building goes through `CS.el()`, which sets `textContent`. Syntax highlighting is a small token-based highlighter in `common.js`.

## Consequences

**Positive**
- No build step; the files are served as they are; the CSP needs no exceptions.
- XSS is ruled out by construction (no `innerHTML` with server data).
- Total UI code is about 650 lines and easy to audit.

**Negative / trade-offs**
- The highlighter is approximate compared with a full grammar library.
- No component framework; UI tests would need a browser runner (an open gap in the RTM).

## Verification

Inspection of `web/`; `HttpApiTest.SecurityHeadersAreSet` (CSP); Docker CI job loads `/` and `/favicon.ico`.
