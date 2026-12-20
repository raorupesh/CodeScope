# CodeScope project documentation

This folder holds the full lifecycle record for CodeScope: why it exists, how the work was planned, what it must do, how it is built, how it was verified, how it is released and run, and what was learned. Every requirement traces to code, tests and the pull request that delivered it.

![The CodeScope software development lifecycle](images/sdlc-lifecycle.png)

## Start here

| If you want to… | Read |
|---|---|
| Understand what CodeScope is for and who it serves | [Business Requirements Document](requirements/BRD.md) |
| See the architecture on one page | [Architecture overview](images/architecture-overview.png), then the [HLD](design/HLD.md) |
| Run it for yourself or your team | [Deployment guide](operations/deployment-guide.md) |
| Contribute a change | [CONTRIBUTING.md](../CONTRIBUTING.md) and the [SDLC](process/sdlc.md) |
| Check how well it was tested | [Test report 0.1.0](testing/test-report-0.1.0.md) |
| Operate an instance | [Runbook](operations/runbook.md) |

## How the documents fit together

```mermaid
flowchart LR
    subgraph P0["0 · Plan"]
        PC["Charter"] --> PP["Project plan"]
        PP --> RR["Risk register"]
    end
    subgraph REQ["1 · Requirements"]
        BRD["BRD"] --> SRS["SRS"]
        SRS --> UC["Use cases &<br/>user stories"]
    end
    subgraph DES["2 · Design"]
        HLD["HLD"] --> LLD["LLD"]
        HLD --> ADR["ADRs"]
        HLD --> TM["Threat model"]
        LLD --> FLOW["Flowcharts &<br/>sequences"]
    end
    subgraph BUILD["3 · Build"]
        CODE["src/ · include/ · web/<br/>CONTRIBUTING"]
    end
    subgraph VER["4 · Verify"]
        TP["Test plan"] --> TC["Test cases"]
        TC --> TR["Test report"]
    end
    subgraph REL["5 · Release"]
        RP["Release process"] --> RN["Release notes<br/>CHANGELOG"]
        RN --> DG["Deployment guide"]
    end
    subgraph OPS["6 · Operate & maintain"]
        RB["Runbook"] --> MP["Maintenance plan"]
        MP --> RETRO["Retrospective"]
    end
    PP --> BRD
    SRS --> HLD
    LLD --> CODE
    CODE --> TP
    TR --> RP
    DG --> RB
    RETRO -. "next iteration" .-> PC
    RTM["Traceability matrix<br/>BR → FR → code → test → PR"]
    SRS -.-> RTM
    CODE -.-> RTM
    TR -.-> RTM
```

## Document index

### 0. Planning

| Document | ID | Purpose |
|---|---|---|
| [Project charter](planning/project-charter.md) | CS-PC-001 | Vision, objectives, scope, deliverables, milestones, roles, top risks, success criteria |
| [Project plan](planning/project-plan.md) | CS-PP-001 | Lifecycle model, WBS, actual schedule, milestone entry/exit criteria, RACI, communication plan, roadmap |
| [Risk register](planning/risk-register.md) | CS-RR-001 | 10 open risks with heat map, responses and triggers; closed and realized risks |
| [Retrospective 0.1.0](planning/retrospective-0.1.0.md) | CS-RETRO-010 | What went well, what didn't, lessons, actions for 0.2.0 |

### 1. Requirements

| Document | ID | Purpose |
|---|---|---|
| [Business Requirements Document](requirements/BRD.md) | CS-BRD-001 | Problem, objectives and success metrics, stakeholders, scope, business requirements BR-01 to BR-12, alternatives, risks; solution overview with screenshots |
| [Software Requirements Specification](requirements/SRS.md) | CS-SRS-001 | Functional (FR) and non-functional (NFR) requirements, interfaces, constraints, known limitations |
| [Use cases & user stories](requirements/use-cases.md) | CS-UC-001 | UC-01 to UC-09 with main and alternative flows; US-01 to US-15 with Given/When/Then acceptance criteria |
| [Requirements traceability matrix](requirements/traceability-matrix.md) | CS-RTM-001 | BR → FR → implementation → tests → PR; backward trace from tests; coverage gaps |

### 2. Design

| Document | ID | Purpose |
|---|---|---|
| [High-level design](design/HLD.md) | CS-HLD-001 | Architecture overview, drivers, context, container, component and deployment views, cross-cutting concerns, CI pipeline, technology stack |
| [Low-level design](design/LLD.md) | CS-LLD-001 | Class diagram, component specifications, invariants, data model, on-disk format, REST API contract, configuration reference |
| [Flowcharts](design/flowcharts.md) | CS-FLOW-001 | 14 process flowcharts: startup, ingest, query, intersection, HTTP filter, path validation, definitions, persistence, UI, CLI, contribution workflow |
| [Sequence & state diagrams](design/sequence-diagrams.md) | CS-SEQ-001 | 6 sequence diagrams and 4 state machines |
| [Threat model](design/threat-model.md) | CS-TM-001 | Assets, data-flow diagram with trust boundaries, 22 STRIDE threats with mitigations and tests, residual risks |
| [Architecture decision records](design/adr/README.md) | ADR-0001 to 0012 | Why trigrams, C++20, snapshots, varint lists, in-memory contents, the binary format, the libraries, the heuristic definitions, the security model, the test seam, a plain-JS UI, literal-only search |
| [Design notes](DESIGN.md) | — | An engineering deep-dive with measurements: index internals, concurrency, memory, on-disk format |

### 3. Build

| Document | ID | Purpose |
|---|---|---|
| [Software development lifecycle](process/sdlc.md) | CS-SDLC-001 | Phases and quality gates, traceability rules, Definition of Ready and Done, configuration management, change control, pipeline controls |
| [CONTRIBUTING.md](../CONTRIBUTING.md) | — | Development setup, workflow, coding guidelines, tests, documentation checklist |
| [Pull request template](../.github/pull_request_template.md), [issue forms](../.github/ISSUE_TEMPLATE) | — | Definition of Done checklist on every PR; structured bug and feature intake |

### 4. Verification

| Document | ID | Purpose |
|---|---|---|
| [Test strategy and plan](testing/test-plan.md) | CS-TP-001 | Test pyramid, levels and types, environments, entry/exit/suspension criteria, defect management |
| [Test cases](testing/test-cases.md) | CS-TC-001 | 17 system cases (TC-SYS) and 15 web UI cases (TC-UI), traced to requirements |
| [Test report 0.1.0](testing/test-report-0.1.0.md) | CS-TR-010 | Results of the release cycle: 101 automated tests, CI matrix, system and UI cases, performance, defects, exit criteria, sign-off |

### 5. Release and deployment

| Document | ID | Purpose |
|---|---|---|
| [Release process](release/release-process.md) | CS-REL-001 | Semantic versioning, artifacts, workflow, checklist, hotfixes, rollback, release history |
| [Release notes 0.1.0](release/release-notes-0.1.0.md) | — | Highlights, install, upgrade notes, known issues |
| [CHANGELOG.md](../CHANGELOG.md) | — | Every notable change by version |
| [Deployment guide](operations/deployment-guide.md) | CS-DEP-001 | Workstation, Docker and team (reverse proxy) deployments; hardening checklist; upgrade and rollback |

### 6. Operations and maintenance

| Document | ID | Purpose |
|---|---|---|
| [Runbook](operations/runbook.md) | CS-RUN-001 | Start/stop, monitoring with `/health` and `/api/stats`, routine tasks, troubleshooting, incident response, capacity |
| [Maintenance and support plan](maintenance/maintenance-plan.md) | CS-MNT-001 | Support policy, issue triage, vulnerability handling, dependency policy, technical debt |
| [SECURITY.md](../SECURITY.md) | — | How to report a vulnerability; deployment notes |

### Supporting material

| Artifact | Where |
|---|---|
| Source code | [include/codescope/](../include/codescope), [src/](../src), [web/](../web) |
| Automated tests (101) | [tests/](../tests); mapped to requirements in the [RTM](requirements/traceability-matrix.md#3-tests--requirements-backward-trace) |
| CI pipeline | [.github/workflows/ci.yml](../.github/workflows/ci.yml): gcc, clang, ASan/UBSan ×2, MSVC, Docker end-to-end; CodeQL |
| Benchmarks | [bench/](../bench), results in the [README](../README.md#benchmarks) |
| Diagram sources and images | [diagrams/](diagrams/README.md) → [images/](images) |

## Delivery history

![Delivery history on main](images/git-history.png)

| Milestone | Scope | Pull request |
|---|---|---|
| M1–M6 | Skeleton and CI, tokenizer and trigram index, query engine and CLI, REST API and web UI, incremental ingestion and on-disk index, benchmarks and Docker | [#1](https://github.com/raorupesh/CodeScope/pull/1) |
| — | Branding; CI skips builds for docs-only changes | [#2](https://github.com/raorupesh/CodeScope/pull/2) |
| 0.1.0 features | Go to definition, directory pruning, compressed posting lists, UI polish, security hardening | [#3](https://github.com/raorupesh/CodeScope/pull/3) |
| Maintenance | CI action updates; Docker base image kept on Ubuntu LTS | [#5](https://github.com/raorupesh/CodeScope/pull/5), [#6](https://github.com/raorupesh/CodeScope/pull/6) |
| Documentation | Requirements and design baseline | [#8](https://github.com/raorupesh/CodeScope/pull/8) |
| Documentation | Planning, process, test, release, operations and maintenance documents; rendered diagrams and screenshots | The pull request after #8 |

## Conventions

- **Identifiers:** `BR-nn` business requirement · `FR-<area>-nn` functional · `NFR-<area>-nn` non-functional · `UC-nn` use case · `US-nn` user story · `T-nn` threat · `ADR-nnnn` decision · `RK-nn` project risk · `TC-SYS-nn` / `TC-UI-nn` test case · `DEF-nnn` defect.
- **Versioning:** each document has a document-control table. A behavior change updates the SRS and the RTM in the same pull request as the code, and a significant design change adds an ADR.
- **Diagrams:** design-level diagrams are [Mermaid](https://mermaid.js.org/) in the Markdown, so GitHub renders them and they can be reviewed as text. Overview diagrams, process flows and UI screenshots are PNG images in [images/](images), generated from text sources in [diagrams/](diagrams/README.md) by `tools/render_docs_images.mjs`.
- **Source of truth:** if a document disagrees with the code or the tests, the tests win, and the document is fixed.
