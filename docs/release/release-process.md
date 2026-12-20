# Release process: CodeScope

| | |
|---|---|
| **Document ID** | CS-REL-001 |
| **Version** | 1.0 |
| **Status** | Baselined |
| **Owner** | Rupeshwar Rao (Maintainer / Release manager) |
| **Last updated** | 2026-12-20 |
| **Related documents** | [CHANGELOG](../../CHANGELOG.md) · [Release notes 0.1.0](release-notes-0.1.0.md) · [Test plan](../testing/test-plan.md) · [Deployment guide](../operations/deployment-guide.md) · [SDLC](../process/sdlc.md) |

---

## 1. Versioning

CodeScope follows [Semantic Versioning 2.0.0](https://semver.org/): `MAJOR.MINOR.PATCH`.

| Part | Increment when | Examples |
|---|---|---|
| MAJOR | A REST API response or CLI behavior changes incompatibly, or a saved index can't be read and isn't rebuilt automatically | Removing a JSON field; changing exit codes |
| MINOR | New, backward-compatible capability | Regex search; a `repo:` filter; a new endpoint |
| PATCH | Backward-compatible fixes, including security fixes | A crash fix; a tighter input check |

While the version is `0.y.z`, the API may still change in a MINOR release; such changes are called out under **Changed** in the changelog.

**Single source of truth:** `project(codescope VERSION x.y.z)` in [CMakeLists.txt](../../CMakeLists.txt). The build compiles it into the binary, so `codescope --version` always reports the version it was built from.

**On-disk index format:** versioned separately (format v2 since PR #3). A binary that finds an older or unknown format rebuilds the index rather than failing, so a format change doesn't by itself require a MAJOR release.

## 2. Release artifacts

| Artifact | Produced by | Where |
|---|---|---|
| Git tag `vX.Y.Z` (annotated) | Release manager | On the release commit on `main` |
| GitHub Release with notes | Release manager | Repository Releases page; body from `docs/release/release-notes-X.Y.Z.md` |
| Source archive | GitHub, from the tag | Attached to the Release automatically |
| Docker image | Users build it from the tag with the [Dockerfile](../../Dockerfile) | Not published to a registry in 0.1.0 |
| Test report | QA role | `docs/testing/test-report-X.Y.Z.md` |

Prebuilt binaries and a published container image are not part of 0.1.0; both are candidates once there are users who need them.

## 3. Release workflow

![Release workflow](../images/release-workflow.png)

1. **Decide scope.** The roadmap item set for the release is done, or the remaining items are moved to the next release in the [project plan](../planning/project-plan.md#7-roadmap-after-010).
2. **Freeze.** Only fixes merge to `main` until the release is tagged.
3. **Test cycle.** Run the [test plan](../testing/test-plan.md) on the candidate commit and write `docs/testing/test-report-X.Y.Z.md`.
4. **Release pull request.** On a branch `release-X.Y.Z`:
   - set the version in `CMakeLists.txt`;
   - in `CHANGELOG.md`, rename `[Unreleased]` to `[X.Y.Z] - YYYY-MM-DD` and add a new empty `[Unreleased]` section;
   - write `docs/release/release-notes-X.Y.Z.md`;
   - update document status tables (SRS, RTM) and README benchmarks if they changed.
5. **CI and checklist.** All CI jobs and CodeQL green; every item in §4 ticked.
6. **Merge** the release PR (squash).
7. **Tag** the merge commit and push the tag:
   ```sh
   git switch main && git pull
   git tag -a vX.Y.Z -m "CodeScope X.Y.Z"
   git push origin vX.Y.Z
   ```
8. **Publish** the GitHub Release from the tag, with the release notes as its body:
   ```sh
   gh release create vX.Y.Z --title "CodeScope X.Y.Z" --notes-file docs/release/release-notes-X.Y.Z.md
   ```
9. **Verify the artifact.** Build the Docker image from the tag and run the smoke checks in §5.
10. **Announce** (README badge and Release page), then reopen `main` for features.

## 4. Release checklist

Copy this list into the release pull request.

**Quality**
- [ ] CI green on the release commit: gcc, clang, gcc-asan-ubsan, clang-asan-ubsan, msvc, docker
- [ ] CodeQL: no open alerts of high or critical severity
- [ ] Test report written; all exit criteria met; no open S1/S2 defects
- [ ] Benchmarks re-run if performance-relevant code changed; README updated

**Content**
- [ ] Version set in `CMakeLists.txt`; `codescope --version` prints it
- [ ] `CHANGELOG.md` section for the version, dated
- [ ] Release notes written, including upgrade notes and known issues
- [ ] SRS and RTM match the shipped behavior; new decisions have ADRs
- [ ] Threat model reviewed if any trust boundary changed
- [ ] `SECURITY.md` supported-versions section still correct

**Dependencies**
- [ ] No pending Dependabot security updates
- [ ] Third-party versions and SHA-256 pins in `CMakeLists.txt` match the BRD dependency list

**Publish**
- [ ] Annotated tag `vX.Y.Z` pushed
- [ ] GitHub Release created from the release notes
- [ ] Docker image built from the tag and smoke-tested

## 5. Post-release verification

```sh
git checkout vX.Y.Z
docker build -t codescope:X.Y.Z .
docker run -d --name cs -p 127.0.0.1:8080:8080 -v "$PWD:/repo:ro" codescope:X.Y.Z
curl -fsS http://localhost:8080/health                               # {"status":"ok"}
curl -fsS "http://localhost:8080/api/search?q=TrigramIndex&limit=1"  # results
curl -s -o /dev/null -w '%{http_code}\n' -H 'Host: evil.example' http://localhost:8080/api/stats   # 403
docker rm -f cs
```

## 6. Hotfix releases

For an S1 defect or a vulnerability in a released version:

1. Branch `hotfix-X.Y.Z+1` from `main` (only the latest release is supported, see [SECURITY.md](../../SECURITY.md)).
2. Fix with a regression test; for a vulnerability, work in a private security advisory fork until the fix is ready.
3. Bump PATCH, add a changelog entry, and follow §3 from step 4. The test cycle may be limited to CI plus the cases related to the fix.
4. For a vulnerability, publish the security advisory together with the release.

## 7. Rollback

A release can't be "un-tagged" once users have it. To roll back:

- **Operators** redeploy the previous tag (see the [deployment guide](../operations/deployment-guide.md#7-upgrade-and-rollback)). The saved index is rebuilt automatically if the older binary doesn't accept its format.
- **Maintainer** marks the bad Release as such in its notes, and ships a PATCH release that reverts or fixes the change. Tags are never moved or reused.

## 8. Release history

| Version | Date | Tag | Notes |
|---|---|---|---|
| 0.1.0 | Code complete 2026-11-15 (PR #5); documentation baseline 2026-12-20 | [`v0.1.0`](https://github.com/raorupesh/CodeScope/releases/tag/v0.1.0), annotated tag on the merge commit of PR #9, released 2026-12-20. The Docker check (§5) is covered by the CI `docker` job on `61fac3f`, which has the same code. | [Release notes](release-notes-0.1.0.md) · [Test report](../testing/test-report-0.1.0.md) |
