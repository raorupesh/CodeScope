# Test cases: CodeScope system and web UI

| | |
|---|---|
| **Document ID** | CS-TC-001 |
| **Version** | 1.0 |
| **Status** | Baselined |
| **Product release** | 0.1.0 |
| **Owner** | Rupeshwar Rao (Maintainer / QA) |
| **Last updated** | 2026-12-20 |
| **Related documents** | [Test plan](test-plan.md) · [Test report 0.1.0](test-report-0.1.0.md) · [SRS](../requirements/SRS.md) · [Use cases](../requirements/use-cases.md) |

---

## 1. Scope

This document specifies the test cases that run **against a running product** and are not part of the GoogleTest suite: 17 system cases (TC-SYS) and 15 web UI cases (TC-UI). The 101 automated unit, component and API tests are specified by their code in [tests/](../../tests) and mapped to requirements in the [RTM](../requirements/traceability-matrix.md#3-tests--requirements-backward-trace).

The **Last result** column records the 0.1.0 release cycle on 2026-12-20; details and evidence are in the [test report](test-report-0.1.0.md).

### 1.1 Common setup

```sh
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release
./build/codescope serve . --port 8765 --no-index-file      # serve this repository
B=http://127.0.0.1:8765
```

All TC-SYS cases use `curl` against `$B`. TC-UI cases use a Chromium-based browser at `$B/`; they can be run by hand or driven by a script (the 0.1.0 cycle used headless Chrome driven by Puppeteer).

## 2. System test cases (TC-SYS)

| ID | Title | Steps | Expected result | Requirements | Last result |
|---|---|---|---|---|---|
| TC-SYS-01 | Liveness | `curl -i $B/health` | `200`, body `{"status":"ok"}` | FR-API-01 | Pass |
| TC-SYS-02 | Index statistics | `curl $B/api/stats` | `200`; JSON has `docs`, `trigrams`, `symbols`, `index_bytes`, `last_index_ms`, `skipped{binary,too_large,ignored}`, `reindexing:false`, `last_error:""` | FR-API-05, FR-IDX-09 | Pass |
| TC-SYS-03 | Literal search | `curl "$B/api/search?q=TrigramIndex&limit=3"` | `200`; `results` grouped by `path`; each match has `line_number`, `line`, `ranges`, `before`, `after`; `used_index:true` | FR-API-02, FR-SRCH-01/07/08 | Pass |
| TC-SYS-04 | Short query falls back to a scan | `curl "$B/api/search?q=ab&limit=1"` | `200`; `used_index:false` | FR-SRCH-03 | Pass |
| TC-SYS-05 | Definition lookup | `curl "$B/api/definition?symbol=TrigramIndex"` | `200`; one definition, `kind:"class"`, `path:"include/codescope/trigram_index.hpp"`, `line:83` | FR-API-03, FR-DEF-01/03 | Pass |
| TC-SYS-06 | DNS rebinding blocked | `curl -H 'Host: evil.example' $B/api/stats` | `403` | FR-SEC-02, threat T-01 | Pass |
| TC-SYS-07 | Cross-origin POST blocked | `curl -X POST -H 'Origin: http://evil.example' $B/api/reindex` | `403` | FR-SEC-03, threat T-07 | Pass |
| TC-SYS-08 | Same-origin re-index | `curl -X POST -H "Origin: $B" $B/api/reindex` | `202 {"status":"started"}` (or `already_running`) | FR-API-06, FR-RIX-03 | Pass |
| TC-SYS-09 | Path traversal rejected | `curl "$B/api/file?path=../secret.txt"` | `400 {"error":"invalid path"}` | FR-FILE-03 | Pass |
| TC-SYS-10 | Absolute path rejected | `curl "$B/api/file?path=C:/Windows/win.ini"` | `400 {"error":"invalid path"}` | FR-FILE-02/03 | Pass |
| TC-SYS-11 | Unknown file | `curl "$B/api/file?path=nope.cpp"` | `404 {"error":"file not indexed"}` | FR-API-04 | Pass |
| TC-SYS-12 | Invalid symbol | `curl "$B/api/definition?symbol=a%3Bb"` | `400` with a message naming `symbol` and the expected form | FR-SEC-08, NFR-USE-02 | Pass |
| TC-SYS-13 | Missing query | `curl "$B/api/search"` | `400 {"error":"missing or empty query parameter 'q'"}` | FR-API-02, NFR-USE-02 | Pass |
| TC-SYS-14 | Invalid limit | `curl "$B/api/search?q=abc&limit=x"` | `400 {"error":"'limit' must be a positive integer"}` | FR-API-02, NFR-USE-02 | Pass |
| TC-SYS-15 | Oversized body | POST 70,000 bytes to `/api/reindex` with a same-origin `Origin` | `413` | FR-SEC-04, FR-API-07 | Pass |
| TC-SYS-16 | Security headers | `curl -D - -o /dev/null $B/` | `Content-Security-Policy` with `default-src 'self'` and `frame-ancestors 'none'`; `X-Content-Type-Options: nosniff`; `X-Frame-Options: DENY`; `Referrer-Policy: no-referrer` | FR-SEC-05 | Pass |
| TC-SYS-17 | CLI exit codes and version | `codescope search tests/fixtures/sample_repo HttpRequest --ext .hpp`; the same with a query that matches nothing; `codescope search` with no arguments; `codescope --version` | Exit codes `0`, `1`, `2`; version prints `codescope 0.1.0` | FR-CLI-01/05 | Pass |

## 3. Web UI test cases (TC-UI)

Precondition for all: the server from §1.1 is running and the browser is at `$B/`.

| ID | Title | Steps | Expected result | Requirements | Last result |
|---|---|---|---|---|---|
| TC-UI-01 | Search as you type | Type `IndexSerializer` in the search box | Results appear without pressing Enter; status shows "N matching lines in M files · T ms"; the URL gains `?q=IndexSerializer` | FR-UI-01, US-01 | Pass |
| TC-UI-02 | Match case | Type `indexserializer`; then tick **Match case** | Matches appear when unticked; with it ticked the "No matches" hint appears | FR-UI-02, FR-SRCH-01, US-02 | Pass |
| TC-UI-03 | Extension filter | Enter `.hpp` in **Extensions**, search `snapshot` | Every result file ends in `.hpp` | FR-UI-02, FR-SRCH-04, US-03 | Pass |
| TC-UI-04 | Path prefix filter | Enter `src/` in **Path prefix**, search `snapshot` | Every result file starts with `src/` | FR-UI-02, FR-SRCH-04, US-03 | Pass |
| TC-UI-05 | Definitions panel | Search `SearchService` | A "Definition of SearchService" panel lists `include/codescope/search_service.hpp:56` as a class | FR-UI-04, US-06 | Pass |
| TC-UI-06 | Keyboard navigation and open | Click outside the box; press <kbd>/</kbd>, <kbd>↓</kbd>, <kbd>↓</kbd>, <kbd>Enter</kbd> | <kbd>/</kbd> focuses the search box; arrows move focus through matching lines; Enter opens the file viewer at that line with the row highlighted | FR-UI-05/06, NFR-USE-01, US-05, US-08 | Pass |
| TC-UI-07 | Esc returns to search | With a result focused, press <kbd>Esc</kbd> | Focus returns to the search box | FR-UI-06 | Pass |
| TC-UI-08 | Go to definition by double-click | Open `include/codescope/snapshot.hpp`; double-click `DocStore` on line 34 | The viewer navigates to `include/codescope/doc_store.hpp#L28` | FR-UI-05, UC-03, US-07 | Pass |
| TC-UI-09 | Back to search keeps the query | Open the viewer from a search for `IndexSnapshot` | "← back to search" links to `./?q=IndexSnapshot` | FR-UI-05 | Pass |
| TC-UI-10 | Show more results | Search `the`; click **Show more results** | The list grows from 200 to 400 matching lines | FR-UI-07, FR-SRCH-05 | Pass |
| TC-UI-11 | Re-index button | Click **Re-index** | The button disables while running, then re-enables; the header shows file count, size, definitions and index time | FR-UI-08, US-09 | Pass |
| TC-UI-12 | Code containing HTML is shown as text | Search `<title>` | Matching lines show the literal text `<title>`; no element is created from server text | FR-SEC-09, threat model (XSS) | Pass |
| TC-UI-13 | Short query notice | Search `ab` | Results appear and the status says "query under 3 characters: scanned every file" | FR-SRCH-03, NFR-USE-03 | Pass |
| TC-UI-14 | Empty state | Search `zzqqxx_no_such_text` | A hint explains there are no matches and suggests what to change | NFR-USE-03 | Pass |
| TC-UI-15 | No script errors | Run TC-UI-01 to 14 with the console open | No JavaScript errors and no Content-Security-Policy violations | FR-SEC-05, FR-SEC-09 | Pass |

## 4. Coverage of the RTM gaps

The [RTM](../requirements/traceability-matrix.md#4-coverage-summary) lists requirements verified only by inspection or manual demonstration. These cases close or narrow those gaps for 0.1.0:

| RTM gap | Now verified by |
|---|---|
| FR-UI-01 to FR-UI-08 (web UI, manual only) | TC-UI-01 to TC-UI-11 |
| FR-CLI-01/05 exit codes not asserted | TC-SYS-17 |
| FR-SEC-09 `textContent` only (inspection) | TC-UI-12, TC-UI-15 |
| NFR-USE-01 keyboard-only flow | TC-UI-06, TC-UI-07 |

Automating TC-UI and TC-SYS-17 in CI remains a roadmap item, so these are still recorded as manual/scripted verification rather than CI coverage.
