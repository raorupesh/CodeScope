# Low-Level Design (LLD): CodeScope

| | |
|---|---|
| **Document ID** | CS-LLD-001 |
| **Version** | 1.0 |
| **Status** | Baselined |
| **Product release** | 0.1.0 |
| **Owner** | Rupeshwar Rao (Maintainer) |
| **Last updated** | 2026-12-19 |
| **Parent document** | [HLD](HLD.md) |
| **Related documents** | [Flowcharts](flowcharts.md) · [Sequence & state diagrams](sequence-diagrams.md) · [Design notes](../DESIGN.md) · [SRS](../requirements/SRS.md) |

---

## 1. Source layout

| Path | Contents |
|---|---|
| [include/codescope/](../../include/codescope) | One public header per component |
| [src/](../../src) | Implementations; `main.cpp` (CLI); `http_server.cpp` (HTTP layer) |
| [web/](../../web) | `index.html` + `app.js` (search page), `file.html` + `file.js` (viewer), `common.js` (shared helpers, highlighting), `style.css` |
| [tests/](../../tests) | GoogleTest suites, one per component; `fixtures/sample_repo` |
| [bench/](../../bench) | `codescope_bench`, query set, grep baseline script |

| Header | Implementation | Main types |
|---|---|---|
| `types.hpp` | — | `DocId`, `Trigram`, `SearchOptions`, `LineMatch`, `FileResult`, `SearchResponse` |
| `tokenizer.hpp` | `tokenizer.cpp` | `trigrams()`, `make_trigram()` |
| `trigram_index.hpp` | `trigram_index.cpp` | `PostingList`, `PostingList::Reader`, `TrigramIndex` |
| `doc_store.hpp` | `doc_store.cpp` | `Document`, `DocStore` |
| `symbols.hpp` | `symbols.cpp` | `Symbol`, `extract_symbols()`, `SymbolTable` |
| `snapshot.hpp` | — | `IndexSnapshot`, `IngestStats`, `FileStamp` |
| `file_source.hpp` | `file_source.cpp` | `IFileSource`, `FilesystemSource` |
| `ingest_pipeline.hpp` | `ingest_pipeline.cpp` | `IngestOptions`, `IngestPipeline` |
| `query_engine.hpp` | `query_engine.cpp` | `QueryEngine` |
| `serializer.hpp` | `serializer.cpp` | `IndexSerializer` |
| `search_service.hpp` | `search_service.cpp` | `SearchService`, `ServiceConfig`, `ServiceStats`, `FileView`, `Definition` |
| `http_server.hpp` | `http_server.cpp` | `HttpServer` (pImpl) |
| `path_utils.hpp` | `path_utils.cpp` | `normalize_repo_path()`, `to_utf8()`, `extension_of()`, `language_of()` |
| `version.hpp` | `version.cpp` | `version()` |

## 2. Class diagram

```mermaid
classDiagram
    direction LR

    class IFileSource {
        <<interface>>
        +list(skip_dirs) Listing
        +read(path) string
    }
    class FilesystemSource {
        -root_ : path
        +list(skip_dirs) Listing
        +read(path) string
        -contains(full) bool
    }
    IFileSource <|.. FilesystemSource

    class PostingList {
        -bytes_ : vector~uint8~
        -count_ : uint32
        -last_ : DocId
        +from_ids(ids)$ PostingList
        +from_bytes(bytes, count, id_limit)$ optional~PostingList~
        +push_back(id)
        +decode() vector~DocId~
    }
    class TrigramIndex {
        -postings_ : unordered_map~Trigram, PostingList~
        -removed_ : unordered_set~DocId~
        +add(doc, content)
        +remove(doc)
        +compact()
        +candidates(query) optional~vector~DocId~~
    }
    TrigramIndex "1" *-- "many" PostingList

    class Document {
        +path : string
        +mtime : int64
        +size : uint64
        +content : shared_ptr~const string~
        +symbols : shared_ptr~const vector~Symbol~~
        +removed : bool
    }
    class DocStore {
        -docs_ : vector~Document~
        -by_path_ : unordered_map~string, DocId~
        +add(doc) DocId
        +remove(id)
        +get(id) Document*
        +find(path) optional~DocId~
        +live_ids() vector~DocId~
    }
    DocStore "1" *-- "many" Document

    class Symbol {
        +name : string
        +qualified : string
        +kind : string
        +line : uint32
    }
    class SymbolTable {
        -by_name_ : unordered_map~string, vector~Location~~
        +rebuild(docs)
        +find(name, docs) vector~Location~
    }
    Document o-- Symbol

    class IndexSnapshot {
        +docs : DocStore
        +index : TrigramIndex
        +symbols : SymbolTable
        +stats : IngestStats
        +binary_files : map~string, FileStamp~
    }
    IndexSnapshot *-- DocStore
    IndexSnapshot *-- TrigramIndex
    IndexSnapshot *-- SymbolTable

    class IngestPipeline {
        -source_ : const IFileSource&
        -options_ : IngestOptions
        +run(previous) shared_ptr~IndexSnapshot~
        +looks_binary(content)$ bool
    }
    IngestPipeline --> IFileSource
    IngestPipeline ..> IndexSnapshot : creates

    class QueryEngine {
        -index_ : const TrigramIndex&
        -docs_ : const DocStore&
        +search(options) SearchResponse
    }
    QueryEngine --> TrigramIndex
    QueryEngine --> DocStore

    class IndexSerializer {
        +kVersion = 2$
        +save(snapshot, file)$
        +load(file, error)$ shared_ptr~IndexSnapshot~
    }
    IndexSerializer ..> IndexSnapshot

    class SearchService {
        -source_ : unique_ptr~IFileSource~
        -snapshot_ : shared_ptr~const IndexSnapshot~
        -snapshot_mu_ : mutex
        -reindex_mu_ : mutex
        -worker_ : thread
        -reindexing_ : atomic~bool~
        +initialize() IngestStats
        +reindex() IngestStats
        +reindex_async() bool
        +search(options) SearchResponse
        +file(path) optional~FileView~
        +definitions(symbol, limit) vector~Definition~
        +stats() ServiceStats
    }
    SearchService --> IFileSource
    SearchService --> IndexSnapshot
    SearchService ..> IngestPipeline
    SearchService ..> QueryEngine
    SearchService ..> IndexSerializer

    class HttpServer {
        -impl_ : unique_ptr~Impl~
        +bind(host, port) int
        +serve() bool
        +stop()
    }
    HttpServer --> SearchService
```

## 3. Component specifications

### 3.1 Tokenizer

| | |
|---|---|
| **Signature** | `std::vector<Trigram> trigrams(std::string_view content)` |
| **Behavior** | ASCII-lowercase each byte, slide a 3-byte window, pack `(b0<<16)\|(b1<<8)\|b2`, sort, de-duplicate. Bytes ≥ 0x80 are kept as they are. |
| **Complexity** | O(n log n) for n bytes (the sort dominates) |
| **Edge cases** | Fewer than 3 bytes → empty |
| **Tests** | `Tokenizer.*` |

### 3.2 PostingList and TrigramIndex

**Encoding**: the first id as a LEB128 varint, then each gap `id[i] - id[i-1]` as a varint. `count_` and `last_` are cached so that `push_back` is O(1).

| Operation | Algorithm | Complexity |
|---|---|---|
| `add(doc, content)` | `trigrams(content)`, then for each trigram: `push_back(doc)` if `doc > back()`, else decode, insert and re-encode | O(T) amortized for T distinct trigrams |
| `remove(doc)` | Insert into the `removed_` tombstone set | O(1) |
| `compact()` | For each list containing tombstoned ids: decode, filter, re-encode; drop empty lists; clear `removed_` | O(Σ\|list\|) |
| `candidates(q)` | `q` < 3 bytes → `nullopt`. Otherwise look up every trigram of `q`; any missing → `{}`. Sort the lists by `size()`, decode the shortest, then for each further list merge with a forward-only `Reader`; drop tombstoned ids. | O(Σ\|list\|), dominated by the smallest lists |
| `from_bytes` | Validate varints (≤ 5 bytes, no overflow), exactly `count` ids, strictly increasing, all `< id_limit`, all bytes consumed | O(bytes) |

### 3.3 DocStore

- `docs_` is a vector indexed by `DocId`, so ids grow monotonically and are never reused within a snapshot.
- `by_path_` maps live paths to ids. `add()` removes any live document with the same path first.
- `remove(id)` sets `removed = true`, drops the path mapping, and releases the content and symbols.
- `content` and `symbols` are `shared_ptr<const …>`, so copying a `DocStore` (the per-re-index snapshot copy) shares them.

### 3.4 IngestPipeline::run(previous)

Flowchart: [flowcharts.md F2](flowcharts.md#f2-ingest-pipeline-per-file-decision). Summary:

1. `snap = copy(*previous)` (or empty); reset the statistics; move out the previous binary-file memo.
2. `listing = source.list(ignored_dirs)`.
3. For each entry, in UTF-8 path order:
   - `size > max_file_bytes` → skipped (too large); drop the existing document.
   - Not indexed, and the memo says it is an unchanged binary → skipped (binary), without reading.
   - Indexed with the same mtime and size:
     - content present → **unchanged**;
     - content absent (loaded from disk) → read, then attach content and symbols without tokenizing → **unchanged**. A size mismatch after reading falls through to re-indexing.
   - Otherwise read it (an error → `read_errors`, drop), re-check the size, check for binary (memo it, drop), then drop the old version and `add` a new document → **indexed**.
4. Live documents not seen in this run → **removed**.
5. `index.compact()`, `shrink_to_fit()`, `symbols.rebuild(docs)`, record `elapsed_ms`.

**Guarantee:** `*previous` is never modified (`IngestPipelineTest.PreviousSnapshotIsNotModified`).

### 3.5 QueryEngine::search(options)

Flowchart: [flowcharts.md F3](flowcharts.md#f3-query-execution).

1. Return an empty response if `query` is empty or `max_results == 0`.
2. `ids = index.candidates(query)`, or every live id with `used_index = false`.
3. Normalize the extensions (lowercase, leading `.`).
4. Build two Boyer–Moore–Horspool searchers: exact, and ASCII-folded (custom hash and equality).
5. For each candidate in ascending id order: skip it if removed or without content → path-prefix filter → extension filter → verify with `collect_matches` (bounded by the remaining limit).
6. `collect_matches`: find each occurrence, count newlines with `memchr` since the previous match, merge matches on the same line, attach `before`/`after` context (stopping at file boundaries), strip a trailing `\r`, and record byte ranges clamped to the line.
7. Stop when the limit is reached and set `truncated`.

### 3.6 extract_symbols(path, content)

Heuristic rules: [DESIGN.md: Go to definition](../DESIGN.md#go-to-definition-cc). Flowchart: [flowcharts.md F7](flowcharts.md#f7-definition-extraction-heuristic).

| Kind | Detection | Rejected look-alikes |
|---|---|---|
| `class` `struct` `union` `enum` `namespace` | Keyword + name, followed by `{`, `:` or `final` on the same or the next line; skips `template<…>`, `[[attr]]` and ALL_CAPS export macros | `class Foo;`, `friend class X;`, elaborated type specifiers |
| `function` | Identifier before the first `(` with a type-like prefix, a qualified name (`A::A(`), or a type-only previous line; after the matching `)` (≤ 8 lines later) comes `{` or `:` | Calls, `if`/`for`/`while`/`return`/`sizeof`, declarations ending in `;`, `= 0`, `= default`, `= delete` |
| `macro` | `#define NAME` | — |
| `alias` | `using NAME =`, `typedef … NAME;` | `using namespace` |

Comments are stripped first, with block-comment state carried across lines. Lines over 400 characters are skipped.

### 3.7 SymbolTable

- `rebuild(docs)`: for each live document, for each symbol, `by_name_[name].push_back({doc, i})`. O(definitions).
- `find("a::b")`: look up `b`. If any candidate's `qualified` ends with `a::b`, return those; otherwise return all of them.
- `SearchService::definitions` sorts by `kind_rank` (types 0, alias/namespace 1, function 2, macro 3), then by path and line; it truncates to `limit` (50) and adds the trimmed source line (≤ 300 characters).

### 3.8 FilesystemSource

- `list()`: `recursive_directory_iterator` with `skip_permission_denied`. On a directory whose name is in `skip_dirs`, it calls `disable_recursion_pending()` and counts it. Only regular files are kept (symlinks are not followed). Paths are made relative and sorted by their UTF-8 form.
- `read(p)`: refuses the path if `symlink_status(full)` is a symlink, or if `weakly_canonical(full)` is not under `canonical(root)`; otherwise reads it in binary mode. Throws on any I/O error.

### 3.9 SearchService

| Method | Locks | Notes |
|---|---|---|
| `snapshot()` | `snapshot_mu_` (pointer copy only) | Returns `shared_ptr<const IndexSnapshot>` |
| `search` / `file` / `definitions` / `stats` | None beyond `snapshot()` | Each keeps its snapshot alive for the duration of the call |
| `reindex()` | `reindex_mu_` for the whole run | Pipeline → `publish` → save if anything changed or the file is missing |
| `reindex_async()` | `worker_mu_`; `reindexing_` CAS | Returns `false` if a run is already going; joins the previous worker thread before starting |
| `publish(next)` | `snapshot_mu_` for the swap | The old snapshot is released after the lock is dropped |
| `initialize()` | — | `load()` if the file exists; on failure `set_error()`; then `reindex()` |

### 3.10 HttpServer

- **Pre-routing filter** (every request): Host allow-list → Origin check for POST → continue. See [flowcharts.md F5](flowcharts.md#f5-http-request-processing).
- **Allowed hosts:** `localhost`, `127.0.0.1`, `[::1]`, the bound host, plus `--allow-host` entries. A `*` entry disables the check. Host names are compared case-insensitively, without the port.
- **Default headers** (every response): see FR-SEC-05.
- **Exception handler:** logs `path: what()` to stderr and returns `500 {"error":"internal error"}`.
- **Static files:** `set_mount_point("/", web_root)` if the directory exists.

## 4. Data design

### 4.1 In-memory model

```mermaid
erDiagram
    INDEX_SNAPSHOT ||--|| DOC_STORE : contains
    INDEX_SNAPSHOT ||--|| TRIGRAM_INDEX : contains
    INDEX_SNAPSHOT ||--|| SYMBOL_TABLE : contains
    INDEX_SNAPSHOT ||--o{ BINARY_FILE_MEMO : remembers
    DOC_STORE ||--o{ DOCUMENT : "slots by DocId"
    DOCUMENT ||--o| CONTENT : "shared_ptr (shared across snapshots)"
    DOCUMENT ||--o{ SYMBOL : "shared_ptr vector"
    TRIGRAM_INDEX ||--o{ POSTING_LIST : "trigram key"
    POSTING_LIST }o--o{ DOCUMENT : "lists DocIds of"
    SYMBOL_TABLE ||--o{ LOCATION : "name key"
    LOCATION }o--|| SYMBOL : "points to (doc, index)"

    DOCUMENT {
        uint32 doc_id PK
        string path UK
        int64 mtime
        uint64 size
        bool removed
    }
    POSTING_LIST {
        uint32 trigram PK
        uint32 count
        uint32 last
        bytes delta_varint
    }
    SYMBOL {
        string name
        string qualified
        string kind
        uint32 line
    }
    BINARY_FILE_MEMO {
        string path PK
        int64 mtime
        uint64 size
    }
```

### 4.2 Key invariants

| # | Invariant | Enforced by |
|---|---|---|
| I-1 | Each posting list is strictly increasing | Monotonic `DocId`s; `push_back` precondition; `from_bytes` validation |
| I-2 | A published snapshot is never mutated | `shared_ptr<const IndexSnapshot>`; the pipeline works on a copy |
| I-3 | Tombstoned ids never appear in results | `candidates` filters `removed_`; `DocStore::get` returns `nullptr`; `compact()` purges |
| I-4 | Paths in the index are repository-relative with `/` separators and valid UTF-8 | `to_utf8`, sorted listing |
| I-5 | At most one live document per path | `DocStore::add` removes the previous one first |

### 4.3 On-disk index format (v2)

All integers are little-endian. Written by `IndexSerializer::save`; read by `IndexSerializer::load`.

| Offset / field | Type | Description |
|---|---|---|
| `magic` | 4 bytes | `"CSIX"` |
| `version` | u32 | `2` (delta + varint posting lists). Version 1 is rejected, which triggers a rebuild. |
| `doc_count` | u32 | Number of documents (dense ids `0 … doc_count-1`) |
| *per document* | | repeated `doc_count` times |
| ↳ `path_len` | u32 | Path length in bytes |
| ↳ `path` | bytes | UTF-8 repository path (must be unique) |
| ↳ `mtime` | i64 | Modification time (opaque; compared for equality only) |
| ↳ `size` | u64 | File size in bytes |
| `trigram_count` | u32 | Number of posting lists |
| *per trigram* | | repeated `trigram_count` times |
| ↳ `trigram` | u32 | Must be < 2^24 |
| ↳ `doc_count` | u32 | Number of ids in the list |
| ↳ `byte_len` | u32 | Length of the encoded list |
| ↳ `bytes` | bytes | Delta + LEB128 varint ids, validated by `PostingList::from_bytes` |

**Save:** tombstones are dropped and ids renumbered densely (monotonically, so lists stay sorted; lists that are already dense are copied as they are). The data is written to a temporary file next to the target (extension replaced by `.tmp`, so `index.bin` → `index.tmp`), flushed, then renamed over the target.
**Load:** any check failure, or trailing bytes, returns `nullptr` with a reason string. The caller rebuilds the index.

## 5. REST API contract

Base URL: `http://127.0.0.1:8080`. All responses are `application/json; charset=utf-8` unless they are static files. All responses carry the security headers from FR-SEC-05.

### 5.1 Common error model

| Status | When | Body |
|---|---|---|
| 400 | A parameter is missing or invalid | `{"error": "<what is wrong and what is expected>"}` |
| 403 | `Host` not allowed, or cross-origin POST | `{"error": "host not allowed; …"}` / `{"error": "cross-origin request rejected"}` |
| 404 | File not indexed (unknown routes get cpp-httplib's default 404) | `{"error": "file not indexed"}` |
| 413 | Request body > 64 KiB | — |
| 500 | Unhandled exception | `{"error": "internal error"}` (details only in the server log) |

### 5.2 `GET /api/search`

| Parameter | Type | Default | Constraints |
|---|---|---|---|
| `q` | string | — | Required, non-empty |
| `case` | bool | `0` | `1`, `true`, `yes` and `on` mean true |
| `ext` | comma list | any | Items trimmed; case- and dot-normalized |
| `path` | string | any | Repository path prefix; `\` is converted to `/` |
| `limit` | integer | 200 | 1 … ∞, clamped to 5000; 0 or non-numeric → 400 |
| `context` | integer | 1 | 0 … ∞, clamped to 10; non-numeric → 400 |

Response `200`:

```json
{
  "query": "HttpRequest",
  "case_sensitive": false,
  "took_ms": 0.21,
  "total_files": 1,
  "total_matches": 1,
  "truncated": false,
  "used_index": true,
  "candidates": 2,
  "results": [
    {
      "path": "src/net/client.cpp",
      "matches": [
        {
          "line_number": 2,
          "line": "HttpRequest req{url};",
          "ranges": [[0, 11]],
          "before": ["#include \"http.hpp\""],
          "after": ["req.send();"]
        }
      ]
    }
  ]
}
```

### 5.3 `GET /api/definition`

| Parameter | Constraints |
|---|---|
| `symbol` | 1–200 characters from `[A-Za-z0-9_:~]`; otherwise 400 |

Response `200`: `{"symbol": "HttpRequest", "definitions": [{"path": "include/net/http_request.hpp", "line": 7, "kind": "class", "name": "HttpRequest", "text": "class HttpRequest {"}]}`. The list is empty when nothing is found (still 200).

### 5.4 `GET /api/file`

| Parameter | Constraints |
|---|---|
| `path` | Required; normalized by `normalize_repo_path`. 400 if missing or invalid; 404 if not indexed |

Response `200`: `{"path": "src/a.cpp", "language": "cpp", "lines": ["…", "…"]}`

### 5.5 `GET /api/stats`

Response `200`: `{"docs", "trigrams", "index_bytes", "content_bytes", "symbols", "last_index_ms", "files_seen", "indexed", "unchanged", "removed", "read_errors", "skipped": {"binary", "too_large", "ignored"}, "reindexing", "loaded_from_disk", "generation", "last_error"}`. `last_error` is either `""` or `"see the server log"`.

### 5.6 `POST /api/reindex`

No body. Response `202`: `{"status": "started"}` or `{"status": "already_running"}`.

### 5.7 `GET /health`

Response `200`: `{"status": "ok"}`

## 6. Configuration reference

| CLI flag | Applies to | Maps to | Default |
|---|---|---|---|
| `--case` | search | `SearchOptions::case_sensitive` | off |
| `--ext LIST` | search | `SearchOptions::extensions` | any |
| `--path PREFIX` | search | `SearchOptions::path_prefix` | any |
| `--limit N` | search | `SearchOptions::max_results` | 200 |
| `--context N` | search | `SearchOptions::context_lines` | 0 (CLI) / 1 (API) |
| `--index FILE` | all | `ServiceConfig::index_file` | `index.bin` for `serve`; none otherwise |
| `--no-index-file` | all | `index_file = nullopt` | — |
| `--ignore LIST` | all | `IngestOptions::ignored_dirs` | `.git,.hg,.svn,node_modules,build,third_party` |
| `--max-file-bytes N` | all | `IngestOptions::max_file_bytes` | 1048576 |
| `--host HOST` | serve | `HttpServer::bind` | `127.0.0.1` |
| `--port N` | serve | `HttpServer::bind` (0 = any free port) | 8080 |
| `--web DIR` | serve | Static root | Built-in `CODESCOPE_DEFAULT_WEB_DIR` |
| `--allow-host LIST` | serve | Extra allowed `Host` names; `*` = any | none |

**Build options (CMake):** `CODESCOPE_BUILD_TESTS` (ON), `CODESCOPE_BUILD_BENCH` (ON), `CODESCOPE_SANITIZE` (OFF), `CODESCOPE_WERROR` (OFF; ON in CI).

## 7. Web UI design

| Module | Responsibility |
|---|---|
| `common.js` (`CS` namespace) | `getJSON` (fetch + error mapping), `el()` DOM builder (always `textContent`), `isSymbol()`, `fileUrl()`, `formatBytes()`, a token-based syntax highlighter |
| `app.js` | Search page: URL ↔ form state, 200 ms debounce, `AbortController` to cancel stale requests, parallel search and definition requests, rendering, keyboard navigation, *Show more*, re-index with polling every 500 ms |
| `file.js` | Viewer: loads `/api/file`, renders highlighted lines with anchors (`#L42`), highlights the target line on `hashchange`, double-click → `/api/definition` → navigate or popover |

The UI loads no third-party scripts, fonts or styles, so the CSP `default-src 'self'` is enforced without exceptions.

## 8. Error-handling strategy

| Layer | Strategy |
|---|---|
| File I/O during ingest | Catch per file → `read_errors`; never abort the run |
| Index load | Return `nullptr` + a reason → `set_error` → full rebuild |
| Index save | Catch → `set_error`; keep serving the new in-memory snapshot |
| Background re-index | Catch everything in the worker → `set_error`; clear `reindexing_` |
| HTTP handlers | Validation → 400/404; exceptions → 500 with a generic body; details on stderr |
| CLI | `UsageError` → message + usage, exit 2; `std::exception` → message, exit 1 |
