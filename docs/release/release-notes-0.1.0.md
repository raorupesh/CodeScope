# CodeScope 0.1.0

The first release of CodeScope: a self-hosted code search server in C++20. It indexes a source tree with a trigram inverted index and answers literal substring queries in milliseconds through a web UI, a JSON REST API and a command-line tool. For C and C++ it can also show where a symbol is defined.

![CodeScope search page](../images/ui-search.png)

## Highlights

- **Fast literal search.** On `nlohmann/json` (1,651 files, 14.4 MB) the median query takes 2.41 ms and p95 is 7.76 ms, against 309 ms for `grep -rFi` on the same laptop.
- **Go to definition for C/C++.** Classes, structs, enums, namespaces, macros, aliases and functions, via a definitions panel, a double-click in the file viewer, `GET /api/definition` and `codescope def`.
- **Three interfaces.** Web UI (search as you type, file viewer, keyboard navigation), REST API, and grep-like CLI output with exit codes for scripts.
- **Always fresh, never blocking.** Re-indexing processes only changed files and builds a new snapshot off to the side; searches keep running during a re-index.
- **Small and restart-friendly.** Compressed posting lists (delta + varint) keep the index on disk at 17 % of the source size, and a crash-safe saved index means a restart doesn't rebuild from scratch.
- **Safe by default.** Binds to `127.0.0.1`; blocks DNS rebinding with a Host allow-list; rejects cross-site POSTs, oversized bodies, path traversal and symlink escapes; sends a strict Content-Security-Policy.

## Install

Build from source (CMake ≥ 3.25 and gcc 11+, clang 14+ or MSVC 2022):

```sh
git clone https://github.com/raorupesh/CodeScope && cd CodeScope
git checkout v0.1.0
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release
./build/codescope serve /path/to/repo        # open http://127.0.0.1:8080
```

Or with Docker:

```sh
docker build -t codescope:0.1.0 .
docker run --rm -p 127.0.0.1:8080:8080 -v /path/to/repo:/repo:ro -v codescope-data:/data codescope:0.1.0
```

See the [deployment guide](../operations/deployment-guide.md) for team setups behind a reverse proxy.

## Upgrade notes

This is the first release, so there is nothing to migrate. If you ran a build from before PR #3, its saved `index.bin` uses format v1; 0.1.0 detects that and rebuilds the index automatically on the first start.

## Known issues and limitations

- Literal search only; no regular expressions. Case-insensitive matching folds ASCII letters only.
- Go to definition is a heuristic, not a compiler-accurate index. Names inside `namespace x { … }` are recorded unqualified, so `x::name` falls back to every definition of `name`.
- One repository per server.
- File contents are kept in memory, so RAM use grows with the repository (about 2.5× the source size in the benchmark).
- No authentication. Keep the server on `127.0.0.1`, or put it behind a reverse proxy that adds a login.

## Quality

- 101 automated tests pass on gcc, clang and MSVC, and under AddressSanitizer + UndefinedBehaviorSanitizer on gcc and clang; a Docker end-to-end job checks the packaged image.
- 17 system and 15 web UI test cases passed in the release test cycle.
- CodeQL reports no open alerts.

Full details are in the [test report](../testing/test-report-0.1.0.md).

## Pull requests in this release

- #1 Core: trigram index, query engine, REST API, web UI, persistence (milestones M1 to M6)
- #2 Branding; CI skips builds for documentation-only changes
- #3 Go to definition, compressed index, UI polish, security hardening
- #5 `actions/checkout` 4.4.0 → 7.0.1
- #6 Docker base image kept on Ubuntu LTS releases
- #8 Requirements and design documentation
