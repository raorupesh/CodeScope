# Project charter: CodeScope

| | |
|---|---|
| **Document ID** | CS-PC-001 |
| **Version** | 1.0 |
| **Status** | Baselined |
| **Product release** | 0.1.0 |
| **Owner** | Rupeshwar Rao (Maintainer / Project Sponsor) |
| **Last updated** | 2026-12-20 |
| **Related documents** | [Project plan](project-plan.md) · [Risk register](risk-register.md) · [BRD](../requirements/BRD.md) · [SDLC](../process/sdlc.md) |

### Revision history

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | R. Rao | First baseline. Records the charter that release 0.1.0 was delivered against. |

---

## 1. Purpose

This charter authorizes the CodeScope project, states what it must deliver and why, and sets the boundaries that the plan, the requirements and the design work within. It is the Phase 0 entry document of the [software development lifecycle](../process/sdlc.md).

![The CodeScope software development lifecycle](../images/sdlc-lifecycle.png)

## 2. Vision

> Any developer can search their own codebase in milliseconds, from a browser, a script or a terminal, without sending code to anyone or running heavy infrastructure.

## 3. Business case (summary)

Searching code with `grep` reads every file on every query (about 0.3 s on a 14 MB repository, growing linearly), and hosted code search moves private code to a third party. A small, self-hosted trigram index removes both problems. The full case, including the alternatives that were rejected, is in [BRD §2 and §7](../requirements/BRD.md#2-background-and-problem-statement).

![Business context](../images/business-context.png)

## 4. Objectives

The objectives and their acceptance thresholds are owned by the BRD; they are repeated here because the project is judged against them.

| ID | Objective | Target |
|---|---|---|
| OBJ-1 | Interactive search speed | p95 ≤ 50 ms on a ~15 MB repository |
| OBJ-2 | Clearly better than no index | ≥ 10× faster than `grep -rFi` |
| OBJ-3 | Fast first-time setup | Full index build ≤ 5 s on ~15 MB |
| OBJ-4 / 5 | Small footprint | Index ≤ 25 % of source; RSS ≤ 3× source |
| OBJ-6 | Zero-downtime freshness | 0 searches blocked by a re-index |
| OBJ-7 | Safe by default | 0 known exploitable issues in the default configuration |
| OBJ-8 | Sustainable quality | 100 % of tests pass on gcc, clang, MSVC, ASan/UBSan for every change |

Results against each objective are in the [test report](../testing/test-report-0.1.0.md#6-objectives-and-exit-criteria).

## 5. Scope

**In scope for 0.1.0:** one repository per server; literal search with case, extension and path filters; go to definition for C/C++; incremental re-indexing and a crash-safe on-disk index; web UI, REST API and CLI; a secure-by-default HTTP server; builds on Linux, Windows and Docker with CI on every change.

**Out of scope for 0.1.0:** regex search, several repositories, parallel indexing, authentication (delegated to a reverse proxy), compiler-accurate cross-references, relevance ranking. Each is either on the [roadmap](project-plan.md#7-roadmap-after-010) or excluded with a reason in [BRD §5.2](../requirements/BRD.md#52-out-of-scope-this-release).

## 6. Deliverables

| # | Deliverable | Acceptance |
|---|---|---|
| D1 | `codescope` binary: `search`, `def`, `index`, `serve` | Builds with CMake on gcc 11+, clang 14+, MSVC 2022 |
| D2 | Web UI (search page, file viewer) | Test cases TC-UI-01 to 15 pass |
| D3 | REST API (`/api/search`, `/api/definition`, `/api/file`, `/api/stats`, `/api/reindex`, `/health`) | 15 API integration tests pass; contract in [LLD §5](../design/LLD.md#5-rest-api-contract) |
| D4 | Docker image definition | CI `docker` job passes; runs as non-root |
| D5 | Automated test suite and CI pipeline | 101 tests; 5 toolchain configurations + Docker end-to-end |
| D6 | Lifecycle documentation | Every document in the [documentation index](../README.md) baselined |

## 7. Milestones

| Milestone | Content | Delivered |
|---|---|---|
| M1 | Skeleton: CMake, GoogleTest, CI | PR #1, 2026-11-13 |
| M2 | Tokenizer and trigram index | PR #1, 2026-11-13 |
| M3 | Query engine and CLI | PR #1, 2026-11-13 |
| M4 | REST API and web UI | PR #1, 2026-11-13 |
| M5 | Incremental ingestion and on-disk index | PR #1, 2026-11-13 |
| M6 | Benchmarks and Docker | PR #1, 2026-11-13 |
| 0.1.0 features | Go to definition, compressed posting lists, security hardening | PR #3, 2026-11-14 |
| Baseline docs | Requirements, design, planning, test, release and operations documents | PR #8, 2026-12-20, and the following documentation PR |

The detailed schedule and the entry and exit criteria for each milestone are in the [project plan](project-plan.md).

## 8. Constraints and assumptions

- **C-01** No runtime dependency on external services (BR-04).
- **C-02** C++20, CMake ≥ 3.25, gcc 11+, clang 14+, MSVC 2022.
- **C-03** Third-party code must be permissively licensed, pinned, and checksum-verified.
- **C-04** One maintainer does all roles, so the design favors few moving parts and the process relies on automation rather than reviewers.
- **A-01** The indexed repository fits in memory on the host.
- **A-02** Most queries are 3 bytes or longer and can use the index.

## 9. Organization and roles

CodeScope is an open-source project with one maintainer, who holds every role below. The roles are kept separate in the documents so that each decision is recorded under the role that made it, and so contributors can take a role later.

| Role | Responsibility | Held by |
|---|---|---|
| Sponsor / Product owner | Vision, priorities, scope, acceptance of releases | R. Rao |
| Architect | HLD, LLD, ADRs, threat model | R. Rao |
| Developer | Implementation and unit tests | R. Rao, contributors |
| QA | Test plan, test execution, test report | R. Rao, with CI as the independent check |
| Release manager | Versioning, changelog, tags, release notes | R. Rao |
| Operator | Deployment and runbook (for self-hosted instances) | Whoever runs an instance |
| Automation | Build, test, sanitizers, Docker end-to-end, CodeQL, Dependabot | GitHub Actions |

The full RACI matrix is in the [project plan](project-plan.md#5-raci-matrix).

## 10. Top risks

The five open risks with the highest exposure, from the [risk register](risk-register.md):

| ID | Risk | Exposure | Response |
|---|---|---|---|
| RK-01 | Server exposed on a network without authentication leaks source code | High | Loopback default, Host allow-list, deployment guide |
| RK-07 | The web UI has no automated tests in CI, so a UI regression could ship | Medium | 15 scripted UI cases each release; browser tests in CI on the roadmap |
| RK-02 | Memory use outgrows the host on very large repositories | Medium | Documented limit, 1 MiB per-file cap, roadmap item |
| RK-04 | Supply-chain compromise of a dependency | Medium | SHA-256 pins, SHA-pinned actions, Dependabot, CodeQL |
| RK-05 | Single-maintainer bus factor | Medium | Documentation, ADRs, tests and CI make hand-over possible |

## 11. Success criteria

The project succeeds for release 0.1.0 when:

1. OBJ-1 to OBJ-8 are met and the evidence is recorded in the test report.
2. Every Must-priority business requirement traces to code and a passing test or CI job in the [traceability matrix](../requirements/traceability-matrix.md).
3. The release checklist in the [release process](../release/release-process.md#4-release-checklist) is complete.
