# Contributing to CodeScope

Thanks for your interest in improving CodeScope. This guide covers how to set up a development build, the workflow a change follows, and what a pull request needs before it can merge. The full lifecycle is described in [docs/process/sdlc.md](docs/process/sdlc.md).

By taking part you agree to follow the [code of conduct](CODE_OF_CONDUCT.md). To report a vulnerability, follow [SECURITY.md](SECURITY.md) instead of opening an issue.

## Before you start

- **Bugs:** open an issue with the *Bug report* form. Include the version (`codescope --version`), your platform and the steps to reproduce.
- **Features:** open an issue with the *Feature request* form first, so we can check scope against the [BRD](docs/requirements/BRD.md#5-scope) and the [roadmap](docs/planning/project-plan.md#7-roadmap-after-010) before you write code.
- **Small fixes** (typos, docs, obvious bugs) can go straight to a pull request.

## Development setup

Requirements: CMake ≥ 3.25 and a C++20 compiler (gcc 11+, clang 14+ or MSVC 2022). CMake downloads cpp-httplib, nlohmann/json and GoogleTest, pinned by SHA-256.

```sh
cmake -S . -B build -DCMAKE_BUILD_TYPE=Debug -DCODESCOPE_WERROR=ON
cmake --build build
ctest --test-dir build --output-on-failure
```

Sanitizer build (gcc or clang), as CI runs it:

```sh
cmake -S . -B build-asan -DCMAKE_BUILD_TYPE=Debug -DCODESCOPE_SANITIZE=ON -DCODESCOPE_WERROR=ON
cmake --build build-asan
ctest --test-dir build-asan --output-on-failure
```

**Windows:** use *Developer PowerShell for VS 2022*, add `--config Debug` to the build and `-C Debug` to `ctest`.

Run the server against this repository to try a change:

```sh
./build/codescope serve . --no-index-file    # http://127.0.0.1:8080
```

## Workflow

1. Create a branch from `main` named for the change, for example `regex-search` or `fix-stats-crash`.
2. Make the change **with its tests** in the same commit series.
3. Update the documents the change affects (see the checklist below).
4. Run the build and tests locally.
5. Open a pull request. The template asks what changed, why, and how you tested it.
6. CI runs gcc, clang, gcc-asan-ubsan, clang-asan-ubsan, msvc and docker jobs, plus CodeQL. Fix anything red on the same branch.
7. After review, the pull request is squash-merged; the branch is deleted automatically.

Documentation-only changes skip the build steps automatically; their checks still report success.

## Coding guidelines

- **C++20**, standard library only, apart from the two header-only dependencies. No new third-party dependency without an issue discussing it; it must be permissively licensed and pinned by SHA-256.
- **Warnings are errors** in CI (`-Wall -Wextra -Wpedantic -Wshadow` on gcc and clang, `/W4` on MSVC). Code that compiles cleanly on one compiler but not another isn't done.
- **One component, one header** in `include/codescope/`, with its own test file in `tests/`.
- **File access goes through `IFileSource`**, so tests can use an in-memory fake ([ADR-0010](docs/design/adr/0010-ifilesource-test-seam.md)).
- **Never mutate a published `IndexSnapshot`**; build a new one and swap it in ([ADR-0003](docs/design/adr/0003-immutable-snapshots-with-pointer-swap.md)).
- **Paths are UTF-8** everywhere: convert `std::filesystem::path` with `to_utf8()`, never with `.string()` on Windows.
- **Security-sensitive input** (paths, symbols, headers) is validated where it enters the HTTP layer; error details go to the server log, never to the client.
- **Web UI:** plain JavaScript, no build step, no inline scripts (the Content-Security-Policy forbids them), and server text inserted with `textContent` only.
- Match the surrounding style: 4-space indentation, `snake_case` functions, `PascalCase` types, comments that explain *why*.

## Tests

- New behavior needs tests at the lowest level that can show it works (see the [test plan](docs/testing/test-plan.md#2-strategy)).
- A bug fix needs a regression test that fails without the fix.
- Name tests after the behavior: `SuiteName.WhatHappensWhenX`.
- Tests must pass under ASan + UBSan and must not depend on timing, network or the developer's machine.
- If the change affects the web UI, run the relevant cases in [docs/testing/test-cases.md](docs/testing/test-cases.md#3-web-ui-test-cases-tc-ui) and say so in the PR.

## Documentation checklist

| If your change… | Update |
|---|---|
| Changes behavior, an API response or a CLI option | [SRS](docs/requirements/SRS.md), [RTM](docs/requirements/traceability-matrix.md), README, [LLD](docs/design/LLD.md) API or configuration section |
| Is visible to users | `CHANGELOG.md` under `[Unreleased]` |
| Makes a significant design decision | A new [ADR](docs/design/adr/README.md) from the template |
| Touches a trust boundary (HTTP, filesystem, browser) | [Threat model](docs/design/threat-model.md) |
| Changes a diagram | The source in `docs/diagrams/`, then `node tools/render_docs_images.mjs <name>` |
| Changes performance | Re-run `codescope_bench` and update the README benchmarks |

## Commit messages

- Short imperative summary line (≤ 72 characters): "Add regex search to QueryEngine", "Fix crash on empty repository".
- A body that explains *why*, when it isn't obvious.
- The squash-merge commit uses the pull request title, so make that title a good summary.

## Definition of Done

A pull request is ready to merge when every item in the [Definition of Done](docs/process/sdlc.md#5-definition-of-ready-and-definition-of-done) is met. The pull request template repeats the checklist.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
