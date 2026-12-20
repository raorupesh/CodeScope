# Business Requirements Document (BRD): CodeScope

| | |
|---|---|
| **Document ID** | CS-BRD-001 |
| **Version** | 1.1 |
| **Status** | Baselined |
| **Product release** | 0.1.0 |
| **Owner** | Rupeshwar Rao (Maintainer / Product Owner) |
| **Last updated** | 2026-12-20 |
| **Related documents** | [SRS](SRS.md) · [Use cases & user stories](use-cases.md) · [Traceability matrix](traceability-matrix.md) · [High-level design](../design/HLD.md) |

### Revision history

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-19 | R. Rao | First baseline: records the business requirements behind release 0.1.0 (PRs #1–#6) and the measured results against each objective |
| 1.1 | 2026-12-20 | R. Rao | Added §1.1 Solution at a glance (business context, architecture and product screenshots) and the use-case overview image; risks now tracked in the [risk register](../planning/risk-register.md). No requirement changed. |

---

## 1. Executive summary

Developers spend a large share of their time reading code rather than writing it, and most of that reading starts with a search: *where is this function defined, who calls it, where does this error message come from?* On a large repository, the usual tools either rescan every file on every query (`grep`) or need a heavyweight, hosted platform.

**CodeScope** is an open-source, self-hosted code search server. It indexes a source tree once with a trigram inverted index, then answers literal substring queries in milliseconds through a web UI, a JSON REST API and a command-line tool. It also provides go to definition for C and C++. It runs as a single native binary, on the developer's own machine or a team server, so source code never leaves infrastructure the user controls.

This document states the business need, the objectives and how they are measured, the scope, and the business requirements that the [Software Requirements Specification](SRS.md) refines into testable functional and non-functional requirements.

### 1.1 Solution at a glance

**Business context.** CodeScope runs entirely on infrastructure the user controls. People reach it from a browser, scripts or a terminal; a team instance sits behind the team's own authenticating proxy; nothing is sent to a third party.

![Business context](../images/business-context.png)

**The product.** Search runs as you type, results are grouped by file, and the definitions panel shows where an identifier is defined. A click opens the file viewer at the matching line. These screens were captured from the 0.1.0 build during the [release test cycle](../testing/test-report-0.1.0.md#33-web-ui-tests).

| Search with the definitions panel | File viewer at the target line |
|---|---|
| ![Search results](../images/ui-search.png) | ![File viewer](../images/ui-file-viewer.png) |

**How it works.** One native process indexes the repository once, then answers every query from an immutable in-memory snapshot; details are in the [HLD](../design/HLD.md).

![Architecture overview](../images/architecture-overview.png)

## 2. Background and problem statement

### 2.1 Current state (as-is)

| Approach | Pain point |
|---|---|
| `grep -r` / `findstr` | Reads every file on every query. On a 14 MB repository this takes about 0.3 s on the reference laptop, and the cost grows linearly with repository size. Output has no grouping or navigation. |
| IDE "find in files" | Tied to one editor and one open project, so it can't be shared with teammates, scripted or used from a browser. |
| Hosted code search platforms | Code has to be uploaded to, or mirrored into, a third-party or separately operated service. That is heavy to run for one person or a small team, and often not allowed for private code. |
| Full code-intelligence servers | Accurate, but they need a working build, compile database and language server per language, so setup cost is high. |

### 2.2 Problem statement

> Individual developers and small teams have **no lightweight, self-hosted way** to search a codebase **instantly**, navigate the results in a browser, and jump to definitions **without uploading code to a third party or operating heavy infrastructure**.

### 2.3 Future state (to-be)

```mermaid
flowchart LR
    subgraph AsIs["As-is: every query rescans the tree"]
        direction TB
        A1["Developer has a question<br/>(where is X defined / used?)"] --> A2["Run grep / IDE search"]
        A2 --> A3["Tool reads every file<br/>O(repository size) per query"]
        A3 --> A4["Scan flat text output by hand"]
        A4 --> A5["Open file in editor,<br/>find the line again"]
    end
    subgraph ToBe["To-be: index once, query in milliseconds"]
        direction TB
        B0["CodeScope indexes the repository<br/>once, then incrementally"] -.-> B2
        B1["Developer has a question"] --> B2["Type in the web UI, CLI or API"]
        B2 --> B3["Trigram index narrows to<br/>candidate files in milliseconds"]
        B3 --> B4["Results grouped by file,<br/>highlighted, with context"]
        B4 --> B5["Click to open at the line,<br/>double-click to go to definition"]
    end
    AsIs ~~~ ToBe
```

## 3. Business objectives and success metrics

Each target is the acceptance threshold for the release. The *measured* column reflects release 0.1.0 benchmarks (see the [README](../../README.md#benchmarks): Intel i5-10210U laptop, 8 GB RAM, hard disk, Windows 11, MSVC 19.44).

| ID | Objective | Metric | Target | Measured at 0.1.0 | Status |
|---|---|---|---|---|---|
| OBJ-1 | Interactive search speed | Query latency p95, ~15 MB repository | ≤ 50 ms | 7.76 ms (nlohmann/json, 14.4 MB) | Met |
| OBJ-2 | Clearly better than the no-index baseline | Median query time vs `grep -rFi` | ≥ 10× faster | 2.41 ms vs 309 ms (~128×) | Met |
| OBJ-3 | Fast first-time setup | Full index build, ~15 MB repository | ≤ 5 s | 1.2–2.2 s | Met |
| OBJ-4 | Small footprint on modest hardware | Index on disk as a share of source size | ≤ 25 % | 17 % (2.46 MB / 14.4 MB) | Met |
| OBJ-5 | Small footprint on modest hardware | Process RSS as a multiple of source size | ≤ 3× | 2.5× (35.5 MB / 14.4 MB) | Met |
| OBJ-6 | Zero-downtime freshness | Searches blocked during re-index | 0 | 0 (snapshot swap; covered by `SearchService.BackgroundReindexWhileSearching`) | Met |
| OBJ-7 | Safe by default | Known exploitable issues in the default configuration | 0 open | 0 open; threat model in [threat-model.md](../design/threat-model.md) | Met |
| OBJ-8 | Sustainable quality | Automated tests passing on every supported toolchain, per change | 100 % on gcc, clang, MSVC, ASan/UBSan | 101/101 tests in CI on all 5 configurations | Met |

## 4. Stakeholders

![Use case overview](../images/use-case-overview.png)

| Stakeholder | Role / interest | Involvement |
|---|---|---|
| **Maintainer** (R. Rao) | Product owner, architect, developer, QA and release manager for this open-source project | Accountable for all requirements, design decisions and releases |
| **Individual developers** (primary users) | Want instant search and navigation over the repositories they work on | Source of the core requirements (BR-01 to BR-06) |
| **Small-team platform owners** | Run one shared instance for a team, in Docker or behind a reverse proxy | Drive the deployment and security requirements (BR-07, BR-08) |
| **Security reviewers** | Need assurance that running the server can't leak source code | Drive BR-07; consumers of the threat model and [SECURITY.md](../../SECURITY.md) |
| **Contributors** | Extend the product (regex search, more languages, multi-repo) | Drive the maintainability requirements (BR-10) and the ADRs |

### 4.1 Personas

| Persona | Goal | Typical use |
|---|---|---|
| **Priya, C++ engineer** on a large library | Find every use of an API and the place it is defined, fast | Web UI with the definitions panel and file viewer; `codescope def` |
| **Marco, tooling engineer** | Script code queries in CI checks and editor integrations | REST API (`/api/search`) and the CLI, where the exit status is 0 or 1 |
| **Dana, team lead** | Give the team one shared, private search page for the monorepo | Docker image with the repository mounted read-only, behind an authenticating proxy |

## 5. Scope

### 5.1 In scope (release 0.1.0)

- Indexing **one** local repository: recursive walk, ignored-directory pruning, size and binary filters
- **Literal** substring search, case-sensitive or not, filtered by extension and path prefix
- Results grouped by file, with highlights and context lines
- **Go to definition for C/C++** (heuristic)
- Incremental re-indexing; a persistent, crash-safe on-disk index
- Three interfaces: **web UI**, **REST API**, **CLI**
- Secure-by-default HTTP server (loopback binding, Host allow-list, security headers)
- Builds on Linux (gcc, clang), Windows (MSVC) and Docker; CI on every change

### 5.2 Out of scope (this release)

| Item | Reason / where it goes |
|---|---|
| Regular-expression search | Roadmap: RE2 with trigram pre-filtering |
| Several repositories per server, a `repo:` filter | Roadmap |
| Parallel indexing | Roadmap; needs a measured speedup first |
| Authentication and authorization | Delegated to a reverse proxy ([ADR-0009](../design/adr/0009-loopback-default-and-host-allow-list.md)) |
| Compiler-accurate cross-references and find-references | Needs per-language build integration; conflicts with BR-08 simplicity |
| Ranking by relevance | Results are ordered by path; ranking is a future improvement |
| Indexing languages other than C/C++ for definitions | Search works for every text file; definitions are C/C++ only |

## 6. Business requirements

Priority uses MoSCoW: **M**ust, **S**hould, **C**ould, **W**on't (this release).

| ID | Requirement | Priority | Rationale | Acceptance criteria (business level) | Refined in SRS |
|---|---|---|---|---|---|
| **BR-01** | Users can find any literal text in a codebase interactively, in well under a second. | M | Core value; the as-is tools scale linearly per query | OBJ-1 and OBJ-2 met on a ~15 MB repository | FR-SRCH-\*, NFR-PERF-01 |
| **BR-02** | Users can move from a search hit to the full source file at that line, with matches highlighted. | M | Removes the "find it again in the editor" step | A click on a result opens the file at that line | FR-FILE-\*, FR-UI-03/04 |
| **BR-03** | Users can find where a C/C++ symbol (type, function, macro, alias) is defined. | S | The most frequent navigation question in C/C++ codebases | Definitions found for classes, structs, enums, namespaces, functions, macros, aliases; declarations and calls are not reported | FR-DEF-\* |
| **BR-04** | Source code never leaves the user's machine or network, and no third-party service is involved. | M | Private code; compliance | Runs as a self-contained binary with no outbound network calls at runtime | C-01, NFR-SEC-01 |
| **BR-05** | The index stays current with code changes without a full rebuild and without interrupting searches. | M | Developers edit continuously; downtime breaks flow | Only changed files are re-tokenized; OBJ-6 met; a restart reuses the saved index | FR-IDX-06, FR-PER-\*, NFR-PERF-04/05 |
| **BR-06** | The same capability is available to people (browser), scripts (HTTP/JSON) and terminals (CLI). | M | Covers the personas Priya, Marco and Dana | Web UI, REST API and CLI all expose search; all three expose definitions | FR-API-\*, FR-CLI-\*, FR-UI-\* |
| **BR-07** | Running the server is safe by default: other websites, other hosts and crafted inputs can't read code outside the repository or attack the user. | M | A code server is a high-value target | Default bind is loopback; DNS rebinding, path traversal, symlink escape and XSS are mitigated and tested | FR-SEC-\*, threat model |
| **BR-08** | It is easy to build and deploy on common platforms. | M | Adoption depends on low setup cost | One CMake command on Linux and Windows; a Docker image that runs as non-root | NFR-PORT-\*, NFR-DEP-\* |
| **BR-09** | It runs efficiently on a developer laptop. | S | Target users don't have dedicated servers | OBJ-3, OBJ-4 and OBJ-5 met | NFR-PERF-02/03, NFR-CAP-01 |
| **BR-10** | The product is maintainable and verifiably correct as it grows. | M | Open source; contributors need confidence to change it | CI builds and tests every change on 5 toolchain configurations, with sanitizers; dependencies pinned | NFR-MAINT-\* |
| BR-11 | Regex search | W | Deferred (roadmap) | n/a | n/a |
| BR-12 | Several repositories per instance | W | Deferred (roadmap) | n/a | n/a |

## 7. Alternatives considered

| Option | Pros | Cons | Decision |
|---|---|---|---|
| Keep using `grep` / ripgrep | Zero setup, regex support | No index, so every query reads the whole tree; no web UI or API; no definitions | Not sufficient for BR-01, BR-02, BR-06 |
| Adopt an existing self-hosted search engine (e.g. OpenGrok, Zoekt) | Mature and feature-rich | Larger runtime footprint and operational setup (JVM or application server, or multi-process indexing pipelines) than a single developer needs | Kept as the reference design; CodeScope applies the same trigram technique at small scale |
| Hosted or SaaS code search | No operations | Code leaves the user's control | Conflicts with BR-04 |
| **Build CodeScope**: a single native binary with an embedded HTTP server | Meets BR-04, BR-08 and BR-09; full control over the security posture | Build and maintenance effort; heuristic definitions only | **Selected** |

## 8. Assumptions, constraints and dependencies

**Assumptions**
- A-01: The repository fits in memory on the host. File contents are kept in RAM for fast verification ([ADR-0005](../design/adr/0005-keep-file-contents-in-memory.md)).
- A-02: Most queries are 3 bytes or longer, so they can use the trigram index.
- A-03: Source files are text, mostly ASCII or UTF-8. Binary files can be detected with a NUL-byte check.
- A-04: For change detection, a file's modification time and size are a reliable signal that it changed.

**Constraints**
- C-01: There must be no runtime dependency on external services (BR-04).
- C-02: The implementation is C++20, builds with CMake ≥ 3.25, and supports gcc 11+, clang 14+ and MSVC 2022.
- C-03: Third-party libraries must be header-only or fetched at build time, pinned and checksum-verified, and under permissive licenses compatible with MIT.
- C-04: The project is developed and maintained by one maintainer, which favors simple designs with few moving parts.

**Dependencies**
- D-01: [cpp-httplib](https://github.com/yhirose/cpp-httplib) 0.18.3 (MIT): HTTP server
- D-02: [nlohmann/json](https://github.com/nlohmann/json) 3.11.3 (MIT): JSON encoding
- D-03: [GoogleTest](https://github.com/google/googletest) 1.15.2 (BSD-3): tests only
- D-04: GitHub Actions and Dependabot: CI and dependency updates

## 9. Business risks

These risks are carried in the project [risk register](../planning/risk-register.md) as RK-01 to RK-05, where they are reviewed each release alongside project and process risks.

| ID | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| R-01 | The server is exposed on a network without authentication and leaks source code | Medium | High | Loopback by default, Host allow-list, a documented deployment guide ([SECURITY.md](../../SECURITY.md)); the Docker example publishes the port on 127.0.0.1 only |
| R-02 | Memory grows beyond the host for very large repositories | Medium | Medium | Documented limitation; a 1 MiB per-file cap; the roadmap item to memory-map or stream contents ([ADR-0005](../design/adr/0005-keep-file-contents-in-memory.md)) |
| R-03 | The heuristic definition finder misses or mislabels unusual C++ | High | Low | Presented as a heuristic in the UI and docs; tests cover the look-alikes it must ignore |
| R-04 | A supply-chain compromise of a dependency | Low | High | SHA-256-pinned downloads, SHA-pinned CI actions, Dependabot, the Docker base image kept on LTS releases |
| R-05 | Single-maintainer bus factor | Medium | Medium | Design docs, ADRs, a high test coverage and CI make the project approachable for contributors |

## 10. Release plan (business view)

```mermaid
timeline
    title CodeScope 0.1.0 delivery
    2026-11-13 : M1 Skeleton (CMake, GoogleTest, CI)
               : M2 Tokenizer + trigram index
               : M3 Query engine + CLI
               : M4 REST API + web UI
               : M5 Incremental ingestion + on-disk index
               : M6 Benchmarks + Docker
               : PR 1 and PR 2 merged
    2026-11-14 : Go to definition (C/C++)
               : Compressed posting lists (−63% on disk)
               : Security hardening
               : PR 3 merged
    2026-11-15 : Dependency policy (Dependabot, LTS base image)
               : PR 5 and PR 6 merged
    Next       : Parallel indexing
               : Regex search (RE2)
               : Several repositories
```

## 11. Approval

| Role | Name | Decision | Date |
|---|---|---|---|
| Product Owner / Maintainer | Rupeshwar Rao | Approved for baseline 1.0 | 2026-12-19 |

## 12. Glossary

| Term | Meaning |
|---|---|
| **Trigram** | Three consecutive bytes of text, used as an index key |
| **Inverted index** | A map from each trigram to the list of documents (posting list) that contain it |
| **Posting list** | A sorted list of document ids for one trigram, stored delta + varint encoded |
| **Candidate** | A document whose posting lists contain all of a query's trigrams. It *may* match, and is then verified. |
| **Snapshot** | An immutable, complete version of the index that searches read from |
| **Re-index** | Bringing the index up to date with the files on disk; only changed files are processed |
| **DNS rebinding** | An attack in which a website's domain is made to resolve to 127.0.0.1, so a browser sends that site's requests to a local server |
| **MoSCoW** | Must / Should / Could / Won't prioritization |
