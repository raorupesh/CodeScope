# ADR-0005: Keep file contents in memory for verification

| | |
|---|---|
| **Status** | Accepted (revisit for very large repositories) |
| **Decided** | 2026-11-13, in PR #1 |
| **Recorded** | 2026-12-19 |
| **Deciders** | Rupeshwar Rao |
| **Requirements** | NFR-PERF-01, FR-FILE-02, A-01 |

## Context

The trigram filter yields *candidates* that must be verified against real content (ADR-0001). The file viewer also needs content. Reading candidates from disk on every query would put disk I/O, and its variance on a hard disk, on the query path, and would reopen files using paths derived from requests.

## Options considered

1. **Read candidates from disk per query**: low memory, but slow and variable latency, and more TOCTOU surface.
2. **Memory-map files**: the OS pages content in and out; a medium amount of complexity, plus platform differences and file-locking issues on Windows.
3. **Hold contents in RAM** as `shared_ptr<const std::string>`.

## Decision

We will hold every indexed file's content in memory, shared between snapshots while it is unchanged. Contents are **not** written to `index.bin`; after a load they are re-read without re-tokenizing. `/api/file` serves only from this in-memory copy.

## Consequences

**Positive**
- No disk I/O on the query path; consistent millisecond latency.
- `/api/file` never touches the filesystem with client input, which is a security property (threat T-03).

**Negative / trade-offs**
- RAM grows with the source size: about 2.5× the source size in RSS (35.5 MB for 14.4 MB). Very large monorepos may not fit; this is an accepted limitation in the SRS.
- A restart pays the I/O cost of reading every file back.

**Follow-ups**
- Memory-mapped contents behind the same `shared_ptr` interface, if large-repository benchmarks call for it.

## Verification

README benchmarks (RSS); `SearchService.FileRejectsTraversalAndUnknownPaths`; `SerializerTest.LoadedIndexIsCompletedWithoutRetokenizing`.
