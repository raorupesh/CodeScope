# CodeScope project documentation

This folder holds the lifecycle documentation for CodeScope: why it exists, what it must do, how it is built, and how each requirement is verified. Every requirement traces to code, tests and the pull request that delivered it.

## How the documents fit together

```mermaid
flowchart LR
    subgraph REQ["1 · Requirements"]
        BRD["Business Requirements<br/>BRD"] --> SRS["Software Requirements<br/>SRS"]
        SRS --> UC["Use cases &<br/>user stories"]
    end
    subgraph DES["2 · Design"]
        HLD["High-level design<br/>HLD"] --> LLD["Low-level design<br/>LLD"]
        HLD --> ADR["Architecture<br/>decision records"]
        LLD --> FLOW["Flowcharts"]
        LLD --> SEQ["Sequence & state<br/>diagrams"]
        HLD --> TM["Threat model<br/>(STRIDE)"]
    end
    subgraph BUILD["3 · Implementation"]
        CODE["src/ · include/ · web/"]
    end
    subgraph VER["4 · Verification"]
        TESTS["101 GoogleTests<br/>CI matrix · benchmarks"]
    end
    subgraph OPS["5 · Release & operations"]
        REL["Docker image · README<br/>SECURITY.md · Dependabot"]
    end
    SRS --> HLD
    LLD --> CODE
    CODE --> TESTS
    TESTS --> REL
    RTM["Traceability matrix<br/>BR → FR → code → test → PR"]
    SRS -.-> RTM
    CODE -.-> RTM
    TESTS -.-> RTM
```

## Document index

### 1. Requirements

| Document | ID | Purpose |
|---|---|---|
| [Business Requirements Document](requirements/BRD.md) | CS-BRD-001 | Problem, objectives and success metrics, stakeholders, scope, business requirements BR-01 to BR-12, alternatives, risks |
| [Software Requirements Specification](requirements/SRS.md) | CS-SRS-001 | Functional (FR) and non-functional (NFR) requirements, interfaces, constraints, known limitations |
| [Use cases & user stories](requirements/use-cases.md) | CS-UC-001 | UC-01 to UC-09 with main and alternative flows; US-01 to US-15 with Given/When/Then acceptance criteria |
| [Requirements traceability matrix](requirements/traceability-matrix.md) | CS-RTM-001 | BR → FR → implementation → tests → PR; backward trace from tests; coverage gaps |

### 2. Design

| Document | ID | Purpose |
|---|---|---|
| [High-level design](design/HLD.md) | CS-HLD-001 | Architectural drivers, context, container, component and deployment views, cross-cutting concerns, CI pipeline, technology stack |
| [Low-level design](design/LLD.md) | CS-LLD-001 | Class diagram, component specifications, invariants, data model, on-disk format, REST API contract, configuration reference |
| [Flowcharts](design/flowcharts.md) | CS-FLOW-001 | 14 process flowcharts: startup, ingest, query, intersection, HTTP filter, path validation, definitions, persistence, UI, CLI, contribution workflow |
| [Sequence & state diagrams](design/sequence-diagrams.md) | CS-SEQ-001 | 6 sequence diagrams (search, background re-index, startup, go to definition, DNS-rebinding defense, CLI) and 4 state machines |
| [Threat model](design/threat-model.md) | CS-TM-001 | Assets, data-flow diagram with trust boundaries, 22 STRIDE threats with mitigations and tests, residual risks |
| [Architecture decision records](design/adr/README.md) | ADR-0001 to 0012 | Why trigrams, C++20, snapshots, varint lists, in-memory contents, the binary format, the libraries, the heuristic definitions, the security model, the test seam, a plain-JS UI, literal-only search |
| [Design notes](DESIGN.md) | — | An engineering deep-dive with measurements: index internals, concurrency, memory, on-disk format |

### 3–5. Implementation, verification and operations

| Artifact | Where |
|---|---|
| Source code | [include/codescope/](../include/codescope), [src/](../src), [web/](../web) |
| Automated tests (101) | [tests/](../tests); mapped to requirements in the [RTM](requirements/traceability-matrix.md#3-tests--requirements-backward-trace) |
| CI pipeline | [.github/workflows/ci.yml](../.github/workflows/ci.yml): gcc, clang, ASan/UBSan ×2, MSVC, Docker end-to-end |
| Benchmarks | [bench/](../bench), results in the [README](../README.md#benchmarks) |
| Deployment | [Dockerfile](../Dockerfile), [README: Docker](../README.md#docker), [HLD §8](design/HLD.md#8-deployment-view) |
| Security policy | [SECURITY.md](../SECURITY.md) |
| Dependency updates | [.github/dependabot.yml](../.github/dependabot.yml) |

## Delivery history

| Milestone | Scope | Pull request |
|---|---|---|
| M1–M6 | Skeleton and CI, tokenizer and trigram index, query engine and CLI, REST API and web UI, incremental ingestion and on-disk index, benchmarks and Docker | [#1](https://github.com/raorupesh/CodeScope/pull/1) |
| — | Branding; CI skips builds for docs-only changes | [#2](https://github.com/raorupesh/CodeScope/pull/2) |
| 0.1.0 features | Go to definition, directory pruning, compressed posting lists, UI polish, security hardening | [#3](https://github.com/raorupesh/CodeScope/pull/3) |
| Maintenance | CI action updates; Docker base image kept on Ubuntu LTS | [#5](https://github.com/raorupesh/CodeScope/pull/5), [#6](https://github.com/raorupesh/CodeScope/pull/6) |
| Documentation | Requirements and design baseline (this folder) | this PR |

## Conventions

- **Identifiers:** `BR-nn` business requirement · `FR-<area>-nn` functional · `NFR-<area>-nn` non-functional · `UC-nn` use case · `US-nn` user story · `T-nn` threat · `ADR-nnnn` decision.
- **Versioning:** each document has a document-control table. A behavior change updates the SRS and the RTM in the same pull request as the code, and a significant design change adds an ADR.
- **Diagrams** are [Mermaid](https://mermaid.js.org/) in Markdown, so GitHub renders them and they can be reviewed as text in pull requests.
- **Source of truth:** if a document disagrees with the code or the tests, the tests win, and the document is fixed.
