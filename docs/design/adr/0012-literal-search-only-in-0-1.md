# ADR-0012: Ship literal search only in 0.1; defer regex to RE2 with trigram pre-filtering

| | |
|---|---|
| **Status** | Accepted |
| **Decided** | 2026-11-13, in PR #1 (scope of milestones M1–M6) |
| **Recorded** | 2026-12-19 |
| **Deciders** | Rupeshwar Rao |
| **Requirements** | BR-01, BR-11 (Won't, this release), SRS §6 |

## Context

Regex search is valuable, but doing it well needs two things: extracting the required trigrams from a regex (so the index still narrows the search), and a linear-time regex engine (to avoid ReDoS from user-supplied patterns). `std::regex` backtracks and is slow.

## Options considered

1. **Offer `std::regex` over every file**: easy, but slow, and vulnerable to catastrophic backtracking.
2. **Offer regex now with RE2**: a correct engine, but a dependency and the trigram-extraction work in the first release.
3. **Literal search first**; add regex later with RE2 and trigram pre-filtering.

## Decision

We will ship **literal substring search only** in 0.1.0, with the case-insensitive and case-sensitive modes, the extension and path filters, and context. Regex is on the roadmap: parse with RE2, compute the trigram query (AND/OR of required literals), reuse `TrigramIndex::candidates`, then verify the candidates with RE2.

## Consequences

**Positive**
- A smaller, faster, fully tested first release; no ReDoS surface.
- The `QueryEngine` candidate → verify structure already fits regex.

**Negative / trade-offs**
- Users who need patterns fall back to `grep` for now.

## Verification

Scope recorded in the BRD (§5.2) and the SRS (§6); README roadmap.
