# Sequence and state diagrams: CodeScope

| | |
|---|---|
| **Document ID** | CS-SEQ-001 |
| **Version** | 1.0 |
| **Status** | Baselined |
| **Product release** | 0.1.0 |
| **Last updated** | 2026-12-19 |
| **Related documents** | [HLD](HLD.md) · [LLD](LLD.md) · [Flowcharts](flowcharts.md) · [Use cases](../requirements/use-cases.md) |

## Sequence diagrams

| # | Scenario | Use case |
|---|---|---|
| [S1](#s1-search-from-the-web-ui) | Search from the web UI | UC-01 |
| [S2](#s2-background-re-index-while-searches-continue) | Background re-index while searches continue | UC-06 |
| [S3](#s3-server-startup-with-a-saved-index) | Server startup with a saved index | UC-07 |
| [S4](#s4-open-a-file-and-go-to-a-definition) | Open a file and go to a definition | UC-02, UC-03 |
| [S5](#s5-dns-rebinding-attack-is-blocked) | DNS-rebinding attack is blocked | US-13 |
| [S6](#s6-cli-search) | CLI search | UC-04 |

### S1. Search from the web UI

```mermaid
sequenceDiagram
    autonumber
    actor Dev as Developer
    participant UI as Web UI (app.js)
    participant HS as HttpServer
    participant SS as SearchService
    participant QE as QueryEngine
    participant TI as TrigramIndex
    participant DS as DocStore

    Dev->>UI: types "HttpRequest"
    Note over UI: 200 ms debounce,<br/>abort the previous request
    par search
        UI->>HS: GET /api/search?q=HttpRequest&limit=200
    and definitions (query is an identifier)
        UI->>HS: GET /api/definition?symbol=HttpRequest
    end
    HS->>HS: pre-routing: Host allowed? (Origin check is POST only)
    HS->>HS: validate q, limit, context
    HS->>SS: search(options)
    SS->>SS: lock snapshot_mu_, copy shared_ptr, unlock
    SS->>QE: QueryEngine(snap.index, snap.docs).search()
    QE->>TI: candidates("HttpRequest")
    TI->>TI: 9 trigrams → look up lists → sort by size<br/>→ intersect, streaming the compressed lists
    TI-->>QE: candidate ids [3, 17]
    loop each candidate
        QE->>DS: get(id) → path, content
        QE->>QE: prefix/extension filter → BMH verify<br/>→ line numbers, ranges, context
    end
    QE-->>SS: SearchResponse
    SS-->>HS: response (snapshot released)
    HS-->>UI: 200 JSON + security headers
    HS-->>UI: 200 {definitions: [...]}
    UI->>UI: render the definitions panel + highlighted results
    UI-->>Dev: results, "N matching lines in M files · x ms"
```

### S2. Background re-index while searches continue

```mermaid
sequenceDiagram
    autonumber
    actor Dev as Developer
    participant UI as Web UI
    participant HS as HttpServer
    participant SS as SearchService
    participant W as Worker thread
    participant IP as IngestPipeline
    participant FS as FilesystemSource
    participant SER as IndexSerializer

    Dev->>UI: clicks Re-index
    UI->>HS: POST /api/reindex
    HS->>HS: Host + Origin checks, body ≤ 64 KiB
    HS->>SS: reindex_async()
    SS->>SS: reindexing_.exchange(true) was false
    SS->>W: start thread
    SS-->>HS: true
    HS-->>UI: 202 {"status":"started"}

    W->>SS: reindex(): lock reindex_mu_
    W->>SS: snapshot() → old (generation N)
    W->>IP: run(old)
    IP->>IP: copy the old snapshot (contents shared)
    IP->>FS: list(ignored_dirs)
    FS-->>IP: entries (path, size, mtime)

    par Searches keep running on generation N
        UI->>HS: GET /api/search?q=foo
        HS->>SS: search()
        SS-->>HS: results from generation N
        HS-->>UI: 200
    and Ingest builds generation N+1
        loop changed or new files only
            IP->>FS: read(path)
            FS->>FS: symlink and containment re-check
            FS-->>IP: bytes
            IP->>IP: binary check → tokenize → add
        end
        IP->>IP: remove deleted, compact, rebuild symbols
    end

    IP-->>W: new snapshot
    W->>SS: publish(new): swap the pointer under the lock
    Note over SS: generation N+1 is live#59;<br/>N is freed when its last reader finishes
    W->>SER: save(new, index.bin) (if anything changed)
    SER-->>W: index.tmp written → renamed
    W->>SS: reindexing_ = false

    loop every 500 ms while reindexing
        UI->>HS: GET /api/stats
        HS-->>UI: {reindexing: true|false, ...}
    end
    UI->>HS: GET /api/search (re-run the current query)
    HS-->>UI: results from generation N+1
```

### S3. Server startup with a saved index

```mermaid
sequenceDiagram
    autonumber
    actor Op as Operator
    participant M as main (cmd_serve)
    participant SS as SearchService
    participant SER as IndexSerializer
    participant IP as IngestPipeline
    participant FS as FilesystemSource
    participant HS as HttpServer

    Op->>M: codescope serve ~/src/json --port 8080
    M->>M: parse args#59; check the web dir exists
    M->>SS: initialize()
    SS->>SER: load("index.bin")
    alt valid v2 file
        SER-->>SS: snapshot (no contents)
        SS->>SS: publish#59; loaded_from_disk = true
    else missing, corrupt, truncated or v1
        SER-->>SS: nullptr + reason
        SS->>SS: set_error("ignored saved index …#59; rebuilding")
    end
    SS->>IP: run(current)
    IP->>FS: list()
    loop each file
        alt same mtime and size, no content yet
            IP->>FS: read(path)
            IP->>IP: attach content + symbols<br/>(no tokenizing)
        else new or changed
            IP->>FS: read(path)
            IP->>IP: tokenize + extract symbols
        end
    end
    IP-->>SS: snapshot + stats
    SS->>SS: publish
    opt anything changed or no index file yet
        SS->>SER: save (atomic)
    end
    SS-->>M: IngestStats
    M-->>Op: "indexed X, unchanged Y, removed Z … in T ms"
    M->>HS: HttpServer(service, web, hosts)
    M->>HS: bind("127.0.0.1", 8080)
    HS-->>M: port 8080
    M-->>Op: "listening on http://127.0.0.1:8080"
    M->>HS: serve() (blocks)
```

### S4. Open a file and go to a definition

```mermaid
sequenceDiagram
    autonumber
    actor Dev as Developer
    participant V as File viewer (file.js)
    participant HS as HttpServer
    participant SS as SearchService
    participant ST as SymbolTable

    Dev->>V: clicks a result line → file.html?path=src/client.cpp#L42
    V->>HS: GET /api/file?path=src/client.cpp
    HS->>SS: file("src/client.cpp")
    SS->>SS: normalize_repo_path → look up in the snapshot's DocStore
    SS-->>HS: FileView {path, language, lines}
    HS-->>V: 200 JSON
    V->>V: render with syntax highlighting,<br/>scroll to and highlight L42

    Dev->>V: double-clicks "HttpRequest"
    V->>V: CS.isSymbol("HttpRequest") ✓
    V->>HS: GET /api/definition?symbol=HttpRequest
    HS->>HS: validate the symbol characters and length
    HS->>SS: definitions("HttpRequest", 50)
    SS->>ST: find("HttpRequest")
    ST-->>SS: locations (doc, index)
    SS->>SS: build Definitions, sort types first, trim
    SS-->>HS: [ {include/net/http_request.hpp, 7, class} ]
    HS-->>V: 200 JSON
    alt exactly one definition
        V->>V: navigate to file.html?path=include/net/http_request.hpp#L7
    else several
        V-->>Dev: popover listing kind + path:line
    else none
        V-->>Dev: popover "No definition found"
    end
```

### S5. DNS-rebinding attack is blocked

```mermaid
sequenceDiagram
    autonumber
    actor Victim as Developer's browser
    participant Evil as evil.example (attacker DNS + page)
    participant HS as CodeScope on 127.0.0.1:8080

    Victim->>Evil: visits http://evil.example:8080
    Evil-->>Victim: page with a script
    Note over Evil: DNS for evil.example is rebound<br/>to 127.0.0.1 (short TTL)
    Victim->>HS: GET /api/file?path=src/secret.cpp<br/>Host: evil.example:8080
    HS->>HS: pre-routing: host_name("evil.example:8080") = "evil.example"<br/>not in {localhost, 127.0.0.1, [::1], --allow-host}
    HS-->>Victim: 403 {"error":"host not allowed#59; …"}
    Note over Victim,HS: Same-origin policy: the script can only<br/>read responses from "evil.example", and<br/>CodeScope refuses to serve that name.

    Victim->>HS: POST /api/reindex (cross-site form)<br/>Host: 127.0.0.1:8080, Origin: https://evil.example
    HS->>HS: Origin authority ≠ Host
    HS-->>Victim: 403 {"error":"cross-origin request rejected"}
```

### S6. CLI search

```mermaid
sequenceDiagram
    autonumber
    actor U as Terminal user
    participant M as main (cmd_search)
    participant SS as SearchService
    participant QE as QueryEngine

    U->>M: codescope search ./repo HttpRequest --ext .hpp --context 1
    M->>M: parse_args → SearchOptions
    M->>SS: initialize() (in-memory index, or --index FILE)
    SS-->>M: IngestStats
    M->>SS: search(options)
    SS->>QE: search
    QE-->>SS: SearchResponse
    SS-->>M: response
    M-->>U: stdout: path-N-before / path:N:line / path-N-after / --
    M-->>U: stderr: "K matching lines in F files#59; search x ms, C candidate files#59; index y ms"
    alt total_matches > 0
        M-->>U: exit 0
    else none
        M-->>U: exit 1
    end
```

## State diagrams

### T1. Search service: re-index lifecycle

```mermaid
stateDiagram-v2
    [*] --> Empty: SearchService constructed<br/>(empty snapshot)
    Empty --> Loading: initialize() and index file exists
    Empty --> Indexing: initialize() and no index file
    Loading --> Indexing: load OK (publish) / load failed (set_error)
    Indexing --> Saving: changed, or no index file yet
    Indexing --> Serving: nothing changed
    Saving --> Serving: saved / save failed (set_error)
    Serving --> BackgroundIndexing: POST /api/reindex<br/>(reindexing_ = true)
    BackgroundIndexing --> BackgroundIndexing: POST /api/reindex → already_running
    BackgroundIndexing --> Serving: published (+ saved)<br/>reindexing_ = false
    BackgroundIndexing --> Serving: exception → set_error<br/>reindexing_ = false
    Serving --> [*]: process stops

    note right of BackgroundIndexing
        Searches are served from the
        previous snapshot the whole time
    end note
```

### T2. Document lifecycle within the index

```mermaid
stateDiagram-v2
    [*] --> Listed: file found by the walk
    Listed --> Skipped: too large / binary / read error
    Listed --> Live: read + tokenized<br/>(new DocId)
    Skipped --> Listed: next re-index<br/>(binaries only if mtime or size changed)
    Live --> Live: unchanged (mtime + size equal)
    Live --> Tombstoned: deleted, changed, became binary or too large,<br/>or now inside an ignored directory
    Tombstoned --> Live: changed file re-added<br/>under a NEW DocId
    Tombstoned --> Purged: compact() at the end of the run
    Purged --> [*]
    Live --> Persisted: save() (ids renumbered densely)
    Persisted --> Live: load() + content re-read<br/>without tokenizing
```

### T3. Index file (`index.bin`) lifecycle

```mermaid
stateDiagram-v2
    [*] --> Absent
    Absent --> Writing: first save
    Writing --> Valid: rename(index.tmp → index.bin)
    Writing --> Absent: write or rename failed<br/>(tmp deleted)
    Valid --> Writing: save after a run that changed something
    Valid --> Loaded: startup, validation passed
    Valid --> Rejected: startup, validation failed<br/>(corrupt / truncated / v1)
    Rejected --> Writing: rebuild, then save
    Loaded --> Valid: process keeps running
```

### T4. Web UI search page

```mermaid
stateDiagram-v2
    [*] --> EmptyState: page load, no query
    EmptyState --> Debouncing: input
    Debouncing --> Debouncing: input (timer restarts)
    Debouncing --> EmptyState: timer fires, query empty
    Debouncing --> Searching: timer fires, query non-empty
    Searching --> Debouncing: input (in-flight request aborted)
    Searching --> Results: 200
    Searching --> Error: HTTP or network error
    Results --> Searching: "Show more" (limit += 200)<br/>or case toggled
    Results --> Debouncing: input
    Results --> Reindexing: Re-index clicked
    Reindexing --> Searching: stats.reindexing = false<br/>(current query re-run)
    Error --> Debouncing: input
```
