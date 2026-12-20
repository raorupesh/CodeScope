# High-Level Design (HLD): CodeScope

| | |
|---|---|
| **Document ID** | CS-HLD-001 |
| **Version** | 1.1 |
| **Status** | Baselined |
| **Product release** | 0.1.0 |
| **Owner** | Rupeshwar Rao (Maintainer / Architect) |
| **Last updated** | 2026-12-20 |
| **Inputs** | [BRD](../requirements/BRD.md) · [SRS](../requirements/SRS.md) |
| **Detailed by** | [LLD](LLD.md) · [Flowcharts](flowcharts.md) · [Sequence & state diagrams](sequence-diagrams.md) · [Threat model](threat-model.md) · [ADRs](adr/README.md) · [Design notes](../DESIGN.md) |

---

## 1. Purpose and scope

This document describes the architecture of CodeScope 0.1.0: the system's context, its runtime building blocks, how they interact, how the system is deployed, and the strategies that meet the non-functional requirements. Algorithms, data layouts and interface contracts are in the [LLD](LLD.md). The engineering trade-offs, with measurements, are in the [design notes](../DESIGN.md).

![Architecture overview](../images/architecture-overview.png)

*The architecture on one page: layers, the immutable snapshot at the center, cross-cutting concerns and the measured results. The sections below give each view in detail; Version 1.1 (2026-12-20) added this overview and the deployment link to the [deployment guide](../operations/deployment-guide.md).*

## 2. Architectural drivers

| Driver | Source | Architectural response |
|---|---|---|
| Millisecond queries on a ~15 MB repository | NFR-PERF-01 | Trigram inverted index plus in-memory verification ([ADR-0001](adr/0001-trigram-inverted-index.md), [ADR-0005](adr/0005-keep-file-contents-in-memory.md)) |
| Searches never block on re-indexing | NFR-PERF-04, FR-RIX-\* | Immutable snapshots, published by pointer swap ([ADR-0003](adr/0003-immutable-snapshots-with-pointer-swap.md)) |
| Small index on a laptop | NFR-PERF-03, NFR-CAP-01 | Delta + varint posting lists ([ADR-0004](adr/0004-delta-varint-posting-lists.md)) |
| Fast and crash-safe restarts | FR-PER-\*, NFR-REL-01/02 | Custom binary format, atomic rename, strict validation ([ADR-0006](adr/0006-custom-binary-index-format.md)) |
| Safe by default | BR-07, FR-SEC-\* | Loopback binding, Host allow-list, CSP, read-time containment ([ADR-0009](adr/0009-loopback-default-and-host-allow-list.md)) |
| Simple to build and deploy | BR-08, C-02/03 | One C++20 binary with embedded HTTP and two header-only libraries ([ADR-0002](adr/0002-cpp20-single-binary.md), [ADR-0007](adr/0007-cpp-httplib-and-nlohmann-json.md)) |
| Testable without touching the disk | NFR-MAINT-02 | `IFileSource` seam ([ADR-0010](adr/0010-ifilesource-test-seam.md)) |
| Go to definition with no build integration | BR-03, BR-08 | Line-based heuristic extractor ([ADR-0008](adr/0008-heuristic-cpp-definition-extractor.md)) |

## 3. System context

```mermaid
flowchart TB
    subgraph Users
        Dev(["Developer<br/>web browser"])
        Term(["Developer<br/>terminal"])
        Tool(["Integrator<br/>script / CI / editor"])
    end

    CS["<b>CodeScope</b><br/>code search server<br/>(single process)"]

    Repo[("Source repository<br/>local directory, read-only")]
    Disk[("Index file<br/>index.bin")]
    Proxy(["Reverse proxy with auth<br/>(optional, operator-provided)"])

    Dev -- "HTTPS via proxy, or<br/>HTTP on 127.0.0.1" --> Proxy
    Proxy -- "HTTP" --> CS
    Dev -. "HTTP on 127.0.0.1 (default)" .-> CS
    Tool -- "REST/JSON" --> CS
    Term -- "codescope search / def / index" --> CS
    CS -- "walk, stat, read" --> Repo
    CS -- "atomic save / validated load" --> Disk
```

CodeScope has **no outbound dependencies at runtime**: no database, no message broker, no third-party API (BR-04).

## 4. Container view

CodeScope ships as one executable. The "containers" below are the runtime units inside that process and the static assets it serves.

```mermaid
flowchart LR
    subgraph Browser["User's browser"]
        UI["Web UI<br/>index.html + file.html<br/>plain JS, no framework"]
    end

    subgraph Proc["codescope process"]
        CLI["CLI front end<br/>main.cpp<br/>search · def · index · serve"]
        HTTP["HTTP layer<br/>HttpServer (cpp-httplib)<br/>security filter, routing, JSON"]
        SVC["Search service<br/>SearchService<br/>snapshot owner, re-index worker"]
        CORE["Search core<br/>QueryEngine · IngestPipeline<br/>TrigramIndex · DocStore · SymbolTable"]
        PERS["Persistence<br/>IndexSerializer"]
        SRC["File access<br/>IFileSource / FilesystemSource"]
    end

    Repo[("Repository")]
    Idx[("index.bin")]

    UI -- "fetch JSON" --> HTTP
    HTTP -- "static files" --> UI
    CLI --> SVC
    CLI -- "serve" --> HTTP
    HTTP --> SVC
    SVC --> CORE
    SVC --> PERS
    CORE --> SRC
    SRC --> Repo
    PERS --> Idx
```

## 5. Component view

```mermaid
flowchart TB
    HttpServer["HttpServer<br/><i>REST API + static UI</i>"]
    Main["main / CLI<br/><i>argument parsing, output</i>"]
    SearchService["SearchService<br/><i>facade: snapshots, re-index, persistence</i>"]
    QueryEngine["QueryEngine<br/><i>candidates → verify → filter</i>"]
    IngestPipeline["IngestPipeline<br/><i>walk → detect changes → tokenize</i>"]
    Snapshot["IndexSnapshot (immutable)<br/>TrigramIndex · DocStore · SymbolTable · IngestStats"]
    Tokenizer["Tokenizer<br/><i>trigrams()</i>"]
    Symbols["extract_symbols<br/><i>C/C++ definition heuristic</i>"]
    Serializer["IndexSerializer<br/><i>index.bin v2</i>"]
    FileSource["IFileSource<br/>FilesystemSource · test fakes"]
    PathUtils["path_utils<br/><i>normalize, to_utf8, language_of</i>"]

    Main --> SearchService
    Main --> HttpServer
    HttpServer --> SearchService
    SearchService --> QueryEngine
    SearchService --> IngestPipeline
    SearchService --> Serializer
    SearchService --> Snapshot
    QueryEngine --> Snapshot
    IngestPipeline --> Snapshot
    IngestPipeline --> FileSource
    IngestPipeline --> Tokenizer
    IngestPipeline --> Symbols
    Serializer --> Snapshot
    HttpServer --> PathUtils
    SearchService --> PathUtils
    FileSource --> PathUtils
```

| Component | Responsibility | Requirements |
|---|---|---|
| **HttpServer** | Security filter (Host, Origin, body size, headers), routing, parameter validation, JSON encoding, static files | FR-API-\*, FR-SEC-02 to 05/07/08 |
| **main (CLI)** | Parses commands and flags, prints grep-like output, sets exit codes, wires the service to the server | FR-CLI-\* |
| **SearchService** | Owns the current snapshot pointer; runs synchronous or background re-indexes; loads and saves the index; serves files and definitions | FR-RIX-\*, FR-PER-04, FR-FILE-\*, FR-DEF-04/05 |
| **IngestPipeline** | Produces a new snapshot from the previous one and the file listing; change detection; filters | FR-IDX-\* |
| **QueryEngine** | Executes a search against one snapshot | FR-SRCH-\* |
| **TrigramIndex / PostingList** | Inverted index with compressed posting lists, intersection, tombstones | FR-IDX-05, FR-SRCH-02/03/09 |
| **DocStore** | Document metadata, shared contents and symbols; path → id lookup | FR-FILE-01 |
| **SymbolTable / extract_symbols** | Definition extraction and name lookup | FR-DEF-\* |
| **IndexSerializer** | On-disk format v2: atomic save, validated load | FR-PER-01 to 06 |
| **IFileSource / FilesystemSource** | Directory walk with pruning; contained reads | FR-IDX-01/02, FR-SEC-06 |
| **Web UI** | Search page and file viewer | FR-UI-\* |

## 6. Runtime view (summary)

The full sequence diagrams are in [sequence-diagrams.md](sequence-diagrams.md).

```mermaid
flowchart LR
    subgraph QP["Query path: read-only, lock-free"]
        q1["HTTP GET /api/search"] --> q2["Security filter"] --> q3["Validate params"] --> q4["Copy snapshot pointer<br/>(mutex held ~ns)"] --> q5["QueryEngine on snapshot"] --> q6["JSON response"]
    end
    subgraph IP["Index path: one at a time, off to the side"]
        i1["POST /api/reindex<br/>or startup"] --> i2["Copy previous snapshot"] --> i3["Apply file changes<br/>to the copy"] --> i4["compact + rebuild symbols"] --> i5["Swap pointer (publish)"] --> i6["Save index.bin<br/>if changed"]
    end
```

## 7. Data design overview

| Data | Where | Lifetime | Format |
|---|---|---|---|
| Trigram → posting list | Memory (`TrigramIndex`) | Per snapshot; copied on re-index | `unordered_map<uint32, PostingList>`; delta + LEB128 bytes |
| Document metadata | Memory (`DocStore`) | Per snapshot | Path, mtime, size, tombstone flag |
| File contents | Memory, `shared_ptr<const string>` | Shared between snapshots while unchanged | Raw bytes |
| Definitions | Memory, `shared_ptr<const vector<Symbol>>` per document, plus a `SymbolTable` | Per snapshot | Name, qualified name, kind, line |
| Persistent index | `index.bin` | Across restarts | Binary v2, little-endian ([LLD §4.3](LLD.md#43-on-disk-index-format-v2)) |
| Binary-file memo | Memory only | Process lifetime | Path → (mtime, size) |

File contents and definitions are **not** persisted. After a load they are re-read, and definitions re-extracted, without re-tokenizing (FR-PER-05).

## 8. Deployment view

```mermaid
flowchart TB
    subgraph A["Option A: developer workstation (default)"]
        A1["codescope serve ~/src/project"] -->|"binds 127.0.0.1:8080"| A2(["Browser on the same machine"])
        A1 --> A3[("~/src/project")]
        A1 --> A4[("./index.bin")]
    end

    subgraph B["Option B: Docker"]
        B1["container: codescope<br/>user codescope (UID 10001)<br/>serve /repo --host 0.0.0.0"]
        B2[("/repo<br/>bind mount :ro")]
        B3[("/data volume<br/>index.bin")]
        B4(["Host port 127.0.0.1:8080"])
        B1 --- B2
        B1 --- B3
        B4 --> B1
    end

    subgraph C["Option C: shared team instance"]
        C1(["Team browsers"]) -->|"HTTPS + SSO"| C2["Reverse proxy<br/>(auth, TLS)"]
        C2 -->|"HTTP, Host: search.team.internal"| C3["codescope serve<br/>--allow-host search.team.internal"]
    end
```

| Concern | Decision |
|---|---|
| Image | Multi-stage [Dockerfile](../../Dockerfile): the build stage uses Ubuntu 24.04 with g++, cmake and ninja; the runtime stage is Ubuntu 24.04 with only the stripped binary and `web/` |
| Privileges | Runs as non-root `codescope` (UID 10001); the repository is mounted read-only |
| State | The `/data` volume holds `index.bin`; the container can be replaced freely |
| Base image updates | Dependabot is limited to Ubuntu LTS tags (PR #6) |
| TLS and authentication | Out of scope for the binary; delegated to a reverse proxy ([ADR-0009](adr/0009-loopback-default-and-host-allow-list.md)) |
| Operating procedures | Install, reverse-proxy configuration and hardening in the [deployment guide](../operations/deployment-guide.md); monitoring and troubleshooting in the [runbook](../operations/runbook.md) |

## 9. Cross-cutting concerns

### 9.1 Performance
- The index narrows a query to candidate files; only candidates are scanned, with Boyer–Moore–Horspool.
- Posting lists are intersected shortest first, streaming from compressed bytes.
- Contents are in memory, so the query path does no disk I/O.
- Directory pruning avoids walking `.git`, `node_modules` and `build`.

### 9.2 Concurrency
- Many concurrent searches run without locks (cpp-httplib thread pool), each on the snapshot it copied.
- One re-index at a time (`reindex_mu_`), in the background for HTTP.
- Old snapshots are freed when their last reader drops them, outside any lock.

### 9.3 Reliability
- Atomic save (temp file + rename); validated load; rebuild on any doubt.
- Per-file read errors are counted, not fatal.
- Invalid UTF-8 is replaced in JSON output.

### 9.4 Security
Defense in depth across the browser, HTTP and filesystem trust boundaries; see the [threat model](threat-model.md).

### 9.5 Observability
- `GET /health` for liveness; `GET /api/stats` for index size, last-run counters, re-index state, snapshot generation and error presence.
- Server log on stderr: startup statistics, errors with details (never sent to clients).

### 9.6 Portability
- C++20 standard library only, apart from two header-only libraries.
- `std::filesystem`; paths are converted with `to_utf8()` so non-ASCII names work on Windows.
- CI covers gcc, clang and MSVC.

## 10. Build, test and delivery pipeline

```mermaid
flowchart LR
    Dev["Feature branch"] --> PR["Pull request"]
    PR --> Changes{"changes job:<br/>code or app<br/>files touched?"}
    Changes -- "src, include, tests,<br/>bench, CMake, workflows" --> Linux["Linux matrix<br/>gcc · clang · gcc-asan-ubsan · clang-asan-ubsan<br/>-Werror, ctest, CLI smoke"]
    Changes -- "same" --> Win["msvc<br/>build + ctest"]
    Changes -- "code, web, Dockerfile" --> Docker["docker<br/>build image, serve repo,<br/>query API, check 403"]
    Changes -- "docs / images only" --> Skip["Build steps skipped,<br/>checks still report success"]
    Linux --> Gate{"All required<br/>checks green?"}
    Win --> Gate
    Docker --> Gate
    Skip --> Gate
    Gate -- "yes" --> Merge["Squash-merge to main"]
    Dependabot["Dependabot<br/>actions + Docker base (LTS only)"] --> PR
```

## 11. Technology stack

| Layer | Technology | Version | License | Why |
|---|---|---|---|---|
| Language | C++20 | gcc 11+, clang 14+, MSVC 2022 | — | Control over memory layout and performance ([ADR-0002](adr/0002-cpp20-single-binary.md)) |
| Build | CMake + FetchContent | ≥ 3.25 | BSD-3 | Cross-platform; pinned, hash-checked dependencies |
| HTTP | cpp-httplib | 0.18.3 | MIT | Header-only, embeddable ([ADR-0007](adr/0007-cpp-httplib-and-nlohmann-json.md)) |
| JSON | nlohmann/json | 3.11.3 | MIT | Header-only, safe UTF-8 handling |
| Tests | GoogleTest / CTest | 1.15.2 | BSD-3 | Industry standard |
| Front end | HTML, CSS, vanilla JS | — | — | No build step; works under a strict CSP ([ADR-0011](adr/0011-framework-free-web-ui.md)) |
| CI | GitHub Actions | — | — | Matrix builds; Dependabot |
| Packaging | Docker | Ubuntu 24.04 LTS base | — | Reproducible deployment |

## 12. Design constraints and known limitations

See [SRS §6](../requirements/SRS.md#6-known-limitations-accepted-for-010). The architecture is meant to allow each limitation to be lifted without redesign:

| Limitation | Extension point |
|---|---|
| Literal search only | `QueryEngine`: extract required literals from a regex (RE2) and reuse `TrigramIndex::candidates` ([ADR-0012](adr/0012-literal-search-only-in-0-1.md)) |
| One repository | `SearchService` per repository behind a router; merge results (see [DESIGN.md: Scaling](../DESIGN.md#scaling-beyond-one-machine)) |
| Contents in RAM | `DocStore::content` is already a `shared_ptr`; it can be swapped for a memory-mapped view |
| Single-threaded ingest | `IngestPipeline::run`: tokenize files in parallel, then merge postings in id order |
