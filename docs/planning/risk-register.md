# Risk register: CodeScope

| | |
|---|---|
| **Document ID** | CS-RR-001 |
| **Version** | 1.0 |
| **Status** | Baselined, reviewed each release |
| **Product release** | 0.1.0 |
| **Owner** | Rupeshwar Rao (Maintainer) |
| **Last reviewed** | 2026-12-20 |
| **Related documents** | [BRD §9 business risks](../requirements/BRD.md#9-business-risks) · [Threat model](../design/threat-model.md) · [Project plan](project-plan.md) |

---

## 1. How risks are managed

1. **Identify:** at the start of each release, from the BRD, the threat model, CI history, Dependabot and CodeQL alerts, issues and the previous retrospective.
2. **Assess:** likelihood (L) and impact (I) on a 1 to 3 scale; exposure = L × I (1 to 9). 6 to 9 is High, 3 to 4 Medium, 1 to 2 Low.
3. **Respond:** avoid, mitigate, transfer or accept, with a named owner and a trigger that says when to act again.
4. **Monitor:** reviewed at every release and whenever a trigger fires. Closed risks stay in the register with their outcome.

Security threats to the running product are analysed in detail in the [threat model](../design/threat-model.md) (22 STRIDE threats); this register tracks them only as one project-level risk (RK-01) and records project, technical and process risks.

## 2. Heat map (open risks)

| Impact ↓ / Likelihood → | 1 Low | 2 Medium | 3 High |
|---|---|---|---|
| **3 High** | RK-04 | RK-01 | |
| **2 Medium** | RK-09 | RK-02, RK-05, RK-07, RK-10 | |
| **1 Low** | RK-11 | RK-08 | RK-03 |

## 3. Register

| ID | Category | Risk (cause → event → effect) | L | I | Exposure | Response | Actions and evidence | Trigger to revisit | Owner | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| RK-01 | Security | Server bound to a network interface without authentication → anyone on the network reads all indexed code | 2 | 3 | **6 High** | Mitigate | Loopback default; Host allow-list blocks DNS rebinding; Docker example publishes on 127.0.0.1; [deployment guide](../operations/deployment-guide.md) puts authentication in a reverse proxy; tests `HttpApiTest.ForeignHostHeaderIsRejected`, Docker CI 403 check | A report of an exposed instance; any change to defaults | Maintainer | Open, mitigated |
| RK-02 | Technical | File contents are kept in RAM ([ADR-0005](../design/adr/0005-keep-file-contents-in-memory.md)) → very large repositories exhaust host memory | 2 | 2 | **4 Medium** | Mitigate, accept for 0.1.0 | 1 MiB per-file cap; ignored directories pruned; RSS measured at 2.5× source size; memory-mapped contents on the roadmap | An issue reporting memory exhaustion; a repository over ~1 GB | Maintainer | Open |
| RK-03 | Technical | The definition finder is a heuristic ([ADR-0008](../design/adr/0008-heuristic-cpp-definition-extractor.md)) → unusual C++ is missed or mislabelled | 3 | 1 | **3 Medium** | Accept | Presented as a heuristic in the UI and docs; tests cover look-alikes it must ignore | Repeated reports on the same construct | Maintainer | Open, accepted |
| RK-04 | Supply chain | A dependency or CI action is compromised → malicious code in builds | 1 | 3 | **3 Medium** | Mitigate | SHA-256-pinned downloads in CMake; actions pinned to commit SHAs; Dependabot monthly; CodeQL on PRs and weekly | Dependabot or GitHub advisory on a dependency | Maintainer | Open, mitigated |
| RK-05 | Organizational | Single maintainer → work stops if they are unavailable | 2 | 2 | **4 Medium** | Mitigate | Full lifecycle documentation, ADRs, 101 tests, CI, [CONTRIBUTING.md](../../CONTRIBUTING.md) | Maintainer unavailable for over 30 days | Maintainer | Open |
| RK-07 | Quality | The web UI has no automated tests → a UI regression ships unnoticed | 2 | 2 | **4 Medium** | Mitigate | 15 scripted UI cases executed for 0.1.0 ([test report §3.3](../testing/test-report-0.1.0.md#33-web-ui-tests)); a browser test suite in CI is a 0.2.0 roadmap item | A UI bug found after release | Maintainer | Open |
| RK-08 | Quality | Performance figures come from one Windows laptop with a hard disk → results do not hold on other machines | 2 | 1 | **2 Low** | Mitigate | Benchmark harness and query set committed so anyone can reproduce; Linux and large-repository runs on the roadmap | Users report latency above OBJ-1 | Maintainer | Open |
| RK-09 | Platform | The Docker base image reaches end of support → unpatched OS packages in the image | 1 | 2 | **2 Low** | Mitigate | Ubuntu 24.04 LTS; Dependabot restricted to LTS releases (PR #6); move to 26.04 deliberately (PR #7 deferred) | Ubuntu 24.04 standard support nearing its end | Maintainer | Open |
| RK-10 | Quality | Behavior changes outpace the documents → docs mislead users | 2 | 2 | **4 Medium** | Mitigate | Rule: a behavior change updates the SRS and RTM in the same PR; PR template checklist; "tests win" rule in the [docs index](../README.md#conventions) | A doc found to disagree with the code | Maintainer | Open |
| RK-11 | Legal | A dependency's license is incompatible with MIT | 1 | 1 | **1 Low** | Avoid | Constraint C-03; all dependencies MIT or BSD-3 | A new dependency is proposed | Maintainer | Open |

## 4. Closed and realized risks

| ID | Risk | What happened | Outcome |
|---|---|---|---|
| RK-C1 | Interim Ubuntu releases enter the Docker image through automated updates | Dependabot opened PR #4 (Ubuntu 25.10, nine months of support) | Realized, contained: PR #4 closed; PR #6 added an LTS-only rule. Closed 2026-11-15. |
| RK-C2 | Platform-specific bugs escape single-platform testing | Non-ASCII file names crashed the indexer on Windows | Realized, contained before release: found and fixed in PR #3; covered by `FilesystemSource.HandlesNonAsciiFileNames` and the MSVC CI job. Closed 2026-11-14. |
| RK-C3 | Full CI runs on documentation-only changes waste time and block docs work | Every PR ran six build jobs | Closed by PR #2: a `changes` job skips the build steps while checks still report success. |
| RK-06 | `main` had no branch protection, so a change could be merged or pushed without green CI (exposure 6, High) | Not realized: all six merged PRs went through green CI by convention | Closed 2026-12-20: branch protection enabled on `main`. It requires a pull request and the `changes`, `gcc`, `clang`, `gcc-asan-ubsan`, `clang-asan-ubsan`, `msvc` and `docker` checks, applies to administrators, and blocks force-pushes and deletion. |

## 5. Review log

| Date | Reviewer | Changes |
|---|---|---|
| 2026-12-20 | R. Rao | First baseline: BRD risks R-01 to R-05 carried over as RK-01 to RK-05; RK-06 to RK-11 added; three closed risks recorded. |
| 2026-12-20 | R. Rao | RK-06 closed: branch protection enabled on `main`. |
