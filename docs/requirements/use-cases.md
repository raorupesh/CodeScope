# Use cases and user stories: CodeScope

| | |
|---|---|
| **Document ID** | CS-UC-001 |
| **Version** | 1.0 |
| **Status** | Baselined |
| **Last updated** | 2026-12-19 |
| **Related documents** | [BRD](BRD.md) · [SRS](SRS.md) · [Traceability matrix](traceability-matrix.md) |

The personas (Priya, Marco and Dana) are defined in the [BRD §4.1](BRD.md#41-personas).

## 1. Use case overview

```mermaid
flowchart LR
    Dev(["👤 Developer<br/>(Priya)"])
    Int(["👤 Integrator<br/>(Marco)"])
    Op(["👤 Operator<br/>(Dana)"])
    FS[("Repository<br/>filesystem")]

    subgraph CS["CodeScope"]
        UC1(["UC-01 Search the codebase"])
        UC2(["UC-02 Open a result in the file viewer"])
        UC3(["UC-03 Go to a definition"])
        UC4(["UC-04 Search and look up from the CLI"])
        UC5(["UC-05 Query through the REST API"])
        UC6(["UC-06 Refresh the index"])
        UC7(["UC-07 Start the server"])
        UC8(["UC-08 Deploy for a team with Docker"])
        UC9(["UC-09 Check index health"])
    end

    Dev --- UC1
    Dev --- UC2
    Dev --- UC3
    Dev --- UC6
    Dev --- UC4
    Int --- UC5
    Int --- UC4
    Op --- UC7
    Op --- UC8
    Op --- UC9
    UC2 -. "extends" .-> UC1
    UC3 -. "extends" .-> UC2
    UC8 -. "includes" .-> UC7
    UC7 -. "includes" .-> UC6
    UC6 --- FS
```

## 2. Use case specifications

### UC-01 Search the codebase

| | |
|---|---|
| **Primary actor** | Developer |
| **Goal** | Find every line containing a piece of text |
| **Preconditions** | The server is running and the initial index has been built |
| **Trigger** | The developer types in the search box |
| **Requirements** | FR-SRCH-01 to 09, FR-UI-01/02/03/07, NFR-PERF-01 |

**Main success scenario**
1. The developer types a query, for example `HttpRequest`.
2. 200 ms after the last keystroke, the UI calls `GET /api/search`.
3. The system looks up the query's trigrams, intersects the posting lists, and verifies each candidate.
4. The system returns matching lines grouped by file, with highlight ranges, context, counts and timing.
5. The UI renders the results with syntax highlighting and the matches highlighted.

**Alternative and exception flows**
- **3a. Query shorter than 3 bytes:** the system scans every file and reports `used_index: false`.
- **3b. A trigram of the query is in no file:** the system returns no results without verifying anything.
- **4a. More than `limit` matching lines:** the result is truncated and flagged; the UI offers *Show more results* (+200, up to 5000).
- **1a. The developer sets an extension, path or case filter:** the search re-runs with the filters applied.
- **2a. Empty query:** the UI shows the empty state and makes no request.

**Postconditions:** none; search is read-only.

### UC-02 Open a result in the file viewer

| | |
|---|---|
| **Primary actor** | Developer |
| **Preconditions** | UC-01 returned results |
| **Requirements** | FR-FILE-01 to 03, FR-UI-03/05/06 |

**Main success scenario**
1. The developer clicks a line number, or moves to the result with <kbd>↓</kbd> and presses <kbd>Enter</kbd>.
2. The file viewer calls `GET /api/file?path=…`.
3. The system normalizes the path, finds it in the current snapshot, and returns its lines and language.
4. The viewer renders the file, then scrolls to and highlights the target line.

**Exceptions**
- **3a. Invalid path** (`..`, absolute, drive letter): 400, and the viewer shows an error.
- **3b. File no longer indexed** (deleted, then re-indexed): 404, and the viewer shows "file not indexed".

### UC-03 Go to a definition

| | |
|---|---|
| **Primary actor** | Developer |
| **Requirements** | FR-DEF-01 to 06, FR-UI-04/05 |

**Main success scenario**
1. The developer double-clicks an identifier in the file viewer, or searches for an identifier on the search page.
2. The UI calls `GET /api/definition?symbol=…`.
3. The system looks the name up in the symbol table, preferring qualified matches, and orders the results types first.
4. If there is exactly one definition, the viewer navigates to it; if there are several, a popover lists them. On the search page, a definitions panel appears above the results.

**Exceptions**
- **3a. No definition is found:** the viewer shows "no definition found"; the search page shows no panel.
- **2a. The text selected is not an identifier:** no request is made (the UI checks), and the server also validates and returns 400.

### UC-04 Search and look up from the CLI

| | |
|---|---|
| **Primary actor** | Developer or integrator |
| **Requirements** | FR-CLI-01/02/05 |

**Main success scenario**
1. The user runs `codescope search <repo> <query> [--ext .cpp,.hpp] [--context 1]`.
2. The system indexes the repository in memory, or loads and updates it with `--index FILE`.
3. The system prints `path:line:text` lines, prints a summary on stderr, and exits 0.

**Alternatives**
- **3a. Nothing matched:** exit status 1, so the command can be used in shell conditionals.
- **1a. `codescope def <repo> <symbol>`:** prints `path:line: [kind] text` for each definition.
- **1b. Bad arguments:** the error message and the usage text are printed; exit status 2.

### UC-05 Query through the REST API

| | |
|---|---|
| **Primary actor** | Integrator (script, editor plugin, CI job) |
| **Requirements** | FR-API-01 to 08, FR-SEC-02/07 |

**Main success scenario**
1. The client sends `GET /api/search?q=…&ext=…&limit=…` to `127.0.0.1:8080`.
2. The system checks the `Host` header, validates the parameters, and runs the search.
3. The system returns `200` with the JSON contract from [LLD §5](../design/LLD.md#5-rest-api-contract).

**Exceptions**
- **2a. Missing `q`, or `limit = 0`:** 400 with a message naming the parameter.
- **2b. `Host` not allowed:** 403.
- **2c. Unexpected server error:** 500 `{"error":"internal error"}`; the details go to the server log.

### UC-06 Refresh the index

| | |
|---|---|
| **Primary actor** | Developer (UI button or `POST /api/reindex`) |
| **Requirements** | FR-IDX-06/07/09, FR-RIX-01 to 03, FR-PER-02, NFR-PERF-04 |

**Main success scenario**
1. The developer clicks **Re-index**.
2. The system returns `202 started` and runs the ingest pipeline on a background thread.
3. The pipeline lists files, skips the unchanged ones, re-reads and re-tokenizes only new or changed files, and removes deleted ones.
4. The system publishes the new snapshot atomically and saves it to disk if anything changed.
5. The UI polls `/api/stats` until `reindexing` is `false`, then re-runs the current search.

**Alternatives**
- **2a. A re-index is already running:** `202 already_running`; no second run starts.
- **3a. A file can't be read:** it is counted in `read_errors` and skipped.
- **4a. Saving fails** (for example, the disk is full): the new snapshot stays in use, the error is logged, and `/api/stats` reports that an error occurred.

**Invariant:** searches made during the re-index are served from the previous snapshot.

### UC-07 Start the server

| | |
|---|---|
| **Primary actor** | Operator |
| **Requirements** | FR-CLI-04, FR-PER-01/03/04, FR-SEC-01 |

**Main success scenario**
1. The operator runs `codescope serve <repo> [--port 8080] [--index index.bin]`.
2. If `index.bin` exists and passes validation, the system loads it.
3. The system runs an incremental re-index (UC-06 steps 3–4).
4. The system binds `127.0.0.1:8080` and prints the URL.

**Exceptions**
- **2a. The index is corrupt, truncated or an old version:** it is rejected, and the system rebuilds from scratch and records the reason.
- **4a. The port is in use:** "cannot listen on …"; exit status 1.
- **1a. The web directory is missing:** an error is printed; exit status 1.

### UC-08 Deploy for a team with Docker

| | |
|---|---|
| **Primary actor** | Operator (team lead) |
| **Requirements** | NFR-DEP-01/02, NFR-SEC-04, FR-SEC-02 |

**Main success scenario**
1. The operator builds the image: `docker build -t codescope .`.
2. The operator runs it with the repository mounted read-only at `/repo` and an index volume at `/data`, publishing the port on `127.0.0.1` only.
3. The operator puts an authenticating reverse proxy in front of it and adds the proxy's host name with `--allow-host`.
4. Team members use the web UI through the proxy.

**Exception**
- **4a. The proxy's host name was not allowed:** 403 "host not allowed"; the operator adds `--allow-host`.

### UC-09 Check index health

| | |
|---|---|
| **Primary actor** | Operator |
| **Requirements** | FR-API-01/05 |

**Main success scenario:** the operator or a monitor calls `GET /health` (liveness) and `GET /api/stats` (document, trigram and definition counts, memory, last-run statistics, re-index state, whether the index was loaded from disk).

## 3. User stories

Acceptance criteria are written in Given/When/Then form. The traceability matrix maps each story to its tests.

| ID | As a … | I want to … | So that … | Pri | Requirements |
|---|---|---|---|---|---|
| US-01 | developer | see matches while I type | I get answers without leaving my flow | M | FR-SRCH-01, FR-UI-01 |
| US-02 | developer | search case-sensitively when I need to | `Http` and `HTTP` can be told apart | M | FR-SRCH-01 |
| US-03 | developer | limit results to some file types or a directory | I only see relevant code | M | FR-SRCH-04 |
| US-04 | developer | see a few lines of context around each match | I can understand a hit without opening the file | M | FR-SRCH-06 |
| US-05 | developer | click a result and land on that line in the file | I can read the code around it | M | FR-FILE-01, FR-UI-03/05 |
| US-06 | C++ developer | find where a type, function or macro is defined | I can navigate unfamiliar code | S | FR-DEF-01 to 04 |
| US-07 | C++ developer | double-click a name in the viewer to jump to its definition | I can follow code the way I would in an IDE | S | FR-UI-05 |
| US-08 | keyboard user | search, move through results and open files without a mouse | I stay fast | S | FR-UI-06 |
| US-09 | developer | pick up my edits without restarting | the results match the code on disk | M | FR-IDX-06, FR-RIX-01 to 03 |
| US-10 | operator | restart the server without rebuilding the whole index | restarts are fast | M | FR-PER-01 to 05 |
| US-11 | integrator | query from a script and get structured JSON | I can build tools on top | M | FR-API-02 to 08 |
| US-12 | terminal user | grep-like output with meaningful exit codes | I can use it in shell pipelines | M | FR-CLI-01, 05 |
| US-13 | security-conscious user | be sure other websites can't read my code through my browser | running it locally is safe | M | FR-SEC-01 to 03, 05 |
| US-14 | operator | run it in a container as non-root with the code read-only | it fits our deployment standards | S | NFR-DEP-01, NFR-SEC-04 |
| US-15 | operator | see index size, health and last-run statistics | I can monitor it | S | FR-API-01, 05 |

### Acceptance criteria

**US-01 Search as you type**
```gherkin
Given the repository contains "HttpRequest req{url};" in src/net/client.cpp
When I type "httprequest" into the search box
Then within 200 ms of my last keystroke a search is sent
And src/net/client.cpp is listed with the line highlighted at bytes [0, 11)
And the match count and server time are shown
```

**US-02 Case-sensitive search**
```gherkin
Given files containing "HttpRequest" and "HTTPREQUEST"
When I search "HttpRequest" with case sensitivity on
Then only the line with "HttpRequest" is returned
```

**US-03 Filters**
```gherkin
Given matches in src/net/http.hpp and src/net/http.cpp
When I search with ext "hpp" (or ".hpp" or ".HPP")
Then only src/net/http.hpp is returned
When I search with path prefix "src/"
Then only files under src/ are returned
```

**US-04 Context**
```gherkin
Given a match on line 5 of a 6-line file
When I search with context 2
Then lines 3–4 are returned before it and line 6 after it
And no context crosses into another file
```

**US-05 Open at line**
```gherkin
Given a search result at src/a.cpp line 42
When I click line number 42
Then the file viewer opens src/a.cpp scrolled to line 42 with the line highlighted
When I request /api/file?path=../etc/passwd
Then I receive 400 "invalid path"
```

**US-06 Find definitions**
```gherkin
Given "class HttpRequest {" in http.hpp and "HttpRequest req;" in client.cpp
When I look up "HttpRequest"
Then exactly the class definition in http.hpp is returned with kind "class"
And the variable declaration in client.cpp is not returned
Given "class HttpRequest;" (a forward declaration)
Then it is not reported as a definition
```

**US-07 Double-click to definition**
```gherkin
Given the viewer shows a file that uses HttpRequest
When I double-click "HttpRequest"
Then I am taken to its single definition
Given the name has several definitions
Then a list of them is shown and Esc closes it
```

**US-09 Re-index without restart**
```gherkin
Given the server is running and a search for "newFunction" returns nothing
When I add newFunction to a file and click Re-index
Then the response is 202 "started"
And only the changed file is re-tokenized
And searches made while the re-index runs still succeed
And afterwards a search for "newFunction" finds it
And the Re-index button stays disabled until the run finishes
When a second POST /api/reindex arrives while a run is in progress
Then its response is 202 "already_running"
```

**US-10 Fast restart**
```gherkin
Given the server saved index.bin and was stopped
When I start it again with no file changes
Then the index is loaded from disk and no file is re-tokenized
Given index.bin is truncated or corrupt
When I start the server
Then the file is rejected, the index is rebuilt and the server starts normally
```

**US-12 CLI exit codes**
```gherkin
When I run "codescope search repo HttpRequest" and it matches
Then the output is "path:line:text" lines and the exit status is 0
When nothing matches
Then the exit status is 1
When I pass "--limit abc"
Then the error and the usage text are printed and the exit status is 2
```

**US-13 Safe by default**
```gherkin
Given the server runs with default options
Then it listens on 127.0.0.1 only
When a request arrives with "Host: evil.example"
Then it is rejected with 403
When a POST arrives with "Origin: https://evil.example"
Then it is rejected with 403
And every response carries CSP, nosniff, X-Frame-Options DENY and no-referrer headers
```

**US-14 Container**
```gherkin
When the image is started with the repository mounted read-only at /repo
Then the process runs as UID 10001 (not root)
And GET /health returns {"status":"ok"}
And a request with a foreign Host header returns 403
```
