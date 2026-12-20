# Project plan: CodeScope

| | |
|---|---|
| **Document ID** | CS-PP-001 |
| **Version** | 1.0 |
| **Status** | Baselined |
| **Product release** | 0.1.0 (delivered), 0.2.0 (planned) |
| **Owner** | Rupeshwar Rao (Maintainer) |
| **Last updated** | 2026-12-20 |
| **Related documents** | [Charter](project-charter.md) · [Risk register](risk-register.md) · [SDLC](../process/sdlc.md) · [Release process](../release/release-process.md) |

---

## 1. Development approach

CodeScope uses an **iterative, incremental lifecycle** with short-lived feature branches and pull requests into `main`.

- A **release** (0.1.0, 0.2.0, …) is one iteration through all seven phases in the [SDLC](../process/sdlc.md): plan, requirements, design, build, verify, release, operate.
- A **pull request** is one increment. It carries its code, its tests and its document changes together, and CI verifies it on five toolchain configurations plus a Docker end-to-end run before it merges.
- **Milestones** group increments into demonstrable capability (M1 to M6 for the core, then the 0.1.0 features).

Why iterative rather than waterfall: the main performance risks (index size, query latency, memory) could only be retired by measuring real repositories, so the plan front-loads a working vertical slice (M1 to M6) and then improves it with measurements (for example, the compressed posting lists in PR #3 cut the index on disk by 63%).

## 2. Work breakdown structure

![Work breakdown structure](../images/wbs.png)

| WBS | Work package | Outputs | Status at 0.1.0 |
|---|---|---|---|
| 1 | Project management | Charter, plan, [risk register](risk-register.md), [retrospective](retrospective-0.1.0.md) | Done |
| 2 | Requirements | [BRD](../requirements/BRD.md), [SRS](../requirements/SRS.md), [use cases](../requirements/use-cases.md), [RTM](../requirements/traceability-matrix.md) | Done |
| 3 | Design | [HLD](../design/HLD.md), [LLD](../design/LLD.md), [12 ADRs](../design/adr/README.md), [threat model](../design/threat-model.md), [flowcharts](../design/flowcharts.md), [sequence diagrams](../design/sequence-diagrams.md) | Done |
| 4.1 | Tokenizer and trigram index | `tokenizer.cpp`, `trigram_index.cpp` | Done (M2) |
| 4.2 | Query engine and CLI | `query_engine.cpp`, `main.cpp` | Done (M3) |
| 4.3 | REST API and web UI | `http_server.cpp`, `web/` | Done (M4) |
| 4.4 | Ingestion and persistence | `ingest_pipeline.cpp`, `serializer.cpp`, `search_service.cpp` | Done (M5) |
| 4.5 | Go to definition | `symbols.cpp`, `/api/definition`, `codescope def` | Done (PR #3) |
| 4.6 | Security hardening | Host and Origin checks, headers, containment | Done (PR #3) |
| 5 | Verification | 101 tests, CI matrix, Docker end-to-end, benchmarks, [test plan](../testing/test-plan.md), [test report](../testing/test-report-0.1.0.md) | Done |
| 6 | Release and deployment | [CHANGELOG](../../CHANGELOG.md), [release process](../release/release-process.md), [release notes](../release/release-notes-0.1.0.md), [deployment guide](../operations/deployment-guide.md), Dockerfile | Done; `v0.1.0` tagged and released 2026-12-20 |
| 7 | Operations and maintenance | [Runbook](../operations/runbook.md), [maintenance plan](../maintenance/maintenance-plan.md), [SECURITY.md](../../SECURITY.md), Dependabot, CodeQL | Done |

## 3. Schedule

The schedule below shows **actual** dates, taken from the merge dates of the pull requests. All six core milestones were delivered in one pull request (PR #1), so they share a date.

![Project timeline](../images/project-timeline.png)

![Delivery history on main](../images/git-history.png)

| Date | Event | Evidence |
|---|---|---|
| 2026-11-13 | Repository created; M1 to M6 merged | PR #1 (CI runs 43495464842 failed, 43497165134 passed after the fix) |
| 2026-11-13 | Branding; CI skips builds for docs-only changes | PR #2 |
| 2026-11-14 | Go to definition, compressed index, UI polish, security hardening | PR #3 |
| 2026-11-14 to 15 | Dependabot proposes Ubuntu 25.10 and 26.04; both closed; LTS-only policy added | PR #4 and #7 closed, PR #6 merged |
| 2026-11-15 | `actions/checkout` 4.4.0 → 7.0.1 | PR #5 |
| 2026-12-07, 2026-12-14 | Scheduled CodeQL scans, both successful | GitHub Actions |
| 2026-12-20 | Requirements and design baseline | PR #8 |
| 2026-12-20 | Planning, test, release and operations documents; rendered diagrams | Documentation PR following #8 |

## 4. Milestone entry and exit criteria

| Milestone | Entry criteria | Exit criteria |
|---|---|---|
| M1 Skeleton | Charter agreed; toolchain chosen ([ADR-0002](../design/adr/0002-cpp20-single-binary.md)) | CMake builds an empty target and a smoke test on gcc, clang and MSVC in CI |
| M2 Tokenizer + index | M1 done | Tokenizer and trigram index unit tests pass; intersection returns a superset of true matches |
| M3 Query engine + CLI | M2 done | `codescope search` prints grep-like output; query engine tests cover case, filters, limit, context |
| M4 REST API + web UI | M3 done | API integration tests pass; UI searches as you type and opens files |
| M5 Ingestion + on-disk index | M3 done | Only changed files re-tokenized; saved index survives restart; corrupt files trigger a rebuild |
| M6 Benchmarks + Docker | M4, M5 done | Benchmarks recorded in the README; Docker CI job serves and queries the repository |
| 0.1.0 features | M1 to M6 done | Definitions, compression and hardening merged with tests; threat model mitigations tested |
| 0.1.0 release | All of the above | [Release checklist](../release/release-process.md#4-release-checklist) complete; [test report](../testing/test-report-0.1.0.md) exit criteria met |

## 5. RACI matrix

R = Responsible, A = Accountable, C = Consulted, I = Informed. "Maintainer" is one person today (see [charter §9](project-charter.md#9-organization-and-roles)); contributors take the Developer role on their own pull requests.

| Activity | Maintainer (PO / architect / release) | Contributor | CI (GitHub Actions) | Users / operators |
|---|---|---|---|---|
| Set scope and priorities | A, R | C | — | C (issues) |
| Write and baseline requirements | A, R | C | — | I |
| Architecture decisions (ADRs) | A, R | C | — | I |
| Implement a change | A | R | — | — |
| Unit and component tests | A | R | R (runs them) | — |
| Code review | A, R | C | C (checks) | — |
| Security review and threat model | A, R | C | R (CodeQL) | I |
| Release (version, tag, notes) | A, R | — | R (verifies) | I |
| Deploy and operate an instance | C (docs) | — | — | A, R |
| Dependency updates | A | — | R (Dependabot PRs) | — |
| Vulnerability handling | A, R | — | — | C (reporter) |

## 6. Communication plan

| What | Channel | When | Audience |
|---|---|---|---|
| Changes and their reasons | Pull request description and review | Every change | Contributors, maintainer |
| Build and test status | CI checks on the PR; badge in the README | Every push | Everyone |
| Bugs and feature requests | GitHub issues (templates in `.github/ISSUE_TEMPLATE/`) | As they arise; triaged within 7 days | Users, maintainer |
| Vulnerabilities | Private GitHub security advisory ([SECURITY.md](../../SECURITY.md)) | As they arise; acknowledged within 7 days | Reporter, maintainer |
| Release content | [CHANGELOG](../../CHANGELOG.md), release notes, GitHub Release | Each release | Users, operators |
| Design decisions | ADRs in `docs/design/adr/` | When a significant decision is made | Contributors |

## 7. Roadmap after 0.1.0

Candidate scope for the next iterations. Items are ordered by priority but **not dated**: dates are set when an iteration is planned, not before.

| Priority | Item | Source | Target |
|---|---|---|---|
| 1 | Enable branch protection on `main` requiring the CI checks | [RK-06](risk-register.md) | **Done 2026-12-20** |
| 2 | Tag `v0.1.0` and publish the GitHub Release | [Release process](../release/release-process.md) | **Done 2026-12-20** |
| 3 | Browser test suite for the web UI (automating TC-UI-01 to 15) | [RTM gaps](../requirements/traceability-matrix.md#4-coverage-summary) | 0.2.0 |
| 4 | CLI test that asserts exit codes 0, 1 and 2 | RTM gaps | 0.2.0 |
| 5 | Parallel indexing with a measured speedup | README roadmap | 0.2.0 |
| 6 | Linux benchmark numbers with GNU grep; a large repository (llvm-project) | README "Still to measure" | 0.2.0 |
| 7 | Regex search with RE2 and trigram pre-filtering ([ADR-0012](../design/adr/0012-literal-search-only-in-0-1.md)) | BR-11 | 0.3.0 |
| 8 | Several repositories with a `repo:` filter | BR-12 | 0.3.0 |
| 9 | Memory-mapped file contents to lift the RAM limit ([ADR-0005](../design/adr/0005-keep-file-contents-in-memory.md)) | RK-02 | Later |

## 8. Estimation and tracking

The project is tracked by outcome, not by effort: each milestone is done when its exit criteria pass in CI. Effort was not recorded for 0.1.0 and is not estimated here. Progress is visible in three places:

- **Scope:** the WBS table above and the roadmap.
- **Quality:** CI status on pull requests and `main` (16 of the 17 CI runs on record succeeded; the one failure is analysed in the [test report](../testing/test-report-0.1.0.md#5-defects)).
- **Requirements coverage:** the [traceability matrix](../requirements/traceability-matrix.md) (96 requirements; 59 covered by automated tests, 13 by CI or benchmarks, 24 by inspection or manual test).
