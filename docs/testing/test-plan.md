# Test strategy and plan: CodeScope

| | |
|---|---|
| **Document ID** | CS-TP-001 |
| **Version** | 1.0 |
| **Status** | Baselined |
| **Product release** | 0.1.0 |
| **Owner** | Rupeshwar Rao (Maintainer / QA) |
| **Last updated** | 2026-12-20 |
| **Related documents** | [SRS](../requirements/SRS.md) · [RTM](../requirements/traceability-matrix.md) · [Test cases](test-cases.md) · [Test report 0.1.0](test-report-0.1.0.md) · [Threat model](../design/threat-model.md) |

---

## 1. Purpose and scope

This plan defines how CodeScope is verified: what is tested, at which levels, with which tools and environments, and the criteria for starting, stopping and accepting a test cycle. It covers every requirement in the [SRS](../requirements/SRS.md); the [RTM](../requirements/traceability-matrix.md) maps each requirement to the tests that verify it.

**Test items:** the `codescope` binary (CLI and server), the REST API, the web UI in `web/`, the Docker image built from the [Dockerfile](../../Dockerfile), and the benchmark harness.

## 2. Strategy

![Test strategy: the test pyramid](../images/test-pyramid.png)

The strategy is a **test pyramid**: many fast, isolated tests at the base that pinpoint a fault, and a few slower checks of the assembled product at the top. Every level except manual UI testing runs automatically in CI on every pull request.

| Level | What it exercises | Tools | Count at 0.1.0 | Runs |
|---|---|---|---:|---|
| **Unit** | One class or function in isolation: tokenizer, posting-list varints, trigram intersection, query engine, definition extractor, path utilities | GoogleTest | 50 | Every CI job, locally with `ctest` |
| **Component** | A component with its real collaborators: ingest pipeline over an in-memory `IFileSource`, `FilesystemSource` on real temporary directories, serializer round trips and corrupt files, `SearchService` snapshots and background re-index | GoogleTest, temp directories, fakes ([ADR-0010](../design/adr/0010-ifilesource-test-seam.md)) | 36 | Every CI job |
| **API integration** | The real HTTP server on localhost: routes, parameter validation, Host and Origin checks, body limit, security headers, error hiding | GoogleTest + cpp-httplib client | 15 | Every CI job |
| **System / end-to-end** | The packaged product: Docker image built, serving a repository, queried over HTTP; CLI smoke commands; scripted system checks against a running server ([TC-SYS](test-cases.md#2-system-test-cases-tc-sys)) | GitHub Actions, curl, shell | Docker job + CLI smoke + 17 system cases | Docker job and CLI smoke on every code PR; system cases each release |
| **Web UI** | Search as you type, filters, definitions panel, keyboard navigation, file viewer, go to definition, show more, re-index, XSS safety ([TC-UI](test-cases.md#3-web-ui-test-cases-tc-ui)) | Headless Chrome driven by a script; manual exploration | 15 cases | Each release |
| **Non-functional** | Latency p50/p95, index build time, index size, RSS, comparison with `grep` | `codescope_bench`, `bench/grep_compare.sh` | 20 queries × 100 runs | When performance-relevant code changes; each release |

### 2.1 Test types across levels

| Type | How it is covered |
|---|---|
| Functional | Unit, component and API tests mapped to FR-\* in the RTM |
| Security | API tests for each threat-model mitigation (T-01 DNS rebinding, T-07 CSRF, path traversal, symlink escape, body limit, headers, error hiding); system cases TC-SYS-06 to 16; CodeQL static analysis; XSS case TC-UI-12 |
| Memory safety | Full test suite under AddressSanitizer + UndefinedBehaviorSanitizer on gcc and clang, halting on the first error |
| Robustness | Corrupt, truncated, old-version and trailing-byte index files; unreadable, binary, oversized and non-ASCII-named files; invalid UTF-8 in responses |
| Concurrency | `SearchService.BackgroundReindexWhileSearching`: searches keep running against the old snapshot during a re-index |
| Portability | The same suite on gcc, clang (Linux) and MSVC (Windows); Docker on Ubuntu 24.04 |
| Regression | Every defect fix adds a test that failed before the fix (see [DEF-001](test-report-0.1.0.md#5-defects)) |
| Performance | Benchmarks against the OBJ-1 to OBJ-5 thresholds in the BRD |
| Usability | Manual exploration of the UI flows in [use cases](../requirements/use-cases.md) UC-01 to UC-03 |

### 2.2 Not tested in 0.1.0

| Item | Reason |
|---|---|
| Behavior behind a real reverse proxy with TLS and SSO | Operator-provided; configuration is documented in the [deployment guide](../operations/deployment-guide.md), and the Host allow-list it relies on is tested |
| Repositories larger than ~15 MB | Not yet measured; on the roadmap ("Still to measure" in the README) |
| Browsers other than Chrome | The UI uses standard DOM APIs only; cross-browser testing is a candidate improvement |
| macOS builds | Not in the CI matrix; the code uses only the C++20 standard library and `std::filesystem` |

## 3. Test environments

| Environment | OS | Toolchain | Used for |
|---|---|---|---|
| CI `gcc` | Ubuntu 24.04 (GitHub-hosted) | gcc, Release, Ninja, `-Werror` | Full suite, CLI smoke |
| CI `clang` | Ubuntu 24.04 | clang, Release, `-Werror` | Full suite, CLI smoke |
| CI `gcc-asan-ubsan` | Ubuntu 24.04 | gcc, Debug, ASan + UBSan | Full suite under sanitizers |
| CI `clang-asan-ubsan` | Ubuntu 24.04 | clang, Debug, ASan + UBSan | Full suite under sanitizers |
| CI `msvc` | Windows (latest GitHub-hosted) | MSVC, Release | Full suite |
| CI `docker` | Ubuntu 24.04 | Docker build of the release image | End-to-end API checks, 403 check |
| Local reference machine | Windows 11, Intel i5-10210U, 8 GB RAM, hard disk | MSVC 19.44, Visual Studio 2022 | Benchmarks, release test cycle, system and UI cases |

**Test data:** [tests/fixtures/sample_repo](../../tests/fixtures/sample_repo) (a small C++ tree with a vendored directory that must be pruned); temporary directories created by the tests; the CodeScope repository itself for system and UI cases; `nlohmann/json` and `fmtlib/fmt` for benchmarks.

## 4. Entry, exit and suspension criteria

**Entry criteria** for a release test cycle:
- The release candidate is merged on `main` and the CI run for that commit is green.
- The SRS and RTM reflect the release scope.
- The test environment above is available.

**Exit criteria** (all must hold to recommend release):
1. 100 % of automated tests pass on all five toolchain configurations; tests skipped by design are listed with a reason.
2. The Docker end-to-end job passes.
3. All TC-SYS and TC-UI cases pass.
4. No open defect of severity S1 or S2.
5. Benchmarks meet OBJ-1 to OBJ-5, or a deviation is accepted and recorded.
6. Every Must-priority requirement is verified by at least one test, CI check, benchmark or recorded inspection in the RTM.

**Suspension criteria:** testing stops and the candidate is rejected if the build fails on any toolchain, a sanitizer reports an error, or an S1 defect is found. Testing resumes on a new candidate commit.

## 5. Defect management

![Defect lifecycle](../images/defect-lifecycle.png)

| Severity | Definition | Example | Release rule |
|---|---|---|---|
| **S1 Critical** | Crash, data loss, security vulnerability, or the server can't start | Path traversal returns a file outside the repository | Blocks release; hotfix if already released |
| **S2 Major** | A feature gives wrong results or is unusable, with no workaround | Search misses a match that exists | Blocks release |
| **S3 Minor** | Wrong behavior with a workaround, or a non-default configuration | A definition mislabelled by the heuristic | May ship; recorded in known issues |
| **S4 Trivial** | Cosmetic or wording | Misaligned UI element | May ship |

Rules:
- Defects found by CI on a pull request are fixed on the same branch before merge; they are recorded in the test report when they reveal a real product fault.
- Every fix adds a regression test that fails without the fix.
- Defects found after release are tracked as GitHub issues using the bug report form and triaged as described in the [maintenance plan](../maintenance/maintenance-plan.md#3-issue-triage).

## 6. Deliverables

| Deliverable | Location |
|---|---|
| Test plan (this document) | `docs/testing/test-plan.md` |
| Automated test code | `tests/*.cpp`, `tests/fixtures/` |
| Manual and scripted test cases | [test-cases.md](test-cases.md) |
| CI configuration | [.github/workflows/ci.yml](../../.github/workflows/ci.yml) |
| Benchmark harness and query set | [bench/](../../bench) |
| Test summary report per release | [test-report-0.1.0.md](test-report-0.1.0.md) |
| Requirement coverage | [RTM §3 and §4](../requirements/traceability-matrix.md#3-tests--requirements-backward-trace) |

## 7. Roles and schedule

| Activity | Who | When |
|---|---|---|
| Write unit, component and API tests | Author of the change | With the change, in the same PR |
| Run automated tests | CI | Every push and PR |
| Run system and UI cases, benchmarks | Maintainer (QA role) | Each release candidate |
| Write the test report and recommend release | Maintainer (QA role) | End of the release test cycle |
| Accept the release | Maintainer (product owner role) | After the test report |

## 8. Risks to testing

| Risk | Mitigation |
|---|---|
| UI regressions are caught only at release time | 15 scripted cases each release; browser tests in CI on the roadmap ([RK-07](../planning/risk-register.md)) |
| The symlink-swap test can't run on Windows without symlink rights | It runs on every Linux CI job; on Windows it is reported as skipped, not passed |
| Benchmark variance on a hard disk | Report ranges for build time; medians of repeated runs for latency |
| One person writes the code and the tests | CI is the independent check; sanitizers and CodeQL find faults the author doesn't look for |
