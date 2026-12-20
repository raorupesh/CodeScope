# ADR-0003: Publish immutable index snapshots by swapping a shared pointer

| | |
|---|---|
| **Status** | Accepted |
| **Decided** | 2026-11-13, in PR #1 |
| **Recorded** | 2026-12-19 |
| **Deciders** | Rupeshwar Rao |
| **Requirements** | BR-05, FR-RIX-01 to 03, NFR-PERF-04 |

## Context

Re-indexing can take seconds. Searches run concurrently on cpp-httplib's thread pool and return `string_view`s into file contents. A search must never see a half-updated index, and must not be blocked for the length of a re-index.

## Options considered

1. **A readers–writer lock around one mutable index**: simple, but searches stall for the whole re-index, and long readers starve the writer.
2. **Fine-grained locking** of posting lists: complex, hard to prove correct, and slows every query.
3. **Copy-on-write snapshots:** build a new immutable index off to the side and atomically swap the pointer readers use.

## Decision

We will keep the current index in a `std::shared_ptr<const IndexSnapshot>`.
- A search copies the pointer under a mutex held only for the copy, then runs lock-free. Its copy keeps the snapshot alive, so `string_view`s can't dangle.
- A re-index copies the previous snapshot, applies the changes to the copy, and publishes it by swapping the pointer. The old snapshot is freed outside the lock when its last reader finishes.
- File contents and symbol vectors are `shared_ptr<const …>`, so unchanged files are shared between snapshots, not duplicated.
- One re-index runs at a time (`reindex_mu_`). `POST /api/reindex` runs it on a background thread and answers `already_running` if one is in progress.

## Consequences

**Positive**
- Searches are never blocked by indexing, and readers see a consistent snapshot.
- The model is easy to reason about: published data is immutable.

**Negative / trade-offs**
- Each re-index copies the posting-list map: O(index size) time and a temporary second copy of the postings (about 3.9 MB for nlohmann/json).
- Peak memory during a re-index is roughly the old postings plus the new ones.

## Verification

`IngestPipelineTest.PreviousSnapshotIsNotModified`, `SearchService.ReindexPicksUpChangesAndOldSnapshotsStayValid`, `SearchService.BackgroundReindexWhileSearching`, under ASan/UBSan in CI.
