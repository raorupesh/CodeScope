# ADR-0001: Use a trigram inverted index for candidate selection

| | |
|---|---|
| **Status** | Accepted |
| **Decided** | 2026-11-13, in PR #1 |
| **Recorded** | 2026-12-19 |
| **Deciders** | Rupeshwar Rao |
| **Requirements** | BR-01, FR-IDX-05, FR-SRCH-01 to 03, NFR-PERF-01 |

## Context

Users search for arbitrary **substrings** of code: `ttpReq` must find `HttpRequest`, and `->size()` must work even though it isn't a word. A brute-force scan (`grep`) costs O(repository size) for every query, about 300 ms on a 14 MB repository on the reference laptop, which misses the interactive target (p95 ≤ 50 ms).

## Options considered

1. **Brute-force scan** on every query: no index, simple, but linear per query.
2. **Word (token) index**, as in a search engine: small and fast, but can't answer substrings inside identifiers or across punctuation.
3. **Suffix array / FM-index**: exact substring search in O(m log n), but costly to build and update incrementally, and several times the source size in memory.
4. **N-gram inverted index with verification**: index every n-byte window, intersect posting lists to get candidates, verify the candidates exactly.

## Decision

We will index the **distinct, ASCII-lowercased 3-byte windows (trigrams)** of every file. A query's trigram posting lists are intersected to produce candidate files, and each candidate is then **verified** with Boyer–Moore–Horspool. Queries under 3 bytes fall back to a full scan and report `used_index: false`. This is the approach described in Russ Cox's *Regular Expression Matching with a Trigram Index* and used by Google Code Search and Zoekt.

- n = 3: bigrams appear in almost every file, so they don't narrow anything down. With 4-grams there are many more distinct keys and a larger index, while trigrams are already selective for typical queries. Trigrams fit in a `uint32_t` (at most 2^24 keys).
- One case-folded index serves both case-sensitive and case-insensitive search: case is enforced during verification.

## Consequences

**Positive**
- Query cost scales with the candidates, not the repository: p50 2.41 ms vs `grep` 309 ms on nlohmann/json.
- Incremental updates are simple: add or remove one document's ids.
- The same candidate step can later pre-filter regex queries (ADR-0012).

**Negative / trade-offs**
- False positives (`abcd xcde` has every trigram of `abcde`) make verification mandatory, so file contents must be available (ADR-0005).
- 1–2 character queries can't use the index.
- Case folding is ASCII only.

## Verification

`Tokenizer.*`, `TrigramIndexTest.*`, `QueryEngineTest.VerificationRejectsFalsePositives`, `QueryEngineTest.ShortQueryFallsBackToFullScan`; README benchmarks.
