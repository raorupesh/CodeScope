# ADR-0008: Find C/C++ definitions with a line-based heuristic, not a parser

| | |
|---|---|
| **Status** | Accepted |
| **Decided** | 2026-11-14, in PR #3 |
| **Recorded** | 2026-12-19 |
| **Deciders** | Rupeshwar Rao |
| **Requirements** | BR-03, BR-08, FR-DEF-01 to 06 |

## Context

"Where is this defined?" is the most common navigation question in C/C++ code. Accurate answers need preprocessing, include paths and template instantiation, which in turn need a working build and a compile database. That contradicts "index any checkout with one command" (BR-08).

## Options considered

1. **libclang / clangd index**: accurate, but needs `compile_commands.json` and a big dependency, and is slow to index.
2. **ctags (universal-ctags)**: good coverage, but an external process and binary dependency.
3. **tree-sitter grammar**: a real parse tree without a build, but a C dependency plus grammar maintenance.
4. **A line-based heuristic** in about 500 lines of C++, run while the file is indexed.

## Decision

We will implement `extract_symbols()` as a heuristic: strip comments, then recognize type definitions (followed by `{`, `:` or `final`), function definitions (the identifier before `(`, with the matching `)` followed by `{` or a constructor `:`), `#define`s and aliases. It explicitly rejects forward declarations, prototypes, calls and control flow. Lookup prefers qualified matches and falls back to the bare name. The UI and the docs present it as a heuristic.

## Consequences

**Positive**
- No dependencies and no build integration; works on any checkout.
- Fast: it runs during ingest, and definitions are shared between snapshots.

**Negative / trade-offs**
- Unusual formatting (macros that generate definitions, multi-line templates over 8 lines) can be missed.
- Names inside `namespace x { }` are stored unqualified, so `x::name` falls back to every `name`.
- C/C++ only.

**Follow-ups**
- Track namespace scope; consider tree-sitter if more languages are needed.

## Verification

`Symbols.*` (8 tests, including the look-alikes that must be ignored), `SymbolTable.FindsByNameAndQualifiedSuffix`, `HttpApiTest.DefinitionFindsCppSymbols`; CI `codescope def` smoke step.
