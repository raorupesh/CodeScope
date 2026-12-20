# Software Requirements Specification (SRS): CodeScope

| | |
|---|---|
| **Document ID** | CS-SRS-001 |
| **Version** | 1.0 |
| **Status** | Baselined |
| **Product release** | 0.1.0 |
| **Owner** | Rupeshwar Rao (Maintainer) |
| **Last updated** | 2026-12-19 |
| **Parent document** | [Business Requirements Document](BRD.md) |
| **Related documents** | [Use cases & user stories](use-cases.md) · [Traceability matrix](traceability-matrix.md) · [HLD](../design/HLD.md) · [LLD](../design/LLD.md) |

### Revision history

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-19 | R. Rao | First baseline: specifies release 0.1.0 as built and tested |

---

## 1. Introduction

### 1.1 Purpose

This document specifies the functional and non-functional requirements of CodeScope release 0.1.0. It refines the business requirements (BR-xx) in the [BRD](BRD.md) into testable software requirements. Each requirement is traced to its implementation and its automated tests in the [traceability matrix](traceability-matrix.md).

### 1.2 Conventions

- **Requirement IDs:** `FR-<area>-<nn>` for functional, `NFR-<area>-<nn>` for non-functional, `IR-<nn>` for interfaces, and `C-<nn>` for constraints.
- **Keywords:** *shall* is mandatory, *should* is recommended, and *may* is optional.
- **Priority** uses MoSCoW: **M**ust, **S**hould, **C**ould.
- **Verification method:** **T**est (automated), **D**emonstration (CI smoke test or manual run), **I**nspection (code or config review), **A**nalysis (benchmark).

### 1.3 Definitions

See the [BRD glossary](BRD.md#12-glossary). Additional terms:

| Term | Meaning |
|---|---|
| Repository root | The directory given to `codescope <command> <repo>` |
| Repository path | A path relative to the root, with `/` separators |
| Live document | An indexed file that has not been removed (tombstoned) |
| Matching line | A line containing at least one occurrence of the query; the unit counted by `limit` |

## 2. Overall description

### 2.1 Product perspective

CodeScope is a standalone program, a single native executable, that reads a local directory tree and serves search over it. It has no database and no external services, and makes no outbound network calls.

```mermaid
flowchart LR
    Dev(["Developer<br/>(browser)"]) -- "HTTP: web UI" --> CS
    Script(["Script / tool"]) -- "HTTP: REST/JSON" --> CS
    Term(["Developer<br/>(terminal)"]) -- "CLI" --> CS
    Proxy(["Optional reverse proxy<br/>with authentication"]) -. "HTTP" .-> CS
    CS["CodeScope<br/>single process"] -- "read-only walk + read" --> Repo[("Source repository<br/>(local filesystem)")]
    CS -- "atomic write / validated read" --> Idx[("index.bin")]
```

### 2.2 Product functions (summary)

1. **Index** a repository: walk, filter, tokenize into trigrams, extract C/C++ definitions.
2. **Keep the index current** incrementally, and persist it to disk.
3. **Search** for literal substrings, with filters, highlights and context.
4. **Look up** C/C++ definitions.
5. **Serve** files, search, definitions and statistics over a REST API and a web UI.
6. **Expose** the same search, definition lookup and indexing through a CLI.

### 2.3 User classes

| User class | Interface | Frequency | Technical expertise |
|---|---|---|---|
| Interactive developer | Web UI | Many times an hour | Medium–high |
| Terminal user | CLI | Ad hoc | High |
| Integrator | REST API | Automated | High |
| Operator | CLI flags, Docker | At setup and upgrades | High |

### 2.4 Operating environment

- **OS:** Linux (Ubuntu 24.04 in CI), Windows 10/11; any OS with a C++20 toolchain is expected to work.
- **Browsers:** current evergreen browsers (Chrome, Edge, Firefox, Safari) for the web UI.
- **Container:** Docker; an Ubuntu 24.04 LTS base image; runs as non-root UID 10001.

### 2.5 Design and implementation constraints

| ID | Constraint |
|---|---|
| C-01 | No runtime network dependency other than serving HTTP (BR-04). |
| C-02 | C++20; CMake ≥ 3.25; gcc 11+, clang 14+, MSVC 2022. |
| C-03 | Third-party code is fetched at configure time, pinned to a version and verified by SHA-256. |
| C-04 | The web UI is static HTML/CSS/JS with no build step and no third-party scripts, so CSP `default-src 'self'` holds. |
| C-05 | One repository per process. |

### 2.6 Assumptions and dependencies

As in the [BRD §8](BRD.md#8-assumptions-constraints-and-dependencies): A-01 to A-04 and D-01 to D-04.

## 3. Functional requirements

### 3.1 Indexing (FR-IDX)

| ID | Requirement | Pri | Verify | BR |
|---|---|---|---|---|
| FR-IDX-01 | The system shall recursively list the regular files under the repository root, reporting each as a repository path sorted by UTF-8 path, and **shall not follow symbolic links**. | M | T | BR-01, BR-07 |
| FR-IDX-02 | The system shall **not enter** directories whose name is in the ignore list. The default list is `.git`, `.hg`, `.svn`, `node_modules`, `build`, `third_party`, and it can be replaced with `--ignore`. The number of pruned directories shall be reported. | M | T | BR-09 |
| FR-IDX-03 | The system shall skip files larger than `max_file_bytes` (default 1 MiB, set with `--max-file-bytes`). | M | T | BR-09 |
| FR-IDX-04 | The system shall treat a file as binary if a NUL byte occurs in its first 8 KiB, and shall skip it. An unchanged binary file (same mtime and size) shall not be read again on the next re-index in the same process. | M | T | BR-01 |
| FR-IDX-05 | The system shall index each file's distinct, ASCII-case-folded trigrams in an inverted index, mapping each trigram to an ascending list of document ids. | M | T | BR-01 |
| FR-IDX-06 | On re-index, the system shall: (a) not re-read or re-tokenize files whose mtime and size are unchanged; (b) re-index changed files; (c) add new files; (d) remove deleted files and files that became ignored, binary or too large. | M | T | BR-05 |
| FR-IDX-07 | A file that can't be read shall be counted as a read error and skipped, without aborting the run. | M | T | BR-05 |
| FR-IDX-08 | File names that are not ASCII (for example Japanese) shall be indexed and reported correctly on every platform. | M | T | BR-08 |
| FR-IDX-09 | Each run shall record statistics: files seen, indexed, unchanged, removed, skipped by reason (binary, too large, ignored), read errors, definitions found and elapsed time. | S | T | BR-05 |

### 3.2 Search (FR-SRCH)

| ID | Requirement | Pri | Verify | BR |
|---|---|---|---|---|
| FR-SRCH-01 | The system shall return every line containing the query as a **literal substring**. Matching shall be ASCII case-insensitive by default, and case-sensitive on request. | M | T | BR-01 |
| FR-SRCH-02 | The system shall never report a match that doesn't exist: every trigram candidate shall be verified against the file content. | M | T | BR-01 |
| FR-SRCH-03 | Queries shorter than 3 bytes shall be answered by scanning all live documents and reported with `used_index = false`. An empty query shall return no results. | M | T | BR-01 |
| FR-SRCH-04 | The system shall filter results by a list of file extensions (case- and dot-normalized, so `hpp`, `.HPP` and `.hpp` are the same) and by a path prefix. | M | T | BR-01 |
| FR-SRCH-05 | The system shall stop after `limit` matching lines and report `truncated = true`. The default is 200; the API caps the value at 5000 and rejects 0. | M | T | BR-01, BR-07 |
| FR-SRCH-06 | The system shall return N context lines before and after each matching line, without crossing file boundaries. The API default is 1 and the maximum 10; the CLI default is 0. | M | T | BR-02 |
| FR-SRCH-07 | Results shall be grouped by file. Each matching line shall carry its 1-based line number, the line text without a trailing `\r`, and highlight ranges as `[start, end)` UTF-8 byte offsets. Several matches on one line shall be merged into one entry. | M | T | BR-02 |
| FR-SRCH-08 | Each response shall report `took_ms`, `total_files`, `total_matches`, `candidates` and `used_index`. | S | T | BR-06 |
| FR-SRCH-09 | Removed documents shall never appear in results. | M | T | BR-05 |

### 3.3 Go to definition (FR-DEF)

| ID | Requirement | Pri | Verify | BR |
|---|---|---|---|---|
| FR-DEF-01 | For C/C++ files (`.c .h .cc .cpp .cxx .c++ .hh .hpp .hxx .h++ .ipp .inl .tpp`), the system shall extract definitions of these kinds: `class`, `struct`, `union`, `enum`, `namespace`, `function`, `macro` (`#define`) and `alias` (`using X =`, `typedef`). | S | T | BR-03 |
| FR-DEF-02 | The system shall **not** report forward declarations, function declarations (`;`, `= 0`, `= default`), calls, control-flow statements, or text inside comments as definitions. | S | T | BR-03 |
| FR-DEF-03 | Definition line numbers shall be 1-based and match the file viewer. | S | T | BR-03 |
| FR-DEF-04 | A lookup of `name` shall return every definition of `name`. A lookup of `a::name` shall prefer definitions whose written name ends with `a::name`, and fall back to all `name` definitions if there are none. | S | T | BR-03 |
| FR-DEF-05 | Results shall be ordered types first, then aliases and namespaces, then functions, then macros; then by path and line. There shall be at most 50. | C | I | BR-03 |
| FR-DEF-06 | Definitions in non-C/C++ files shall not be extracted. | S | T | BR-03 |

### 3.4 File viewing (FR-FILE)

| ID | Requirement | Pri | Verify | BR |
|---|---|---|---|---|
| FR-FILE-01 | Given an indexed repository path, the system shall return the file's lines and a detected language name. | M | T | BR-02 |
| FR-FILE-02 | File content shall be served **from the in-memory index only**; a client-supplied path shall never be used to open a file. | M | T | BR-07 |
| FR-FILE-03 | Invalid paths (absolute, drive letters, `..`, `:` streams, NUL) shall be rejected as invalid; valid but unindexed paths shall be reported as not found. | M | T | BR-07 |

### 3.5 Persistence (FR-PER)

| ID | Requirement | Pri | Verify | BR |
|---|---|---|---|---|
| FR-PER-01 | `serve` shall persist the index to `index.bin` by default; `--index FILE` changes the location, and `--no-index-file` turns persistence off. | M | T | BR-05 |
| FR-PER-02 | Saving shall be atomic: write to a temporary file, then rename it over the target. | M | I, T | BR-05 |
| FR-PER-03 | Loading shall validate the magic, the version, all lengths, path uniqueness, trigram range, varint well-formedness, id ordering and bounds, and the absence of trailing bytes. Any failure shall reject the file. | M | T | BR-05, BR-07 |
| FR-PER-04 | On start, the system shall load a valid saved index and then run an incremental re-index. If the file is missing or rejected, it shall build from scratch and record the reason. | M | T | BR-05 |
| FR-PER-05 | The saved index shall not contain file contents. After a load, unchanged files are read back without re-tokenizing them. | S | T | BR-09 |
| FR-PER-06 | Removed documents shall be dropped and ids renumbered densely on save. | S | T | BR-09 |

### 3.6 Re-indexing and concurrency (FR-RIX)

| ID | Requirement | Pri | Verify | BR |
|---|---|---|---|---|
| FR-RIX-01 | A re-index shall build a new, complete index snapshot without modifying the one in use, then publish it atomically. | M | T | BR-05 |
| FR-RIX-02 | Searches running during a re-index shall complete against the snapshot they started with, and stay valid after it is replaced. | M | T | BR-05 |
| FR-RIX-03 | At most one re-index shall run at a time. A background re-index requested while one is running shall be reported as `already_running`. | M | T | BR-05 |

### 3.7 REST API (FR-API)

Full contract: [LLD §5](../design/LLD.md#5-rest-api-contract).

| ID | Requirement | Pri | Verify | BR |
|---|---|---|---|---|
| FR-API-01 | `GET /health` shall return `200 {"status":"ok"}`. | M | T | BR-08 |
| FR-API-02 | `GET /api/search` shall accept `q` (required), `case`, `ext`, `path`, `limit` and `context`, and return the FR-SRCH response. A missing `q` or an invalid `limit`/`context` shall return 400. | M | T | BR-06 |
| FR-API-03 | `GET /api/definition?symbol=` shall return `{symbol, definitions[]}`; an invalid symbol returns 400. | S | T | BR-06 |
| FR-API-04 | `GET /api/file?path=` shall return `{path, language, lines}`; 400 for an invalid path, 404 for an unindexed path. | M | T | BR-06 |
| FR-API-05 | `GET /api/stats` shall return index size and last-run statistics and the re-index state. | S | T | BR-06 |
| FR-API-06 | `POST /api/reindex` shall start a background re-index and return `202 {"status":"started"\|"already_running"}` immediately. | M | T | BR-05 |
| FR-API-07 | Errors shall be returned as `{"error": "..."}` with 400, 403, 404, 413 or 500. A 500 shall say only `internal error`. | M | T | BR-07 |
| FR-API-08 | JSON output shall replace invalid UTF-8 rather than fail, so no file content can break a response. | M | T | BR-06 |
| FR-API-09 | The server shall serve the static web UI from the web directory. | M | D | BR-06 |

### 3.8 Web UI (FR-UI)

| ID | Requirement | Pri | Verify | BR |
|---|---|---|---|---|
| FR-UI-01 | The search page shall search as the user types, 200 ms after the last keystroke, and show the match count and server time. | M | D | BR-01 |
| FR-UI-02 | Inputs for extension filter, path filter and case sensitivity shall be offered. | M | D | BR-01 |
| FR-UI-03 | Results shall be grouped by file with syntax highlighting, highlighted matches and context lines; line numbers shall link to the file viewer at that line. | M | D | BR-02 |
| FR-UI-04 | When the query is a C/C++ identifier (optionally qualified), a definitions panel shall list where it is defined. | S | D | BR-03 |
| FR-UI-05 | The file viewer shall open at and highlight the target line. Double-clicking an identifier shall go to its definition, or show a list if there are several. | S | D | BR-02, BR-03 |
| FR-UI-06 | Keyboard: <kbd>/</kbd> focuses search, <kbd>↓</kbd>/<kbd>↑</kbd> move between results, <kbd>Enter</kbd> opens one, <kbd>Esc</kbd> returns to the search box or closes the popover. | S | D | BR-01 |
| FR-UI-07 | "Show more results" shall raise the limit by 200 at a time, up to 5000. | C | D | BR-01 |
| FR-UI-08 | A Re-index button shall trigger `POST /api/reindex` and show progress until it finishes. | S | D | BR-05 |

### 3.9 Command-line interface (FR-CLI)

| ID | Requirement | Pri | Verify | BR |
|---|---|---|---|---|
| FR-CLI-01 | `codescope search <repo> <query> [--case] [--ext] [--path] [--limit] [--context]` shall print grep-like `path:line:text` (context as `path-line-text`), a summary on stderr, and exit with **0** if anything matched, **1** if nothing did. | M | D | BR-06 |
| FR-CLI-02 | `codescope def <repo> <symbol>` shall print `path:line: [kind] text` for each definition and exit **0** if any was found, **1** if none. | S | D | BR-03 |
| FR-CLI-03 | `codescope index <repo> --index FILE` shall build or update a saved index, print ingest statistics, and exit **1** if an error was recorded (for example, the save failed). | S | D | BR-05 |
| FR-CLI-04 | `codescope serve <repo> [--host] [--port] [--web] [--allow-host]` shall index the repository and then serve the API and UI. | M | D | BR-06 |
| FR-CLI-05 | `--help` and `--version` shall exit 0. A usage error shall print the message and the usage text and exit **2**. A runtime error shall exit **1**. | M | D | BR-06 |

### 3.10 Security (FR-SEC)

Rationale and threat analysis: [threat-model.md](../design/threat-model.md).

| ID | Requirement | Pri | Verify | BR |
|---|---|---|---|---|
| FR-SEC-01 | The server shall bind to `127.0.0.1` by default. | M | I | BR-07 |
| FR-SEC-02 | Requests whose `Host` header is not `localhost`, `127.0.0.1`, `[::1]`, the bound address or an `--allow-host` entry shall be rejected with 403 before routing (DNS-rebinding defense). `--allow-host "*"` disables the check. | M | T | BR-07 |
| FR-SEC-03 | A POST whose `Origin` header is present and does not match the server shall be rejected with 403. | M | T | BR-07 |
| FR-SEC-04 | Request bodies shall be capped at 64 KiB; a larger body is rejected with 413. | M | T | BR-07 |
| FR-SEC-05 | Every response shall carry `Content-Security-Policy` (`default-src 'self'`, `frame-ancestors 'none'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` and `Cross-Origin-Resource-Policy: same-origin`. | M | T | BR-07 |
| FR-SEC-06 | At read time, the file source shall refuse a path that is now a symlink or whose resolved location is outside the root. | M | T | BR-07 |
| FR-SEC-07 | Exception details and internal error messages shall be logged on the server and never returned to clients. | M | T | BR-07 |
| FR-SEC-08 | `symbol` shall accept only identifier characters, `::` and `~`, up to 200 characters. | M | T | BR-07 |
| FR-SEC-09 | The web UI shall insert all server-provided text with `textContent`, never as HTML. | M | I | BR-07 |

## 4. External interface requirements

| ID | Interface | Specification |
|---|---|---|
| IR-01 | **User interface** | Two static pages, `index.html` (search) and `file.html` (viewer), plus `style.css` and three scripts; no third-party assets. See FR-UI. |
| IR-02 | **REST API** | HTTP/1.1, JSON (UTF-8). Endpoints and schemas: [LLD §5](../design/LLD.md#5-rest-api-contract). |
| IR-03 | **CLI** | Commands and flags: FR-CLI and `codescope --help`. Exit codes: 0 success or match, 1 no match or runtime error, 2 usage error. |
| IR-04 | **Filesystem (input)** | Read-only access to the repository root; no writes. |
| IR-05 | **Filesystem (index)** | Read and write of one index file and its `.tmp` sibling. Binary format v2: [LLD §4.3](../design/LLD.md#43-on-disk-index-format-v2). |
| IR-06 | **Container** | Port 8080; `/repo` (read-only mount) and `/data` (index volume). |

## 5. Non-functional requirements

Measured values come from the [README benchmarks](../../README.md#benchmarks) (reference laptop: i5-10210U, 8 GB, hard disk, Windows 11, MSVC 19.44).

### 5.1 Performance and capacity

| ID | Requirement | Target | Measured (0.1.0) | Verify | BR |
|---|---|---|---|---|---|
| NFR-PERF-01 | Query latency on a ~15 MB repository, case-insensitive, limit 200 | p50 ≤ 10 ms, p95 ≤ 50 ms | p50 2.41 ms, p95 7.76 ms | A | BR-01 |
| NFR-PERF-02 | Full index build of a ~15 MB repository, single-threaded | ≤ 5 s | 1.2–2.2 s | A | BR-09 |
| NFR-PERF-03 | Index size on disk | ≤ 25 % of source size | 17 % | A | BR-09 |
| NFR-PERF-04 | Searches are not blocked by a running re-index | No lock held during a search | Only the snapshot pointer copy is locked | T, I | BR-05 |
| NFR-PERF-05 | Restart with a valid index skips tokenizing unchanged files | Yes | Yes (`SerializerTest.LoadedIndexIsCompletedWithoutRetokenizing`) | T | BR-05 |
| NFR-CAP-01 | Process RSS while serving | ≤ 3× source size | 2.5× | A | BR-09 |
| NFR-CAP-02 | Largest file indexed | Configurable; default 1 MiB | — | T | BR-09 |

### 5.2 Reliability

| ID | Requirement | Verify |
|---|---|---|
| NFR-REL-01 | A crash or power loss during a save shall never leave a partially written `index.bin`. | I, T |
| NFR-REL-02 | A corrupt, truncated or old-version index file shall cause a rebuild, never a crash or wrong results. | T |
| NFR-REL-03 | Unreadable files, invalid UTF-8 and files that change while being read shall not abort indexing or crash a request. | T |
| NFR-REL-04 | Code shall be free of memory errors and undefined behavior detectable by ASan and UBSan over the full test suite. | T (CI) |

### 5.3 Security

| ID | Requirement | Verify |
|---|---|---|
| NFR-SEC-01 | No code leaves the host: no outbound network connections at runtime. | I |
| NFR-SEC-02 | The default configuration shall expose no endpoint to other hosts or to other websites in the user's browser. | T, I |
| NFR-SEC-03 | All mitigations in the [threat model](../design/threat-model.md) marked *Implemented* shall have an automated test or a CI check. | T |
| NFR-SEC-04 | The container shall run as a non-root user with the repository mounted read-only. | I, D |
| NFR-SEC-05 | Vulnerabilities shall be reported through private GitHub advisories ([SECURITY.md](../../SECURITY.md)) and acknowledged within a week. | I |

### 5.4 Portability and deployment

| ID | Requirement | Verify |
|---|---|---|
| NFR-PORT-01 | Build and pass all tests with gcc and clang on Ubuntu 24.04, and with MSVC on Windows. | T (CI) |
| NFR-PORT-02 | Paths shall be handled as UTF-8 on every platform (never the Windows ANSI code page). | T |
| NFR-DEP-01 | A Docker image shall be built from source in a multi-stage build and pass an end-to-end API check in CI. | D (CI) |
| NFR-DEP-02 | The Docker base image shall stay on Ubuntu LTS releases. | I (Dependabot config) |

### 5.5 Maintainability

| ID | Requirement | Verify |
|---|---|---|
| NFR-MAINT-01 | Each component shall have its own header in `include/codescope/` and its own unit-test suite. | I |
| NFR-MAINT-02 | File access shall go through the `IFileSource` interface so that tests can use an in-memory repository. | I |
| NFR-MAINT-03 | CI shall build with warnings as errors (`-DCODESCOPE_WERROR=ON`) on gcc and clang. | T (CI) |
| NFR-MAINT-04 | Third-party downloads shall be pinned by SHA-256, and CI actions pinned by commit SHA and kept current by Dependabot. | I |
| NFR-MAINT-05 | Significant design decisions shall be recorded as [ADRs](../design/adr/README.md). | I |

### 5.6 Usability

| ID | Requirement | Verify |
|---|---|---|
| NFR-USE-01 | The full search → open → go-to-definition flow shall be possible with the keyboard alone. | D |
| NFR-USE-02 | Error messages from the API and CLI shall say which parameter was wrong and what is expected. | I, D |
| NFR-USE-03 | Empty states (no query, no results) shall be explained in the UI. | D |

### 5.7 Licensing

| ID | Requirement |
|---|---|
| NFR-LIC-01 | CodeScope is released under MIT. Every runtime dependency shall be under a license compatible with MIT (cpp-httplib: MIT; nlohmann/json: MIT). |

## 6. Known limitations (accepted for 0.1.0)

| Limitation | Accepted because | Planned follow-up |
|---|---|---|
| Literal search only, ASCII-only case folding | Covers most code-search needs; keeps verification simple and fast | Regex with RE2 + trigram pre-filter |
| Heuristic C/C++ definitions; names inside `namespace x { }` are unqualified | No build integration needed (BR-08) | Scope tracking |
| One repository per process | Simplest deployment | `repo:` filter, several indexes |
| All file contents kept in RAM | Fast verification (NFR-PERF-01) | Memory-mapped contents ([ADR-0005](../design/adr/0005-keep-file-contents-in-memory.md)) |
| Single-threaded indexing | Builds already meet NFR-PERF-02 | Parallel tokenizing, with a measured speedup |
