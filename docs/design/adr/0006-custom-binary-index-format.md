# ADR-0006: Persist the index in a custom, validated binary format with atomic replace

| | |
|---|---|
| **Status** | Accepted |
| **Decided** | 2026-11-13, in PR #1; format v2 in PR #3 |
| **Recorded** | 2026-12-19 |
| **Deciders** | Rupeshwar Rao |
| **Requirements** | BR-05, FR-PER-01 to 06, NFR-REL-01/02, threat T-14 |

## Context

Rebuilding the index on every start wastes seconds and re-tokenizes everything. The saved index must survive crashes, and because anyone with write access to the working directory could plant it, it must be treated as **untrusted input** on load.

## Options considered

1. **No persistence**: always rebuild. Simple, but slow restarts.
2. **An embedded database** (SQLite, LMDB, RocksDB): durable, but a dependency, and posting lists map poorly onto rows.
3. **A general serialization library** (protobuf, flatbuffers): schema evolution, but a dependency and a code generator.
4. **A custom little-endian binary format** written directly from the in-memory structures.

## Decision

We will write a custom format: `"CSIX"` magic, a version, a document table (path, mtime, size) and the posting lists as their varint bytes (layout in [LLD §4.3](../LLD.md#43-on-disk-index-format-v2)).
- **Atomic save:** write `index.tmp`, flush, then `rename` it over `index.bin`.
- **Strict load:** every length, count, ordering and range is validated, and trailing bytes are rejected. Any failure means *reject and rebuild*, never a partial load.
- **Versioning:** a format change bumps the version; older files are rejected and rebuilt rather than migrated.

## Consequences

**Positive**
- No dependency; loading is mostly bulk copies (71.5 ms for nlohmann/json).
- A crash leaves either the old file or the new one.
- Corrupt or malicious files can't cause out-of-bounds reads (checked under ASan).

**Negative / trade-offs**
- There is no migration path: a version bump means one full rebuild.
- File contents aren't stored, so a restart still reads every file (ADR-0005).

## Verification

`SerializerTest.*` (10 tests, including corrupt magic, other version, truncated file, trailing garbage, v1 rejection); `SearchService.CorruptIndexFileFallsBackToRebuild`.
