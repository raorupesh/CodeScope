# Software development lifecycle: CodeScope

| | |
|---|---|
| **Document ID** | CS-SDLC-001 |
| **Version** | 1.0 |
| **Status** | Baselined |
| **Owner** | Rupeshwar Rao (Maintainer) |
| **Last updated** | 2026-12-20 |
| **Related documents** | [Project plan](../planning/project-plan.md) · [CONTRIBUTING.md](../../CONTRIBUTING.md) · [Test plan](../testing/test-plan.md) · [Release process](../release/release-process.md) · [Maintenance plan](../maintenance/maintenance-plan.md) |

---

## 1. Purpose

This document defines how CodeScope moves from an idea to running code and back: the phases, the gate each phase must pass, the artifacts it leaves in this repository, and the rules that keep code, tests and documents in step. It applies to every release and every pull request.

![The CodeScope software development lifecycle](../images/sdlc-lifecycle.png)

## 2. Lifecycle model

**Iterative and incremental.** Each release passes through all seven phases; within a release, each pull request is a small increment that is designed, built, tested and documented together. The [project plan](../planning/project-plan.md#1-development-approach) explains why this model was chosen over a sequential one.

| Level | Unit | Passes through |
|---|---|---|
| Release | 0.1.0, 0.2.0, … | All seven phases, with a release checklist at the end |
| Increment | One pull request | Requirements check → design check → build → verify → merge |
| Decision | One ADR | Context → options → decision → consequences |

## 3. Phases, gates and artifacts

| # | Phase | Key activities | Artifacts | Quality gate (exit criteria) |
|---|---|---|---|---|
| 0 | **Plan** | Charter, scope, WBS, milestones, risks | [Charter](../planning/project-charter.md), [plan](../planning/project-plan.md), [risk register](../planning/risk-register.md) | Scope, milestones and top risks agreed; roadmap prioritized |
| 1 | **Requirements** | Business objectives, FR/NFR, use cases, acceptance criteria | [BRD](../requirements/BRD.md), [SRS](../requirements/SRS.md), [use cases](../requirements/use-cases.md), [RTM](../requirements/traceability-matrix.md) | Every requirement has an ID, a priority and a verification method |
| 2 | **Design** | Architecture views, component contracts, data and API design, threat modelling | [HLD](../design/HLD.md), [LLD](../design/LLD.md), [ADRs](../design/adr/README.md), [threat model](../design/threat-model.md), [flowcharts](../design/flowcharts.md), [sequences](../design/sequence-diagrams.md) | Every significant decision has an ADR; every new trust boundary is in the threat model |
| 3 | **Build** | Feature branch, code with tests, pull request | `src/`, `include/`, `web/`, `tests/`, [CONTRIBUTING.md](../../CONTRIBUTING.md) | Builds with `-Werror`; [Definition of Done](#5-definition-of-ready-and-definition-of-done) met |
| 4 | **Verify** | Unit, component, API, system and UI tests; sanitizers; static analysis; benchmarks | [Test plan](../testing/test-plan.md), [test cases](../testing/test-cases.md), [test report](../testing/test-report-0.1.0.md), [ci.yml](../../.github/workflows/ci.yml) | All CI checks green; test plan exit criteria met |
| 5 | **Release** | Version, changelog, tag, release notes, deployment | [Release process](../release/release-process.md), [CHANGELOG](../../CHANGELOG.md), [release notes](../release/release-notes-0.1.0.md), [deployment guide](../operations/deployment-guide.md) | Release checklist complete |
| 6 | **Operate and maintain** | Monitoring, incident handling, triage, dependency updates, retrospective | [Runbook](../operations/runbook.md), [maintenance plan](../maintenance/maintenance-plan.md), [SECURITY.md](../../SECURITY.md), [retrospective](../planning/retrospective-0.1.0.md) | Retrospective actions entered in the next release's plan |

Phase 6 feeds Phase 0: issues, Dependabot and CodeQL findings, and retrospective actions become the input to the next iteration's plan.

## 4. Traceability

Every requirement can be followed from the business need to the running product, and every test back to the requirement it verifies. The [traceability matrix](../requirements/traceability-matrix.md) records the full chain; one example:

![Traceability chain example: BR-07 to an operated control](../images/traceability-chain.png)

Rules:

- A behavior change updates the **SRS** and the **RTM** in the same pull request as the code.
- A new or changed test names the requirement it covers in the RTM.
- A significant design change adds an **ADR**; a change to a trust boundary updates the **threat model**.
- If a document disagrees with the code or the tests, the tests win and the document is fixed.

## 5. Definition of Ready and Definition of Done

**Definition of Ready** (before work starts on an item):

- [ ] The problem or need is described in an issue or in the PR description.
- [ ] It is in scope ([BRD §5](../requirements/BRD.md#5-scope)) or the scope change is recorded.
- [ ] Acceptance criteria are written (Given/When/Then for user-visible behavior).
- [ ] Affected requirements are identified, or new ones drafted, in the SRS.
- [ ] Security impact is considered: does it touch a trust boundary in the threat model?

**Definition of Done** (before a pull request merges):

- [ ] Code builds without warnings on gcc and clang (`-Werror`) and MSVC (`/W4`).
- [ ] New behavior has tests; bug fixes have a regression test that failed before the fix.
- [ ] All CI checks are green: gcc, clang, gcc-asan-ubsan, clang-asan-ubsan, msvc, docker, CodeQL.
- [ ] SRS, RTM, README and API docs are updated if behavior or interfaces changed.
- [ ] An ADR is added for a significant decision; the threat model is updated for a trust-boundary change.
- [ ] `CHANGELOG.md` has an entry under `[Unreleased]` for user-visible changes.
- [ ] The PR description states what changed, why, and how it was tested (the [PR template](../../.github/pull_request_template.md) prompts for each).

## 6. Configuration management

| Item | Practice |
|---|---|
| **Repository** | One Git repository holds code, tests, build files, CI, documentation and diagram sources. |
| **Branching** | Trunk-based: `main` is always releasable. Work happens on short-lived branches named for the change (`core-implementation`, `features-and-hardening`, `sdlc-documentation`). |
| **Merging** | Pull requests only, squash-merged so each change is one commit on `main`. Merge commits are disabled in the repository settings; merged branches are deleted automatically. |
| **Versioning** | Semantic versioning. The single source of the version is `project(codescope VERSION x.y.z)` in [CMakeLists.txt](../../CMakeLists.txt), compiled into `codescope --version`. |
| **Baselines** | A release is the tag `vX.Y.Z` on `main`. Documents carry their own version and revision history; a document baseline is the version merged with the release. |
| **Dependencies** | Pinned by version and SHA-256 in CMake; CI actions pinned by commit SHA; Docker base image pinned to an Ubuntu LTS tag. Dependabot proposes updates monthly. |
| **Build reproducibility** | CMake FetchContent with hash checks; CI builds from a clean checkout on every run. |
| **Generated artifacts** | Build output, `index.bin` and secrets are ignored by `.gitignore`. Diagram images in `docs/images/` are generated from `docs/diagrams/` by `tools/render_docs_images.mjs` and committed so they display on GitHub. |

How the history on `main` looks in practice:

![Delivery history on main](../images/git-history.png)

## 7. Change control

| Change type | Required before merge |
|---|---|
| Bug fix, no behavior change to documented requirements | PR with a regression test; CI green |
| New feature or behavior change | Requirement added or updated in the SRS; RTM entry; tests; CI green; CHANGELOG entry |
| Architecture or technology change | ADR (Proposed → Accepted in the same PR); HLD/LLD updated |
| Security-relevant change | Threat model updated; tests for the mitigation; reviewed against [SECURITY.md](../../SECURITY.md) |
| Scope change (in or out) | BRD scope table updated with the reason; roadmap updated |
| Dependency update | Dependabot or manual PR; CI green; policy check (for example LTS-only base images) |
| Documentation only | PR; CI skips the build steps automatically, checks still report success |

## 8. Quality controls in the pipeline

![CI pipeline](../images/ci-pipeline.png)

| Control | Where | Catches |
|---|---|---|
| Compiler warnings as errors | gcc and clang jobs (`-DCODESCOPE_WERROR=ON`) | Suspicious code, shadowing, sign errors |
| Unit, component and API tests | All five toolchain jobs | Functional regressions |
| AddressSanitizer + UndefinedBehaviorSanitizer | `gcc-asan-ubsan`, `clang-asan-ubsan` | Memory errors, leaks, undefined behavior |
| Cross-platform build | `msvc` | Windows-only bugs (for example the non-ASCII file name crash fixed in PR #3) |
| End-to-end container test | `docker` | Packaging, static UI, Host check against a running server |
| Static analysis | CodeQL (on PRs, on `main`, weekly) | Security and correctness patterns |
| Dependency monitoring | Dependabot (monthly) | Outdated or vulnerable actions and base images |

**Enforcement:** branch protection on `main` (since 2026-12-20) requires a pull request and the `changes`, `gcc`, `clang`, `gcc-asan-ubsan`, `clang-asan-ubsan`, `msvc` and `docker` checks to pass before merging. It applies to administrators too, and it blocks force-pushes and branch deletion. Approving reviews are not required while there is one maintainer, because GitHub doesn't let authors approve their own pull requests. CodeQL runs on every pull request but is not a required check.

## 9. Roles in the lifecycle

See the [RACI matrix](../planning/project-plan.md#5-raci-matrix). With one maintainer, independence in verification comes from automation: CI runs the same checks on every change regardless of who wrote it, and reviews are recorded in the pull request.
