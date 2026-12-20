# ADR-0002: Implement in C++20 as a single self-contained binary

| | |
|---|---|
| **Status** | Accepted |
| **Decided** | 2026-11-13, in PR #1 |
| **Recorded** | 2026-12-19 |
| **Deciders** | Rupeshwar Rao |
| **Requirements** | BR-04, BR-08, BR-09, C-02, NFR-PORT-01 |

## Context

The product must run on a developer laptop with a small memory footprint (BR-09), be trivial to deploy (BR-08), and make no external calls (BR-04). The hot paths (tokenizing, posting-list intersection, substring verification) are tight loops over bytes, where memory layout matters.

## Options considered

1. **Go**: fast to build in, single static binary, GC; less control over memory layout.
2. **Rust**: memory-safe, fast; a steeper contributor ramp-up.
3. **Java / JVM**: mature ecosystem (as OpenGrok uses), but a JVM runtime and larger RSS.
4. **C++20**: full control over layout, `std::boyer_moore_horspool_searcher`, `std::filesystem`; needs discipline for memory safety.

## Decision

We will use **C++20** with CMake ≥ 3.25, producing **one executable** (`codescope`) that contains the CLI, the HTTP server and the search engine. The web UI is static files served by the same process. Memory-safety risk is reduced by RAII and `shared_ptr` ownership, `-Werror`, and ASan + UBSan CI jobs on gcc and clang.

## Consequences

**Positive**
- Measured RSS is 35.5 MB for 14.4 MB of source; a stripped binary in a minimal image.
- Standard-library searchers and filesystem APIs with no extra dependencies.
- Portable to gcc, clang and MSVC (all three covered by CI).

**Negative / trade-offs**
- Memory safety is enforced by tooling and review, not by the language.
- Cross-platform details (Windows path encoding, symlink privileges) need care. See `to_utf8()` and the symlink test that is skipped on Windows.

## Verification

CI matrix: gcc, clang, gcc-asan-ubsan, clang-asan-ubsan, msvc; Docker image build.
