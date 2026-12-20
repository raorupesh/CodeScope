# Flowcharts: CodeScope

| | |
|---|---|
| **Document ID** | CS-FLOW-001 |
| **Version** | 1.0 |
| **Status** | Baselined |
| **Product release** | 0.1.0 |
| **Last updated** | 2026-12-19 |
| **Related documents** | [HLD](HLD.md) · [LLD](LLD.md) · [Sequence & state diagrams](sequence-diagrams.md) |

Process flowcharts for every major path through CodeScope. Each chart names the function that implements it, so you can read the chart and the code side by side. GitHub renders these Mermaid diagrams directly.

**Legend:** rounded = start/stop · rectangle = step · diamond = decision · cylinder = data store · hexagon = rejection / error outcome.

| # | Flow | Implementation |
|---|---|---|
| [F1](#f1-server-startup) | Server startup | `cmd_serve`, `SearchService::initialize` |
| [F2](#f2-ingest-pipeline-per-file-decision) | Ingest pipeline: per-file decision | `IngestPipeline::run` |
| [F3](#f3-query-execution) | Query execution | `QueryEngine::search` |
| [F4](#f4-posting-list-intersection) | Posting-list intersection | `TrigramIndex::candidates` |
| [F5](#f5-http-request-processing) | HTTP request processing | `HttpServer` pre-routing + handlers |
| [F6](#f6-file-path-validation) | File path validation | `normalize_repo_path`, `SearchService::file` |
| [F7](#f7-definition-extraction-heuristic) | Definition extraction heuristic | `extract_symbols` |
| [F8](#f8-index-load-and-validation) | Index load and validation | `IndexSerializer::load` |
| [F9](#f9-atomic-index-save) | Atomic index save | `IndexSerializer::save` |
| [F10](#f10-background-re-index-request) | Background re-index request | `SearchService::reindex_async` |
| [F11](#f11-web-ui-search-as-you-type) | Web UI: search as you type | `web/app.js` |
| [F12](#f12-web-ui-go-to-definition) | Web UI: go to definition | `web/file.js` |
| [F13](#f13-cli-command-dispatch) | CLI command dispatch | `main`, `parse_args` |
| [F14](#f14-contribution-and-release-workflow) | Contribution and release workflow | GitHub, [ci.yml](../../.github/workflows/ci.yml) |

---

## F1. Server startup

```mermaid
flowchart TD
    S(["codescope serve REPO [options]"]) --> P["Parse arguments"]
    P --> PV{"Arguments valid?"}
    PV -- "no" --> U{{"Print error + usage<br/>exit 2"}}
    PV -- "yes" --> W{"Web UI directory<br/>exists?"}
    W -- "no" --> WE{{"Error: web UI not found<br/>exit 1"}}
    W -- "yes" --> R["Create FilesystemSource(repo)<br/>canonicalize the root"]
    R --> IF{"index file configured<br/>and exists?"}
    IF -- "no" --> RI
    IF -- "yes" --> L["IndexSerializer::load"]
    L --> LV{"Valid?<br/>(see F8)"}
    LV -- "yes" --> PUB1["Publish the loaded snapshot<br/>loaded_from_disk = true"]
    LV -- "no" --> ERR["set_error: ignored saved index;<br/>rebuilding"]
    PUB1 --> RI["reindex(): run the ingest pipeline (F2)"]
    ERR --> RI
    RI --> PUB2["Publish the new snapshot"]
    PUB2 --> CH{"Anything indexed or removed,<br/>or no index file yet?"}
    CH -- "yes" --> SV["Save atomically (F9)"]
    CH -- "no" --> B
    SV --> B["Build the allowed-host list:<br/>localhost, 127.0.0.1, [::1],<br/>bound host, --allow-host"]
    B --> BD{"bind(host, port)<br/>succeeded?"}
    BD -- "no" --> BE{{"cannot listen on host:port<br/>exit 1"}}
    BD -- "yes" --> LS(["Listening on http://host:port<br/>serve until stopped"])
```

## F2. Ingest pipeline: per-file decision

Runs on a **copy** of the previous snapshot, which is never changed.

```mermaid
flowchart TD
    S(["run(previous)"]) --> C["snap = copy of previous (or empty)<br/>reset stats; take the binary memo"]
    C --> LST["source.list(ignored_dirs)<br/>ignored directories are not entered"]
    LST --> NX{"Next file?"}
    NX -- "none left" --> DEL["Every live doc not seen in this run<br/>→ remove (tombstone), removed++"]
    DEL --> CMP["index.compact()<br/>shrink_to_fit()<br/>symbols.rebuild()"]
    CMP --> E(["Return the new snapshot + stats"])

    NX -- "entry" --> SZ{"Listed size larger than<br/>max_file_bytes?"}
    SZ -- "yes" --> TL["too_large++<br/>drop the existing doc"] --> NX
    SZ -- "no" --> EX{"Already indexed?"}

    EX -- "no" --> BM{"In the binary memo with the<br/>same mtime and size?"}
    BM -- "yes" --> SB["binary++ (not read)<br/>keep in memo"] --> NX
    BM -- "no" --> RD

    EX -- "yes" --> ST{"Same mtime<br/>and size?"}
    ST -- "no" --> RD
    ST -- "yes" --> HC{"Content in memory?"}
    HC -- "yes" --> UN["unchanged++"] --> NX
    HC -- "no: loaded from disk" --> RL["Read the file"]
    RL --> RLE{"Read OK and<br/>size still matches?"}
    RLE -- "read error" --> RE
    RLE -- "size differs" --> BIN
    RLE -- "yes" --> AT["Attach content + symbols<br/>without re-tokenizing<br/>unchanged++"] --> NX

    RD["Read the file"] --> RDE{"Read OK?"}
    RDE -- "no" --> RE["read_errors++<br/>drop the existing doc"] --> NX
    RDE -- "yes" --> SZ2{"Actual size larger than<br/>max_file_bytes?"}
    SZ2 -- "yes" --> TL
    SZ2 -- "no" --> BIN{"NUL byte in<br/>first 8 KiB?"}
    BIN -- "yes" --> BB["binary++, drop the existing doc,<br/>add to binary memo"] --> NX
    BIN -- "no" --> ADD["Drop the old version (if any)<br/>extract_symbols (C/C++)<br/>docs.add → new DocId<br/>index.add(id, content)<br/>indexed++"] --> NX
```

## F3. Query execution

```mermaid
flowchart TD
    S(["search(options)"]) --> Q{"Query empty or<br/>limit = 0?"}
    Q -- "yes" --> EMPTY(["Return an empty response"])
    Q -- "no" --> CAND["index.candidates(query) (F4)"]
    CAND --> SH{"Query under<br/>3 bytes?"}
    SH -- "yes" --> ALL["ids = every live doc<br/>used_index = false"]
    SH -- "no" --> IDS["ids = intersected candidates<br/>used_index = true"]
    ALL --> PREP
    IDS --> PREP["Normalize extensions<br/>Build BMH searchers:<br/>exact + ASCII-folded"]
    PREP --> NX{"Next candidate id?"}
    NX -- "none left" --> DONE
    NX -- "id" --> LIVE{"Doc live and<br/>content loaded?"}
    LIVE -- "no" --> NX
    LIVE -- "yes" --> PF{"Path prefix<br/>matches?"}
    PF -- "no" --> NX
    PF -- "yes" --> XF{"Extension<br/>allowed?"}
    XF -- "no" --> NX
    XF -- "yes" --> V["Verify: find every occurrence<br/>(case-sensitive → exact searcher,<br/>else folded searcher)"]
    V --> M{"Any match?"}
    M -- "no: trigram false positive" --> NX
    M -- "yes" --> COL["For each occurrence:<br/>count lines with memchr<br/>merge matches on the same line<br/>record byte ranges, strip \r<br/>add context (within the file)"]
    COL --> LIM{"Matching lines reached<br/>the limit?"}
    LIM -- "no" --> NX
    LIM -- "yes" --> TR["truncated = true"] --> DONE
    DONE(["Return results grouped by file<br/>+ totals, candidates, took_ms"])
```

## F4. Posting-list intersection

```mermaid
flowchart TD
    S(["candidates(query)"]) --> L{"Query length<br/>under 3?"}
    L -- "yes" --> NO(["nullopt: caller scans every doc"])
    L -- "no" --> T["Lowercase, take the distinct trigrams"]
    T --> LK["Look up the posting list<br/>of each trigram"]
    LK --> MS{"Any trigram<br/>missing?"}
    MS -- "yes" --> EMP(["Empty: nothing can match"])
    MS -- "no" --> SO["Sort the lists by size, ascending"]
    SO --> D["result = decode(shortest list)"]
    D --> NX{"Another list and<br/>result not empty?"}
    NX -- "yes" --> MG["Merge result with the next list,<br/>streamed from compressed bytes<br/>by a forward-only Reader<br/>(keep ids present in both)"]
    MG --> NX
    NX -- "no" --> TB["Drop tombstoned ids"]
    TB --> R(["Ascending candidate ids"])
```

## F5. HTTP request processing

```mermaid
flowchart TD
    S(["HTTP request"]) --> AH{"--allow-host *<br/>configured?"}
    AH -- "yes" --> OR
    AH -- "no" --> HH{"Host header present and<br/>its name in the allow-list?"}
    HH -- "no" --> R403H{{"403 host not allowed<br/>(DNS-rebinding defense)"}}
    HH -- "yes" --> OR{"POST with an<br/>Origin header?"}
    OR -- "no" --> RT
    OR -- "yes" --> OM{"Origin authority<br/>equals Host?"}
    OM -- "no" --> R403O{{"403 cross-origin<br/>request rejected"}}
    OM -- "yes" --> RT{"Route"}
    RT -- "GET /health" --> H["200 status ok"]
    RT -- "GET /api/search" --> SP{"q present, limit ≥ 1,<br/>context numeric?"}
    SP -- "no" --> R400{{"400 + message"}}
    SP -- "yes" --> SS["Clamp limit to 5000, context to 10<br/>service.search()"] --> J["200 JSON"]
    RT -- "GET /api/definition" --> DP{"symbol is 1–200 chars<br/>of A-Z a-z 0-9 _ : ~?"}
    DP -- "no" --> R400
    DP -- "yes" --> DS["service.definitions()"] --> J
    RT -- "GET /api/file" --> FP["F6: validate + look up"]
    RT -- "GET /api/stats" --> ST["service.stats()<br/>last_error redacted"] --> J
    RT -- "POST /api/reindex" --> BL{"Body larger than<br/>64 KiB?"}
    BL -- "yes" --> R413{{"413 payload too large"}}
    BL -- "no" --> RX["F10"] --> R202["202 started / already_running"]
    RT -- "other path" --> STAT["Static file from web/<br/>or 404"]
    SS -. "exception" .-> X{{"500 internal error<br/>details logged to stderr only"}}
    DS -. "exception" .-> X
    J --> HD(["Add security headers:<br/>CSP, nosniff, X-Frame-Options DENY,<br/>no-referrer, CORP same-origin"])
    H --> HD
    R202 --> HD
    STAT --> HD
```

## F6. File path validation

```mermaid
flowchart TD
    S(["GET /api/file?path=p"]) --> P{"p present?"}
    P -- "no" --> E1{{"400 missing path"}}
    P -- "yes" --> N1{"Empty or<br/>contains NUL?"}
    N1 -- "yes" --> INV{{"400 invalid path"}}
    N1 -- "no" --> N2{"Starts with / or backslash<br/>(absolute / UNC)?"}
    N2 -- "yes" --> INV
    N2 -- "no" --> N3{"Contains ':'<br/>(drive letter / ADS)?"}
    N3 -- "yes" --> INV
    N3 -- "no" --> SPL["Split on / and backslash"]
    SPL --> N4{"Any '..'<br/>component?"}
    N4 -- "yes" --> INV
    N4 -- "no" --> J["Drop empty and '.' components<br/>join with /"]
    J --> N5{"Anything left?"}
    N5 -- "no" --> INV
    N5 -- "yes" --> LK["Look up the normalized path<br/>in the current snapshot's DocStore"]
    LK --> F{"Indexed and<br/>content loaded?"}
    F -- "no" --> E404{{"404 file not indexed"}}
    F -- "yes" --> OK(["200 path, language, lines<br/>served from memory;<br/>the filesystem is never touched"])
```

## F7. Definition extraction heuristic

Simplified view of `extract_symbols`. The exact rules are in [DESIGN.md](../DESIGN.md#go-to-definition-cc).

```mermaid
flowchart TD
    S(["extract_symbols(path, content)"]) --> CPP{"C/C++ extension?"}
    CPP -- "no" --> NONE(["No symbols"])
    CPP -- "yes" --> NX{"Next line?"}
    NX -- "none left" --> OUT(["Return the symbols"])
    NX -- "line" --> CM["Strip // and /* */ comments<br/>(block state carried across lines)"]
    CM --> LONG{"Longer than<br/>400 chars?"}
    LONG -- "yes" --> NX
    LONG -- "no" --> DEF{"#define NAME?"}
    DEF -- "yes" --> MAC["macro"] --> NX
    DEF -- "no" --> AL{"using NAME = …<br/>or typedef … NAME;"}
    AL -- "yes" --> ALS["alias"] --> NX
    AL -- "no" --> TY{"class / struct / union /<br/>enum / namespace + name?<br/>(after skipping template, [[attr]],<br/>EXPORT_MACRO)"}
    TY -- "yes" --> TB{"Followed by { , : or final<br/>on this or the next line?"}
    TB -- "yes" --> TYP["type definition"] --> NX
    TB -- "no: e.g. class Foo;" --> NX
    TY -- "no" --> FN{"identifier( with a type-like prefix,<br/>a qualified name, or a type-only<br/>previous line, and not a keyword?"}
    FN -- "no" --> NX
    FN -- "yes" --> CL["Find the matching ')'<br/>within 8 lines"]
    CL --> AF{"Next token<br/>after ')'?"}
    AF -- "{ or constructor :" --> FUN["function definition"] --> NX
    AF -- "; or = 0 / default / delete" --> NX
```

## F8. Index load and validation

```mermaid
flowchart TD
    S(["load(file)"]) --> O{"File opens?"}
    O -- "no" --> RJ{{"Reject: reason recorded<br/>→ caller rebuilds"}}
    O -- "yes" --> MG{"Magic = CSIX?"}
    MG -- "no" --> RJ
    MG -- "yes" --> VR{"Version = 2?"}
    VR -- "no (e.g. v1)" --> RJ
    VR -- "yes" --> DC["Read doc_count"]
    DC --> DL{"For each doc:<br/>lengths within the remaining bytes,<br/>path unique?"}
    DL -- "no" --> RJ
    DL -- "yes" --> TC["Read trigram_count"]
    TC --> TL{"For each list:<br/>trigram below 2^24, byte_len in bounds,<br/>varints well formed, exactly doc_count ids,<br/>strictly increasing, all below the doc count?"}
    TL -- "no" --> RJ
    TL -- "yes" --> TR{"Trailing bytes?"}
    TR -- "yes" --> RJ
    TR -- "no" --> OK(["Snapshot without contents<br/>→ ingest fills them in<br/>without re-tokenizing"])
```

## F9. Atomic index save

```mermaid
flowchart TD
    S(["save(snapshot, index.bin)"]) --> RN["Collect live docs in id order<br/>build a dense, monotonic id map"]
    RN --> W["Write index.tmp:<br/>header, docs, posting lists<br/>(dense lists copied, others re-encoded)"]
    W --> FL{"Write + flush OK?"}
    FL -- "no" --> CL1["Delete index.tmp"] --> TH{{"Throw → the caller logs it;<br/>the in-memory index stays in service"}}
    FL -- "yes" --> MV["rename(index.tmp → index.bin)"]
    MV --> MO{"Rename OK?"}
    MO -- "no" --> CL1
    MO -- "yes" --> OK(["index.bin replaced atomically<br/>a crash at any point leaves the old file or the new one,<br/>never a mix"])
```

## F10. Background re-index request

```mermaid
flowchart TD
    S(["POST /api/reindex"]) --> LK["Lock worker_mu_"]
    LK --> CAS{"reindexing_ already true?<br/>(atomic exchange)"}
    CAS -- "yes" --> AR(["202 already_running"])
    CAS -- "no" --> J{"Previous worker<br/>thread joinable?"}
    J -- "yes" --> JN["join() (already finished)"] --> SP
    J -- "no" --> SP["Start the worker thread"]
    SP --> ST(["202 started"])
    SP -.-> WK["Worker: lock reindex_mu_<br/>run the pipeline on a copy (F2)<br/>publish (pointer swap)<br/>save if changed (F9)"]
    WK -.-> EX{"Exception?"}
    EX -. "yes" .-> SE["set_error (logged)"] -.-> CLR
    EX -. "no" .-> CLR["reindexing_ = false"]
```

## F11. Web UI: search as you type

```mermaid
flowchart TD
    S(["Input event: query, ext,<br/>path or case changed"]) --> DB["Restart the 200 ms debounce timer"]
    DB --> FIRE(["Timer fires"]) --> E{"Query empty?"}
    E -- "yes" --> ES["Show the empty state<br/>clear the results"]
    E -- "no" --> AB["Abort the in-flight request<br/>(AbortController)<br/>update the URL"]
    AB --> ID{"Query is a C/C++ identifier<br/>of 2+ characters?"}
    ID -- "yes" --> BOTH["Fetch /api/search and<br/>/api/definition in parallel"]
    ID -- "no" --> ONE["Fetch /api/search"]
    BOTH --> RD
    ONE --> RD{"Response OK?"}
    RD -- "aborted" --> X(["Ignore: a newer search won"])
    RD -- "error" --> ER["Show the error message"]
    RD -- "ok" --> RN["Render the definitions panel (if any)<br/>render files → lines with<br/>syntax highlighting + match marks<br/>show count + took_ms"]
    RN --> TR{"truncated and<br/>limit below 5000?"}
    TR -- "yes" --> MORE["Show 'Show more results'<br/>(limit += 200)"]
    TR -- "no" --> DONE(["Idle"])
    MORE --> DONE
```

## F12. Web UI: go to definition

```mermaid
flowchart TD
    S(["Double-click in the file viewer"]) --> SEL["Read the selected word"]
    SEL --> SY{"CS.isSymbol(word)?"}
    SY -- "no" --> N(["Do nothing"])
    SY -- "yes" --> REQ["GET /api/definition?symbol=word"]
    REQ --> OK{"Request OK?"}
    OK -- "no" --> PE["Popover: lookup failed"]
    OK -- "yes" --> CNT{"How many<br/>definitions?"}
    CNT -- "exactly 1, not the current line" --> NAV(["Navigate to file.html?path=…#Lline"])
    CNT -- "0" --> P0["Popover: no definition found"]
    CNT -- "2 or more (or 1 that is<br/>the line already shown)" --> PL["Popover: list kind + path:line links"]
    PL --> CL{"Click a link,<br/>click outside, or Esc?"}
    CL -- "link" --> NAV
    CL -- "outside / Esc" --> HIDE(["Hide the popover"])
```

## F13. CLI command dispatch

```mermaid
flowchart TD
    S(["codescope argv"]) --> A{"Any argument?"}
    A -- "no" --> U2{{"Usage, exit 2"}}
    A -- "yes" --> H{"-h / --help or<br/>-v / --version?"}
    H -- "yes" --> H0(["Print, exit 0"])
    H -- "no" --> PA["parse_args (flags → SearchOptions,<br/>ServiceConfig, host, port, web, allow-host)"]
    PA --> PE{"UsageError?"}
    PE -- "yes" --> U2
    PE -- "no" --> CMD{"Command"}
    CMD -- "search" --> SR["Build the index (optional --index)<br/>search, print path:line:text<br/>summary on stderr"] --> M{"Any match?"}
    M -- "yes" --> E0(["exit 0"])
    M -- "no" --> E1(["exit 1"])
    CMD -- "def" --> DF["Build the index, look up definitions<br/>print path:line: [kind] text"] --> DM{"Any definition?"}
    DM -- "yes" --> E0
    DM -- "no" --> E1
    CMD -- "index" --> IXC{"--index FILE given?"}
    IXC -- "no" --> U2
    IXC -- "yes" --> IX["Load + update + save the index<br/>print ingest stats"] --> IE{"Error recorded<br/>(e.g. save failed)?"}
    IE -- "no" --> E0
    IE -- "yes" --> E1
    CMD -- "serve" --> SV["F1"]
    CMD -- "unknown" --> U2
    SR -. "runtime exception" .-> RX{{"Message, exit 1"}}
    DF -. "runtime exception" .-> RX
    IX -. "runtime exception" .-> RX
```

## F14. Contribution and release workflow

```mermaid
flowchart TD
    S(["Idea / issue / Dependabot alert"]) --> REQ["Update requirements<br/>(BRD / SRS) if behavior changes"]
    REQ --> DES{"Significant design<br/>decision?"}
    DES -- "yes" --> ADR["Write an ADR<br/>(docs/design/adr)"] --> BR
    DES -- "no" --> BR["Create a feature branch"]
    BR --> CODE["Implement + add tests<br/>(every requirement traced in the RTM)"]
    CODE --> LOC["Local: build, ctest,<br/>optional ASan build"]
    LOC --> PR["Open a pull request:<br/>summary + testing notes"]
    PR --> CI{"CI green?<br/>gcc · clang · ASan/UBSan ×2 · MSVC · Docker"}
    CI -- "no" --> FIX["Fix"] --> CODE
    CI -- "yes" --> REV{"Self-review against<br/>the SRS and the threat model"}
    REV -- "changes needed" --> FIX
    REV -- "approved" --> MRG["Squash-merge to main"]
    MRG --> DOC["Update README benchmarks,<br/>RTM and roadmap if needed"]
    DOC --> E(["Done"])
```
