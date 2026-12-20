# Diagram sources

The images in [docs/images/](../images) are generated from the files in this folder, so every diagram can be reviewed as text in a pull request and regenerated identically.

| Source | Kind | Used in |
|---|---|---|
| `sdlc-lifecycle.html` | Poster | [SDLC](../process/sdlc.md), [charter](../planning/project-charter.md), [docs index](../README.md) |
| `architecture-overview.html` | Poster | [HLD](../design/HLD.md), [README](../../README.md) |
| `test-pyramid.html` | Poster | [Test plan](../testing/test-plan.md), [test report](../testing/test-report-0.1.0.md) |
| `business-context.mmd`, `as-is-to-be.mmd`, `use-case-overview.mmd` | Mermaid | [BRD](../requirements/BRD.md), [charter](../planning/project-charter.md) |
| `architecture-containers.mmd`, `architecture-components.mmd`, `runtime-paths.mmd` | Mermaid | [HLD](../design/HLD.md) |
| `deployment-options.mmd` | Mermaid | [Deployment guide](../operations/deployment-guide.md) |
| `ci-pipeline.mmd`, `traceability-chain.mmd`, `git-history.mmd` | Mermaid | [SDLC](../process/sdlc.md), [project plan](../planning/project-plan.md) |
| `wbs.mmd`, `project-timeline.mmd` | Mermaid | [Project plan](../planning/project-plan.md) |
| `defect-lifecycle.mmd` | Mermaid | [Test plan](../testing/test-plan.md) |
| `release-workflow.mmd` | Mermaid | [Release process](../release/release-process.md) |
| `issue-triage.mmd` | Mermaid | [Maintenance plan](../maintenance/maintenance-plan.md) |
| `incident-response.mmd` | Mermaid | [Runbook](../operations/runbook.md) |
| — (captured from a running server) | Screenshot | `ui-search.png`, `ui-file-viewer.png` in the [BRD](../requirements/BRD.md), [release notes](../release/release-notes-0.1.0.md), [test report](../testing/test-report-0.1.0.md) |

## Rendering

Requirements: Node 18+ and Chrome, Chromium or Edge (set `CHROME_PATH` if it isn't found). The first run downloads the pinned `@mermaid-js/mermaid-cli` through `npx`; it uses the installed browser, so no browser is downloaded.

```sh
node tools/render_docs_images.mjs                  # every diagram
node tools/render_docs_images.mjs ci-pipeline wbs  # only these
```

To refresh the UI screenshots, serve this repository and pass its URL:

```sh
./build/codescope serve . --no-index-file &
node tools/render_docs_images.mjs --ui http://127.0.0.1:8080 ui-search ui-file-viewer
```

## Style

- Mermaid diagrams share the theme in [mermaid-config.json](mermaid-config.json): CodeScope plum, amber and coral on white, matching `web/style.css`.
- Posters share [poster.css](poster.css) and declare their size with `<meta name="render-size" content="WIDTHxHEIGHT">`.
- Use the `classDef`s already in the sources: `key` (dark, the main element), `store` (data stores), `ext` (external or optional), `good` / `bad` (outcomes).
- Diagrams that state facts (counts, dates, measurements) must match the document they appear in; update both in the same pull request.
