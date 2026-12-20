# ADR-0004: Store posting lists as delta + LEB128 varint bytes

| | |
|---|---|
| **Status** | Accepted |
| **Decided** | 2026-11-14, in PR #3 (supersedes the fixed 4-byte ids of PR #1) |
| **Recorded** | 2026-12-19 |
| **Deciders** | Rupeshwar Rao |
| **Requirements** | BR-09, NFR-PERF-03, NFR-CAP-01 |

## Context

As first built in PR #1, posting lists were `std::vector<uint32_t>`. On nlohmann/json this cost 9.00 MB of posting-list memory and a 6.58 MB index file. Ids within a list are increasing and usually close together, so most of each 4-byte id is redundant.

## Options considered

1. **Keep fixed 4-byte ids**: simplest, fastest to read.
2. **Delta + varint (LEB128)**: 1 byte for most gaps, O(1) append, streaming decode.
3. **Block codecs (PForDelta, Roaring bitmaps)**: better ratios, SIMD decoding, but a dependency or a lot of code, and harder incremental appends.

## Decision

We will store each list as its first id followed by the gaps, each as a LEB128 varint. `count` and `last` are cached so that appending is O(1). Intersection decodes the shortest list once and streams every other list through a forward-only `Reader`, without materializing it. The same bytes are written to disk (index format v2, ADR-0006). `from_bytes` validates untrusted input.

## Consequences

**Positive** (measured on nlohmann/json)
- Index on disk 6.58 → 2.46 MB (−63%); posting-list memory 9.00 → 3.88 MB (−57%); index load 111.8 → 71.5 ms (−36%).
- Query latency about the same: p50 2.15 → 2.22 ms, because verification dominates.

**Negative / trade-offs**
- No random access within a list; an out-of-order insert has to decode and re-encode the list (rare, because ids are assigned in increasing order).
- The format change made v1 index files obsolete; they are rejected and rebuilt automatically.
- Per-trigram overhead (hash node + vector header) now dominates for rare trigrams. A flat sorted array over one shared buffer is a possible follow-up.

## Verification

`PostingList.RoundTripsAndStaysSmall`, `PostingList.FromBytesValidates`, `SerializerTest.VersionOneFilesAreRejectedForRebuild`; README "Effect of the compressed posting lists".
