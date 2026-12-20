# Release retrospective: CodeScope 0.1.0

| | |
|---|---|
| **Document ID** | CS-RETRO-010 |
| **Version** | 1.0 |
| **Status** | Final |
| **Release** | 0.1.0 |
| **Facilitator** | Rupeshwar Rao (Maintainer) |
| **Date** | 2026-12-20 |
| **Inputs** | [Test report](../testing/test-report-0.1.0.md) · [Risk register](risk-register.md) · pull requests #1 to #8 · CI history |

---

## 1. Outcome against the plan

| Measure | Planned | Actual |
|---|---|---|
| Scope | M1 to M6 + go to definition, compression, hardening | All delivered; nothing descoped |
| Objectives OBJ-1 to OBJ-8 | All met | All met ([test report §6](../testing/test-report-0.1.0.md#6-objectives-and-exit-criteria)) |
| Product defects escaping to `main` | 0 | 0 (3 found and fixed before merge) |
| CI runs green | All | 16 of 17; the red run caught DEF-001 |
| Documentation | Full lifecycle set | Requirements and design (PR #8), then planning, testing, release and operations |

## 2. What went well

- **CI caught a real defect before merge.** The first CI run on PR #1 failed on all five toolchains because unchanged binary files were re-read on every re-index (DEF-001). The test existed before the fix, so the defect never reached `main`.
- **The cross-platform matrix paid for itself.** The non-ASCII file name crash (DEF-002) only happened on Windows; the MSVC job is what keeps it fixed.
- **Measuring before optimizing.** Benchmarks were in place from M6, so the compressed posting lists in PR #3 came with numbers: index on disk −63 %, posting-list memory −57 %, load time −36 %, query latency unchanged.
- **Dependency policy came from evidence.** When Dependabot proposed an interim Ubuntu release (PR #4), the response was a rule (PR #6, LTS only) rather than a one-off close.
- **Security was designed in, not bolted on.** The threat model's top risk (DNS rebinding) has a code mitigation, a unit test and a CI end-to-end check.

## 3. What didn't go well

- **Documentation followed the code.** The requirements and design baseline (PR #8) and the planning, test and release documents were written after 0.1.0's code was complete, so they record decisions rather than drive them.
- **No branch protection until the end of the cycle.** All changes went through pull requests with green checks, but nothing enforced that on `main` until protection was enabled on 2026-12-20 ([RK-06](risk-register.md), now closed).
- **Release tag came late.** 0.1.0 was code-complete on 2026-11-15 but had no `v0.1.0` tag or GitHub Release until 2026-12-20, so for five weeks users couldn't pin a version.
- **The web UI had no repeatable tests until the release cycle.** The 15 UI cases were scripted for the first time on 2026-12-20.
- **Performance evidence is narrow.** One Windows laptop with a hard disk, two repositories, no Linux numbers.

## 4. What we learned

- Writing a test before the behavior it checks (as with `UnchangedFilesAreNotReread`) turns CI from a gate into a detector.
- A CI job that skips its steps but still reports success (PR #2) keeps required checks satisfied without wasting minutes on documentation changes.
- Headless browser capture blanks the page when an anchor scrolls it: the test and screenshot tooling now keep the target in view (see `tools/render_docs_images.mjs`).

## 5. Actions

| # | Action | Owner | Target | Tracked in |
|---|---|---|---|---|
| A1 | Enable branch protection on `main` requiring the CI checks | Maintainer | **Done 2026-12-20** | [RK-06](risk-register.md), [roadmap #1](project-plan.md#7-roadmap-after-010) |
| A2 | Create the `v0.1.0` tag and GitHub Release from the release notes | Maintainer | Done 2026-12-20 | [Release process §8](../release/release-process.md#8-release-history) |
| A3 | For 0.2.0, update the SRS and RTM before or with each feature PR, not after | Maintainer, contributors | 0.2.0 | [SDLC §4](../process/sdlc.md#4-traceability), PR template |
| A4 | Run the web UI cases in CI with a browser test suite | Maintainer | 0.2.0 | [RK-07](risk-register.md), roadmap #3 |
| A5 | Add a CLI test that asserts exit codes 0, 1, 2 | Maintainer | 0.2.0 | roadmap #4 |
| A6 | Benchmark on Linux with GNU grep and on a large repository | Maintainer | 0.2.0 | [RK-08](risk-register.md), roadmap #6 |
