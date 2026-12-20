# Test summary report: CodeScope 0.1.0

| | |
|---|---|
| **Document ID** | CS-TR-010 |
| **Version** | 1.0 |
| **Status** | Final |
| **Product release** | 0.1.0 |
| **Build under test** | `main` at `3b0ddf5`. The product code is identical to `61fac3f`, the last commit with a full CI run (later commits change documentation and Dependabot settings only). |
| **Test cycle** | 2026-12-20 (local cycle); CI evidence from 2026-11-13 to 2026-12-20 |
| **Prepared by** | Rupeshwar Rao (Maintainer / QA) |
| **Related documents** | [Test plan](test-plan.md) · [Test cases](test-cases.md) · [RTM](../requirements/traceability-matrix.md) · [Release notes](../release/release-notes-0.1.0.md) |

---

## 1. Summary

**Recommendation: release 0.1.0.** Every exit criterion in the [test plan](test-plan.md#4-entry-exit-and-suspension-criteria) is met.

| Area | Result |
|---|---|
| Automated tests, local MSVC build | **101 run: 100 passed, 1 skipped by design, 0 failed** (4.85 s) |
| Automated tests, CI (last full run) | **All 7 jobs green**: gcc, clang, gcc-asan-ubsan, clang-asan-ubsan, msvc, docker, changes |
| System test cases (TC-SYS) | **17 / 17 passed** |
| Web UI test cases (TC-UI) | **15 / 15 passed** |
| Static analysis (CodeQL) | **0 open alerts**; last runs on 2026-12-14 (scheduled) and 2026-12-20 (PR #8 and `main`) succeeded |
| Performance objectives OBJ-1 to OBJ-5 | **Met** (benchmarks of 2026-11-13) |
| Defects | 3 product defects found during development, **all fixed** before this cycle; 0 open |

![Test strategy and results](../images/test-pyramid.png)

## 2. Test environment

| Item | Local release cycle | CI |
|---|---|---|
| OS | Windows 11 (10.0.26300) | Ubuntu 24.04 and Windows (GitHub-hosted runners) |
| Compiler | MSVC 19.44.35219, Windows SDK 10.0.26100 | gcc, clang (Ubuntu 24.04 packages); MSVC (windows-latest) |
| Build | CMake 3.31.6 (bundled with Visual Studio 2022), Release, Visual Studio generator | CMake + Ninja; Release, or Debug with sanitizers |
| Browser for TC-UI | Google Chrome 159.0.8154.110, headless, driven by Puppeteer | — |
| Repository under test for TC-SYS / TC-UI | This repository (97 to 111 files indexed as documentation was added during the cycle) | `tests/fixtures/sample_repo`; this repository in the Docker job |

## 3. Results

### 3.1 Automated tests (GoogleTest / CTest)

Local run: `ctest --test-dir build -C Release --output-on-failure`. The build produced no compiler warnings at `/W4`.

| Level | Suites | Tests | Passed | Skipped | Failed |
|---|---|---:|---:|---:|---:|
| Unit | Smoke, Tokenizer, TrigramIndex, TrigramIndexTest, PostingList, QueryEngineTest, Symbols, SymbolTable, NormalizeRepoPath, ExtensionOf, LanguageOf | 50 | 50 | 0 | 0 |
| Component | IngestPipeline, IngestPipelineTest, FilesystemSource, SerializerTest, SearchService | 36 | 35 | 1 | 0 |
| API integration | HttpApiTest, HttpApiErrors | 15 | 15 | 0 | 0 |
| **Total** | | **101** | **100** | **1** | **0** |

**Skipped by design:** `FilesystemSource.RefusesFilesSwappedForSymlinks` needs permission to create symlinks, which a standard Windows account doesn't have. It runs and passes on all four Linux CI jobs, so FR-SEC-06 is verified there.

### 3.2 Continuous integration

The last run that built and tested the current product code is [run 43753114844](https://github.com/raorupesh/CodeScope/actions/runs/43753114844) (push to `main`, commit `61fac3f`, 2026-11-15):

| Job | Result | Duration |
|---|---|---:|
| changes | Success | 0:05 |
| gcc (Release, `-Werror`, CLI smoke) | Success | 1:09 |
| clang (Release, `-Werror`, CLI smoke) | Success | 1:08 |
| gcc-asan-ubsan | Success | 1:26 |
| clang-asan-ubsan | Success | 1:15 |
| msvc | Success | 2:37 |
| docker (build image, serve, query, Host check) | Success | 0:44 |

**CI history:** 17 runs of the CI workflow are on record. 16 succeeded; the only failure was the first run on PR #1 (2026-11-13), which found DEF-001 below. The fix was pushed to the same branch 11 minutes later and every run since has passed.

### 3.3 Web UI tests

All 15 cases in [test-cases.md §3](test-cases.md#3-web-ui-test-cases-tc-ui) were run against the local build in headless Chrome, driven by a Puppeteer script.

| ID | Result | Observation |
|---|---|---|
| TC-UI-01 | Pass | "51 matching lines in 17 files · 0.67 ms"; URL updated |
| TC-UI-02 | Pass | 51 lines with Match case off; "No matches" hint with it on |
| TC-UI-03 | Pass | 6 files, all `.hpp` |
| TC-UI-04 | Pass | 3 files, all under `src/` |
| TC-UI-05 | Pass | Panel lists `search_service.hpp:56` (class) |
| TC-UI-06 | Pass | `/`, `↓ ↓`, `Enter` opened `bench/bench_search.cpp#L168` with the row highlighted |
| TC-UI-07 | Pass | Focus returned to the search box |
| TC-UI-08 | Pass | Double-click on `DocStore` navigated to `include/codescope/doc_store.hpp#L28` |
| TC-UI-09 | Pass | Back link `./?q=IndexSnapshot` |
| TC-UI-10 | Pass | 200 → 400 matching lines |
| TC-UI-11 | Pass | Header after re-index: "111 files · 483.0 KB · 287 definitions · indexed in 20 ms" |
| TC-UI-12 | Pass | Literal `<title>` displayed; no element injected |
| TC-UI-13 | Pass | "200+ matching lines in 48 files · 3.97 ms · query under 3 characters: scanned every file" |
| TC-UI-14 | Pass | Empty-state hint shown |
| TC-UI-15 | Pass | No JavaScript errors or CSP violations in the console |

**Test-harness note:** on the first scripted run, TC-UI-08 failed because the script sent its double-click with an option that doesn't fire a browser `dblclick` event. Sent as a real double-click, the page navigated as expected, and the full suite was re-run: 15 of 15 passed. This was a fault in the test script, not in the product, so it isn't counted as a product defect.

Screens captured from this build:

| Search with the definitions panel | File viewer at the target line |
|---|---|
| ![Search results](../images/ui-search.png) | ![File viewer](../images/ui-file-viewer.png) |

### 3.4 System tests

All 17 cases in [test-cases.md §2](test-cases.md#2-system-test-cases-tc-sys) passed against `codescope serve` on `127.0.0.1:8765`. Selected observed responses:

| ID | Observed |
|---|---|
| TC-SYS-01 | `200 {"status":"ok"}` |
| TC-SYS-05 | `{"definitions":[{"kind":"class","line":83,"name":"TrigramIndex","path":"include/codescope/trigram_index.hpp",…}]}` |
| TC-SYS-06 | `403` for `Host: evil.example` |
| TC-SYS-07 | `403` for `Origin: http://evil.example` |
| TC-SYS-08 | `202 {"status":"started"}` |
| TC-SYS-09 / 10 | `400 {"error":"invalid path"}` |
| TC-SYS-11 | `404 {"error":"file not indexed"}` |
| TC-SYS-15 | `413` for a 70,000-byte body |
| TC-SYS-16 | `Content-Security-Policy: default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`, plus `nosniff`, `DENY`, `no-referrer` |
| TC-SYS-17 | Exit codes 0 (match), 1 (no match), 2 (usage error); `codescope 0.1.0` |

### 3.5 Performance

Benchmarks were not re-run in this cycle because no performance-relevant code changed since they were measured on 2026-11-13 (same machine, Release build; method in the [README](../../README.md#benchmarks)).

| Objective | Target | Measured (nlohmann/json, 14.4 MB) | Result |
|---|---|---|---|
| OBJ-1 Query p95 | ≤ 50 ms | 7.76 ms (p50 2.41 ms) | Met |
| OBJ-2 vs `grep -rFi` | ≥ 10× faster | 2.41 ms vs 309 ms median (~128×) | Met |
| OBJ-3 Index build | ≤ 5 s | 1.2 to 2.2 s | Met |
| OBJ-4 Index on disk | ≤ 25 % of source | 17 % (2.46 MB) | Met |
| OBJ-5 Process RSS | ≤ 3× source | 2.5× (35.5 MB) | Met |

## 4. Requirement coverage

From the [RTM](../requirements/traceability-matrix.md#4-coverage-summary): 96 requirements, of which 59 are verified by automated tests, 13 by CI jobs or benchmarks and 24 by inspection or manual test. This cycle adds scripted verification for the web UI (FR-UI-01 to 08), CLI exit codes (FR-CLI-01/05), `textContent`-only rendering (FR-SEC-09) and the keyboard-only flow (NFR-USE-01); see [test-cases.md §4](test-cases.md#4-coverage-of-the-rtm-gaps). Every Must-priority requirement has at least one verification.

## 5. Defects

All three defects below were found during development and fixed before release. None is open.

| ID | Severity | Summary | Found by | Root cause | Fix | Regression test |
|---|---|---|---|---|---|---|
| DEF-001 | S3 Minor | Unchanged binary files were read again on every re-index, which broke FR-IDX-06(a) | CI run 43495464842 on PR #1: `IngestPipelineTest.UnchangedFilesAreNotReread` failed on all five toolchains | Skipped binaries weren't recorded, so the change detector treated them as new on every run | Commit `597bd607` in PR #1: a per-snapshot memo of skipped binaries keyed by path, mtime and size | `IngestPipelineTest.UnchangedFilesAreNotReread` (passing since run 43497165134) |
| DEF-002 | S1 Critical | Indexing crashed on Windows when a file name contained non-ASCII characters | Development on Windows during PR #3 (recorded in its description) | Paths were converted through the Windows ANSI code page instead of UTF-8 | PR #3: paths converted with `to_utf8()` everywhere | `FilesystemSource.HandlesNonAsciiFileNames`; MSVC CI job |
| DEF-003 | S4 Trivial | Test code didn't compile cleanly under MSVC because of string-literal encoding | MSVC build during PR #3 | Test literals relied on compiler behavior that differs under MSVC | PR #3: test literals rewritten in a form every supported compiler accepts | The MSVC CI job builds and runs the full suite |

**Defect metrics:** 3 product defects in the 0.1.0 development cycle (1 S1, 1 S3, 1 S4). All 3 were found before merge to `main`, none by users. Mean time from detection to fix for DEF-001, the one with timestamps on record, was 11 minutes.

## 6. Objectives and exit criteria

| Exit criterion ([test plan §4](test-plan.md#4-entry-exit-and-suspension-criteria)) | Status |
|---|---|
| 1. 100 % of automated tests pass on all five toolchains; skips listed | Met (§3.1, §3.2) |
| 2. Docker end-to-end job passes | Met (§3.2) |
| 3. All TC-SYS and TC-UI cases pass | Met (§3.3, §3.4) |
| 4. No open S1 or S2 defect | Met (§5) |
| 5. OBJ-1 to OBJ-5 met | Met (§3.5) |
| 6. Every Must requirement verified | Met (§4) |

| Business objective | Status |
|---|---|
| OBJ-6 Zero searches blocked by re-index | Met: `SearchService.BackgroundReindexWhileSearching` |
| OBJ-7 No known exploitable issue in the default configuration | Met: threat-model mitigations tested (TC-SYS-06 to 16, API tests); 0 CodeQL alerts |
| OBJ-8 All tests pass on every toolchain per change | Met: 16 of 17 CI runs green; the one red run blocked a defect before merge |

## 7. Known issues and residual risks

These are accepted for 0.1.0 and listed in the [release notes](../release/release-notes-0.1.0.md#known-issues-and-limitations):

- Literal search only; case-insensitive matching folds ASCII letters only.
- Go to definition is a heuristic for C/C++ ([RK-03](../planning/risk-register.md)).
- File contents are held in memory, so RAM grows with repository size ([RK-02](../planning/risk-register.md)).
- Web UI tests are scripted per release, not yet run in CI ([RK-07](../planning/risk-register.md)).
- Performance has been measured on one Windows laptop only ([RK-08](../planning/risk-register.md)).

## 8. Sign-off

| Role | Decision |
|---|---|
| QA (maintainer) | Exit criteria met; recommends release of 0.1.0 |
| Product owner (maintainer) | Release decision recorded by merging this report and tagging `v0.1.0`, per the [release process](../release/release-process.md) |
