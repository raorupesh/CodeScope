# ADR-0007: Use cpp-httplib and nlohmann/json, pinned by SHA-256

| | |
|---|---|
| **Status** | Accepted |
| **Decided** | 2026-11-13, in PR #1; hash pinning added in PR #3 |
| **Recorded** | 2026-12-19 |
| **Deciders** | Rupeshwar Rao |
| **Requirements** | BR-06, BR-08, C-03, NFR-MAINT-04, NFR-LIC-01, threat T-17 |

## Context

The server needs an HTTP/1.1 server with a thread pool, static file serving and pre-routing hooks, plus JSON encoding that tolerates invalid UTF-8 from source files. Dependencies must be easy to build on Linux and Windows and must not need a system package manager.

## Options considered

1. **Boost.Beast + Boost.JSON**: powerful, but a heavy dependency, and Beast is low-level.
2. **Drogon / Crow / Pistache**: full frameworks; more features than needed, and more build complexity.
3. **cpp-httplib + nlohmann/json**: both header-only, MIT licensed and widely used.
4. **Write a minimal HTTP server**: no dependency, but a lot of security-sensitive parsing code.

## Decision

We will use **cpp-httplib 0.18.3** and **nlohmann/json 3.11.3**, fetched by CMake `FetchContent` from release tarballs with **`URL_HASH SHA256`** pinning. GoogleTest 1.15.2 is pinned the same way. JSON output uses `error_handler_t::replace`, so invalid UTF-8 can't break a response.

## Consequences

**Positive**
- No system dependencies; the same build on every platform.
- `set_pre_routing_handler` gives one place for the Host and Origin checks; `set_payload_max_length` enforces the body cap.
- A tampered or changed tarball fails the build.

**Negative / trade-offs**
- cpp-httplib uses a thread-per-connection pool and isn't built for very high concurrency, which is acceptable for a single-team tool.
- Updating a dependency means updating its hash by hand.

## Verification

`HttpApiTest.*`; `HttpApiTest.SearchSurvivesInvalidUtf8`; the CMake configure step verifies the hashes.
