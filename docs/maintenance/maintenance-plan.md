# Maintenance and support plan: CodeScope

| | |
|---|---|
| **Document ID** | CS-MNT-001 |
| **Version** | 1.0 |
| **Status** | Baselined |
| **Owner** | Rupeshwar Rao (Maintainer) |
| **Last updated** | 2026-12-20 |
| **Related documents** | [SECURITY.md](../../SECURITY.md) · [CONTRIBUTING.md](../../CONTRIBUTING.md) · [Release process](../release/release-process.md) · [Risk register](../planning/risk-register.md) · [Dependabot config](../../.github/dependabot.yml) |

---

## 1. Scope

This plan covers CodeScope after release: which versions are supported, how issues and vulnerabilities are handled, how dependencies are kept current, and how the documentation is kept true. It is Phase 6 of the [SDLC](../process/sdlc.md), and its outputs (accepted issues, alerts, retrospective actions) are the inputs to the next iteration's plan.

## 2. Support policy

| Item | Policy |
|---|---|
| Supported versions | The latest release and `main`. Fixes are not backported to older releases while the project is in 0.x. |
| Security fixes | On `main` and in a PATCH release of the latest version ([SECURITY.md](../../SECURITY.md)) |
| Platforms | Linux with gcc 11+ or clang 14+; Windows with MSVC 2022; Docker on Ubuntu LTS. Others are best-effort. |
| Response targets | Vulnerability reports acknowledged within 7 days; new issues triaged within 7 days. These are targets for a volunteer-maintained project, not contractual service levels. |
| Channels | GitHub issues (bug report and feature request forms); private security advisories for vulnerabilities |

## 3. Issue triage

![Issue and alert triage](../images/issue-triage.png)

Every incoming item is triaged within 7 days and leaves triage with a type, a priority and a decision.

| Priority | Criteria | Target |
|---|---|---|
| **P1** | Security vulnerability, crash, data exposure, or a broken default configuration | Fix now; PATCH release ([hotfix process](../release/release-process.md#6-hotfix-releases)) |
| **P2** | Wrong results or a broken feature, no workaround | Next release |
| **P3** | Minor bug with a workaround, polish, or a feature request | Backlog; scheduled through the [roadmap](../planning/project-plan.md#7-roadmap-after-010) |

**Labels:** `bug`, `enhancement`, `security`, `documentation`, `dependencies`, `needs-info`, `duplicate`, `out-of-scope`, plus `P1` / `P2` / `P3`.

**Closing rules:**
- `needs-info` with no reply for 30 days is closed with a note; it can be reopened.
- `out-of-scope` cites the reason in [BRD §5.2](../requirements/BRD.md#52-out-of-scope-this-release). A request that changes scope is a product decision and updates the BRD if accepted.
- A bug is closed by the pull request that fixes it, which includes a regression test.

## 4. Vulnerability handling

1. **Report:** privately through the repository's **Security → Report a vulnerability** form, never a public issue.
2. **Acknowledge** within 7 days.
3. **Assess** against the [threat model](../design/threat-model.md): which threat, which assets, whether the default configuration is affected.
4. **Fix** in a private advisory fork with a regression test; update the threat model.
5. **Release** a PATCH version and publish the advisory with credit to the reporter (if they want it).
6. **Review:** add the threat or a new test category to the threat model's review triggers if it revealed a gap.

**CodeQL alerts** (static analysis on every PR, on `main` and weekly) follow the same path: an exploitable alert is P1; a false positive is dismissed with a recorded reason. Open alerts at the 0.1.0 baseline: 0.

## 5. Dependency management

| Dependency | Pinning | Update mechanism | Policy |
|---|---|---|---|
| cpp-httplib 0.18.3, nlohmann/json 3.11.3, GoogleTest 1.15.2 | Version + SHA-256 in `CMakeLists.txt` | Manual PR, reviewed against the upstream changelog | Update for security fixes promptly; otherwise with a release. A new dependency must be permissively licensed (constraint C-03) and recorded in the BRD dependency list. |
| GitHub Actions (`actions/checkout`) | Commit SHA with a version comment | Dependabot, monthly | Merge when CI is green (for example PR #5) |
| Docker base image (`ubuntu:24.04`) | LTS tag | Dependabot, monthly; interim releases ignored | **LTS only** (PR #6). Interim releases (PR #4) are closed. Moving to a new LTS (PR #7, 26.04) is a deliberate decision, scheduled with a release and tested; it was deferred on 2026-11-15. |

## 6. Keeping documentation current

| Trigger | Update |
|---|---|
| Behavior or interface change | SRS, RTM, README, LLD API contract, CHANGELOG, in the same PR |
| New significant decision | ADR |
| Trust-boundary change or vulnerability | Threat model |
| New or changed diagram | Source in `docs/diagrams/`, then `node tools/render_docs_images.mjs` to refresh `docs/images/` |
| UI change | Re-capture screenshots with `node tools/render_docs_images.mjs --ui http://127.0.0.1:8080` against a server serving this repository |
| Release | Test report, release notes, risk register review, retrospective |

Rule of record: if a document disagrees with the code or tests, the tests win and the document is fixed.

## 7. Technical debt register

Known debt, tracked so it is paid deliberately:

| Item | Why it exists | Plan |
|---|---|---|
| Web UI tests run per release, not in CI | Kept the 0.1.0 CI lean; scripted cases exist | Browser tests in CI (roadmap #3) |
| CLI exit codes not asserted in CI | CI runs the CLI only as a smoke step | CLI test (roadmap #4) |
| Single-threaded indexing | Simplicity first; no measured need yet | Parallel tokenize, then merge in id order (roadmap #5) |
| Contents in memory | Fastest verification, simplest design ([ADR-0005](../design/adr/0005-keep-file-contents-in-memory.md)) | Memory-mapped contents (roadmap #9) |
| Namespace-unaware definitions | The heuristic is line-based ([ADR-0008](../design/adr/0008-heuristic-cpp-definition-extractor.md)) | Track namespace blocks if users need `a::b` precision |
| No branch protection on `main` | Single maintainer, all changes went through PRs | Enable before accepting outside contributions ([RK-06](../planning/risk-register.md)) |
