# Changelog

All notable changes to CodeScope are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/). The release process is in [docs/release/release-process.md](docs/release/release-process.md).

## [Unreleased]

## [0.1.0] - 2026-12-20

The first tagged release. The code was complete on 2026-11-15 (PR #5); the release adds the full lifecycle documentation and was tagged on 2026-12-20.

### Added
- Lifecycle documentation: project charter, project plan, risk register and retrospective (`docs/planning/`); SDLC process (`docs/process/`); test plan, test cases and the 0.1.0 test report (`docs/testing/`); release process and 0.1.0 release notes (`docs/release/`); deployment guide and runbook (`docs/operations/`); maintenance plan (`docs/maintenance/`).
- Rendered diagrams and UI screenshots in `docs/images/`, generated from sources in `docs/diagrams/` by `tools/render_docs_images.mjs`.
- `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, issue forms, a pull request template and `CODEOWNERS`.
- Trigram inverted index with literal substring search: case-sensitive or not, filtered by extension and path prefix, with context lines and highlight ranges (#1).
- Query execution: posting lists intersected shortest first, candidates verified with Boyer–Moore–Horspool; queries under 3 bytes scan every file and say so (#1).
- REST API: `/api/search`, `/api/file`, `/api/stats`, `/api/reindex`, `/health` (#1); `/api/definition` (#3).
- Web UI: search as you type, results grouped by file, file viewer (#1); syntax highlighting, keyboard navigation, "show more results", empty states, definitions panel and double-click go to definition (#3).
- CLI: `codescope search`, `index`, `serve` (#1) and `def` (#3), with grep-like output and exit codes 0 / 1 / 2.
- Incremental re-indexing by mtime and size, published by immutable snapshot swap so searches never block (#1).
- Crash-safe on-disk index (`index.bin`) with atomic save and validated load (#1); format v2 with delta + varint posting lists, 63 % smaller on disk (#3).
- Go to definition for C/C++ with a line-based heuristic (#3).
- Ignored directories (`.git`, `node_modules`, `build`, …) pruned during the walk (#3).
- Benchmark harness `codescope_bench` and `grep` baseline script, with measured results in the README (#1, #3).
- Dockerfile: multi-stage build, non-root user, read-only repository mount (#1).
- GitHub Actions CI: gcc, clang, ASan + UBSan on both, MSVC, Docker end-to-end (#1); build steps skipped for documentation-only changes (#2).
- Branding: logo, favicon, social preview (#2).
- Requirements and design documentation: BRD, SRS, use cases, traceability matrix, HLD, LLD, flowcharts, sequence diagrams, threat model, 12 ADRs (#8, merged 2026-12-20).

### Security
- Host allow-list against DNS rebinding (`--allow-host` for extra names); cross-origin POSTs rejected; request bodies capped at 64 KB (#3).
- Content-Security-Policy, `X-Content-Type-Options: nosniff`, `frame-ancestors 'none'`, `Referrer-Policy: no-referrer` (#3).
- Error details logged on the server only (#3).
- Symlink and containment re-check on every file read (#3).
- Dependencies pinned by SHA-256; CI actions pinned by commit SHA; Dependabot; `SECURITY.md` (#3).

### Fixed
- Unchanged binary files were re-read on every re-index (#1, found by CI before merge).
- Crash on non-ASCII file names on Windows (#3).
- Test literals that MSVC rejected (#3).

### Changed
- `actions/checkout` 4.4.0 → 7.0.1 (#5).
- Dependabot limited to Ubuntu LTS releases for the Docker base image (#6).

[Unreleased]: https://github.com/raorupesh/CodeScope/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/raorupesh/CodeScope/releases/tag/v0.1.0
