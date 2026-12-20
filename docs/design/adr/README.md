# Architecture Decision Records

An ADR captures one significant design decision: its context, the options that were weighed, what was chosen and why, and the consequences. ADRs are immutable once accepted. A changed decision gets a new ADR that supersedes the old one.

The records below were written on 2026-12-19, when the 0.1.0 baseline was documented. Each one states the pull request in which the decision was actually made.

| ADR | Decision | Status | Decided in |
|---|---|---|---|
| [0001](0001-trigram-inverted-index.md) | Use a trigram inverted index for candidate selection | Accepted | PR #1 |
| [0002](0002-cpp20-single-binary.md) | Implement in C++20 as a single self-contained binary | Accepted | PR #1 |
| [0003](0003-immutable-snapshots-with-pointer-swap.md) | Publish immutable index snapshots by swapping a shared pointer | Accepted | PR #1 |
| [0004](0004-delta-varint-posting-lists.md) | Store posting lists as delta + LEB128 varint bytes | Accepted | PR #3 |
| [0005](0005-keep-file-contents-in-memory.md) | Keep file contents in memory for verification | Accepted (revisit for large repositories) | PR #1 |
| [0006](0006-custom-binary-index-format.md) | Persist the index in a custom, validated binary format with atomic replace | Accepted | PR #1, v2 in PR #3 |
| [0007](0007-cpp-httplib-and-nlohmann-json.md) | Use cpp-httplib and nlohmann/json, pinned by SHA-256 | Accepted | PR #1, pinning in PR #3 |
| [0008](0008-heuristic-cpp-definition-extractor.md) | Find C/C++ definitions with a line-based heuristic, not a parser | Accepted | PR #3 |
| [0009](0009-loopback-default-and-host-allow-list.md) | Secure by default with loopback binding and a Host allow-list; delegate authentication | Accepted | PR #1, PR #3 |
| [0010](0010-ifilesource-test-seam.md) | Access files only through an `IFileSource` interface | Accepted | PR #1 |
| [0011](0011-framework-free-web-ui.md) | Build the web UI with plain HTML, CSS and JavaScript | Accepted | PR #1 |
| [0012](0012-literal-search-only-in-0-1.md) | Ship literal search only in 0.1; defer regex to RE2 with trigram pre-filtering | Accepted | PR #1 |

## Writing a new ADR

1. Copy [template.md](template.md) to `NNNN-short-title.md`, using the next number.
2. Fill in the context with facts and measurements, at least two real options, the decision, and the consequences, both good and bad.
3. Submit it in the same pull request as the change it describes, and add it to this table.
4. To reverse a decision, write a new ADR and mark the old one `Superseded by ADR-NNNN`.
