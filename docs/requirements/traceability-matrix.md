# Requirements traceability matrix (RTM): CodeScope

| | |
|---|---|
| **Document ID** | CS-RTM-001 |
| **Version** | 1.1 |
| **Status** | Baselined against release 0.1.0 (`main` @ `61fac3f`) |
| **Last updated** | 2026-12-20 |
| **Related documents** | [BRD](BRD.md) · [SRS](SRS.md) · [Use cases](use-cases.md) · [Test cases](../testing/test-cases.md) · [Test report 0.1.0](../testing/test-report-0.1.0.md) |
| **Changes in 1.1** | 2026-12-20: coverage gaps updated with the scripted web UI cases (TC-UI) and CLI exit-code case (TC-SYS-17) from the 0.1.0 test cycle |

This matrix links each requirement forward to the code that implements it, the automated tests that verify it, and the pull request that delivered it. It also links backward from tests to requirements. Test names are `Suite.Test` from [tests/](../../tests). CI checks refer to jobs in [ci.yml](../../.github/workflows/ci.yml).

```mermaid
flowchart LR
    BR["Business requirement<br/>BRD: BR-xx"] --> FR["Software requirement<br/>SRS: FR / NFR"]
    FR --> UC["Use case / user story<br/>UC-xx / US-xx"]
    FR --> D["Design<br/>HLD / LLD / ADR"]
    D --> C["Implementation<br/>src/, web/"]
    C --> T["Verification<br/>GoogleTest, CI job, benchmark"]
    C --> PR["Delivered in<br/>pull request"]
```

## 1. Business requirements → software requirements

| BR | Title | Software requirements | Use cases / stories | Status |
|---|---|---|---|---|
| BR-01 | Instant literal search | FR-IDX-01/04/05, FR-SRCH-01 to 09, FR-UI-01/02/06/07, NFR-PERF-01 | UC-01, US-01 to 04, US-08 | ✅ Verified |
| BR-02 | Hit → source at the line | FR-FILE-01 to 03, FR-SRCH-06/07, FR-UI-03/05 | UC-02, US-05 | ✅ Verified |
| BR-03 | C/C++ go to definition | FR-DEF-01 to 06, FR-API-03, FR-UI-04/05, FR-CLI-02 | UC-03, US-06/07 | ✅ Verified |
| BR-04 | Code stays on the host | C-01, NFR-SEC-01 | — | ✅ Inspected |
| BR-05 | Fresh index, no downtime | FR-IDX-06/07/09, FR-PER-01 to 06, FR-RIX-01 to 03, FR-API-06, FR-UI-08, NFR-PERF-04/05, NFR-REL-01/02 | UC-06/07, US-09/10 | ✅ Verified |
| BR-06 | UI, API and CLI | FR-API-01 to 09, FR-CLI-01 to 05, FR-UI-\* | UC-04/05, US-11/12 | ✅ Verified |
| BR-07 | Safe by default | FR-SEC-01 to 09, FR-FILE-02/03, FR-API-07, NFR-SEC-01 to 05 | US-13 | ✅ Verified |
| BR-08 | Easy build and deploy | FR-IDX-08, NFR-PORT-01/02, NFR-DEP-01/02 | UC-08, US-14 | ✅ Verified |
| BR-09 | Runs on a laptop | FR-IDX-02/03, FR-PER-05/06, NFR-PERF-02/03, NFR-CAP-01/02 | — | ✅ Measured |
| BR-10 | Maintainable and verified | NFR-MAINT-01 to 05, NFR-REL-04 | — | ✅ Verified in CI |

## 2. Software requirements → implementation → verification

### 2.1 Indexing

| Req | Implementation | Automated tests | Other verification | PR |
|---|---|---|---|---|
| FR-IDX-01 | `FilesystemSource::list` ([file_source.cpp](../../src/file_source.cpp)) | `FilesystemSource.ListsRegularFilesSortedAndRelative`, `FilesystemSource.IndexesTheFixtureRepository` | | #1 |
| FR-IDX-02 | `FilesystemSource::list` (`disable_recursion_pending`), `IngestOptions::ignored_dirs` | `FilesystemSource.PrunesIgnoredDirectoriesWithoutWalkingThem`, `IngestPipelineTest.IgnoredDirectoriesAreConfigurable` | | #3 |
| FR-IDX-03 | `IngestPipeline::run` ([ingest_pipeline.cpp](../../src/ingest_pipeline.cpp)) | `IngestPipelineTest.FullBuildFiltersAndIndexes` | | #1 |
| FR-IDX-04 | `IngestPipeline::looks_binary`, `IndexSnapshot::binary_files` | `IngestPipeline.BinaryDetectionLooksAtFirst8KB`, `IngestPipelineTest.FileThatBecomesBinaryIsRemoved`, `IngestPipelineTest.BinaryFileThatBecomesTextIsIndexed`, `IngestPipelineTest.DeletedBinaryIsForgotten` | | #1 |
| FR-IDX-05 | `trigrams()` ([tokenizer.cpp](../../src/tokenizer.cpp)), `TrigramIndex::add` ([trigram_index.cpp](../../src/trigram_index.cpp)) | `Tokenizer.*` (7 tests), `TrigramIndexTest.IntersectsPostingLists`, `TrigramIndexTest.CaseInsensitive`, `TrigramIndex.OutOfOrderAndRepeatedAddsStaySortedUnique` | | #1 |
| FR-IDX-06 | `IngestPipeline::run` (change detection on mtime and size) | `IngestPipelineTest.UnchangedFilesAreNotReread`, `IngestPipelineTest.ChangedMtimeIsReindexed`, `IngestPipelineTest.ChangedSizeWithSameMtimeIsReindexed`, `IngestPipelineTest.DeletedAndNewFiles`, `FilesystemSource.IncrementalReindexSeesEditsOnDisk` | | #1 |
| FR-IDX-07 | `IngestPipeline::run` (catch, `read_errors`) | `IngestPipelineTest.ReadErrorsAreCountedAndSkipped` | | #1 |
| FR-IDX-08 | `to_utf8()` ([path_utils.cpp](../../src/path_utils.cpp)) | `FilesystemSource.HandlesNonAsciiFileNames` | MSVC CI job | #3 |
| FR-IDX-09 | `IngestStats` ([snapshot.hpp](../../include/codescope/snapshot.hpp)) | `HttpApiTest.StatsAndReindex` | | #1 |

### 2.2 Search

| Req | Implementation | Automated tests | Other verification | PR |
|---|---|---|---|---|
| FR-SRCH-01 | `QueryEngine::search` ([query_engine.cpp](../../src/query_engine.cpp)) | `QueryEngineTest.CaseInsensitiveByDefault`, `QueryEngineTest.CaseSensitiveExcludesOtherCasing` | | #1 |
| FR-SRCH-02 | Boyer–Moore–Horspool verification | `QueryEngineTest.VerificationRejectsFalsePositives`, `TrigramIndexTest.CandidatesAreASupersetOfMatches` | | #1 |
| FR-SRCH-03 | `TrigramIndex::candidates` → `nullopt` | `QueryEngineTest.ShortQueryFallsBackToFullScan`, `QueryEngineTest.EmptyQueryReturnsNothing`, `TrigramIndexTest.ShortQueryCannotUseIndex` | | #1 |
| FR-SRCH-04 | Extension and prefix filters | `QueryEngineTest.ExtensionFilterNormalizesInput`, `QueryEngineTest.PathPrefixFilter` | | #1 |
| FR-SRCH-05 | `max_results`, `truncated`; `kMaxLimit` ([http_server.cpp](../../src/http_server.cpp)) | `QueryEngineTest.MaxResultsCapsMatchingLines`, `HttpApiTest.SearchValidatesParameters` | | #1 |
| FR-SRCH-06 | Context collection; `kMaxContext` | `QueryEngineTest.ContextLines`, `QueryEngineTest.ContextStopsAtFileBoundaries` | | #1 |
| FR-SRCH-07 | `LineMatch` ranges; line merging | `QueryEngineTest.RangesAreByteOffsetsWithinTheLine`, `QueryEngineTest.MultipleMatchesOnOneLineAreMerged`, `QueryEngineTest.CarriageReturnsAreStripped`, `QueryEngineTest.MatchAtEndOfFileWithoutNewline`, `HttpApiTest.SearchReturnsGroupedResults` | | #1 |
| FR-SRCH-08 | `SearchResponse` fields | `HttpApiTest.SearchReturnsGroupedResults` | | #1 |
| FR-SRCH-09 | Tombstones (`TrigramIndex::remove`) | `QueryEngineTest.RemovedDocumentsAreNotReturned`, `TrigramIndexTest.RemoveHidesDocumentImmediately`, `TrigramIndexTest.CompactPurgesRemovedIds` | | #1 |

### 2.3 Go to definition

| Req | Implementation | Automated tests | Other verification | PR |
|---|---|---|---|---|
| FR-DEF-01 | `extract_symbols` ([symbols.cpp](../../src/symbols.cpp)) | `Symbols.TypeDefinitions`, `Symbols.FunctionDefinitions`, `Symbols.MacrosAndAliases` | CI `codescope def` smoke step | #3 |
| FR-DEF-02 | Declaration and call filtering; comment stripping | `Symbols.ForwardDeclarationsAreNotDefinitions`, `Symbols.CallsAndControlFlowAreIgnored`, `Symbols.CommentsAreIgnored` | | #3 |
| FR-DEF-03 | Line counting | `Symbols.LineNumbersAreOneBased` | | #3 |
| FR-DEF-04 | `SymbolTable::find` | `SymbolTable.FindsByNameAndQualifiedSuffix`, `HttpApiTest.DefinitionFindsCppSymbols` | | #3 |
| FR-DEF-05 | `kind_rank`, sort, `limit` ([search_service.cpp](../../src/search_service.cpp)) | — | Code inspection | #3 |
| FR-DEF-06 | `is_cpp_path` | `Symbols.OnlyCppFiles` | | #3 |

### 2.4 Files, persistence, re-indexing

| Req | Implementation | Automated tests | Other verification | PR |
|---|---|---|---|---|
| FR-FILE-01 | `SearchService::file`, `language_of` | `SearchService.FileReturnsLines`, `HttpApiTest.FileReturnsLines`, `LanguageOf.CommonFiles` | | #1 |
| FR-FILE-02 | `SearchService::file` (served from the snapshot only) | `SearchService.FileRejectsTraversalAndUnknownPaths` | | #1 |
| FR-FILE-03 | `normalize_repo_path` ([path_utils.cpp](../../src/path_utils.cpp)) | `NormalizeRepoPath.AcceptsAndCleansRelativePaths`, `NormalizeRepoPath.RejectsPathTraversal`, `NormalizeRepoPath.RejectsAbsoluteAndOddPaths`, `HttpApiTest.FileRejectsPathTraversal`, `HttpApiTest.FileUnknownIs404` | | #1 |
| FR-PER-01 | `cmd_serve` ([main.cpp](../../src/main.cpp)), `ServiceConfig::index_file` | `SearchService.PersistsAndReloadsTheIndex` | Docker CI job (`/data/index.bin`) | #1 |
| FR-PER-02 | `IndexSerializer::save` (temp file + rename) | `SerializerTest.SaveOverwritesExistingIndex` | Code inspection | #1 |
| FR-PER-03 | `IndexSerializer::load`, `PostingList::from_bytes` | `SerializerTest.CorruptMagicIsRejected`, `SerializerTest.OtherVersionIsRejected`, `SerializerTest.TruncatedFileIsRejected`, `SerializerTest.TrailingGarbageIsRejected`, `SerializerTest.MissingFileIsRejected`, `SerializerTest.VersionOneFilesAreRejectedForRebuild`, `PostingList.FromBytesValidates` | | #1, #3 |
| FR-PER-04 | `SearchService::initialize` | `SearchService.PersistsAndReloadsTheIndex`, `SearchService.CorruptIndexFileFallsBackToRebuild` | | #1 |
| FR-PER-05 | Contents not serialized; reload without re-tokenizing | `SerializerTest.LoadedIndexIsCompletedWithoutRetokenizing` | | #1 |
| FR-PER-06 | Dense renumbering on save | `SerializerTest.RemovedDocumentsAreDroppedAndIdsRenumbered`, `SerializerTest.SaveThenLoadGivesTheSameIndex` | | #1 |
| FR-RIX-01 | `IngestPipeline::run(const IndexSnapshot*)`, `SearchService::publish` | `IngestPipelineTest.PreviousSnapshotIsNotModified` | | #1 |
| FR-RIX-02 | `shared_ptr<const IndexSnapshot>` held per search | `SearchService.ReindexPicksUpChangesAndOldSnapshotsStayValid`, `SearchService.BackgroundReindexWhileSearching` | ASan/UBSan CI jobs | #1 |
| FR-RIX-03 | `reindex_mu_`, `reindexing_` flag | `HttpApiTest.StatsAndReindex` | | #1 |

### 2.5 REST API, CLI and UI

| Req | Implementation | Automated tests | Other verification | PR |
|---|---|---|---|---|
| FR-API-01 | `GET /health` | `HttpApiTest.Health` | Docker CI job | #1 |
| FR-API-02 | `GET /api/search` | `HttpApiTest.SearchReturnsGroupedResults`, `HttpApiTest.SearchValidatesParameters` | Docker CI job | #1 |
| FR-API-03 | `GET /api/definition` | `HttpApiTest.DefinitionFindsCppSymbols`, `HttpApiTest.DefinitionValidatesSymbol` | | #3 |
| FR-API-04 | `GET /api/file` | `HttpApiTest.FileReturnsLines`, `HttpApiTest.FileRejectsPathTraversal`, `HttpApiTest.FileUnknownIs404` | | #1 |
| FR-API-05 | `GET /api/stats` | `HttpApiTest.StatsAndReindex` | | #1 |
| FR-API-06 | `POST /api/reindex` | `HttpApiTest.StatsAndReindex` | | #1 |
| FR-API-07 | `send_error`, exception handler | `HttpApiTest.SearchValidatesParameters`, `HttpApiTest.OversizedBodyIsRejected`, `HttpApiErrors.StatsDoNotExposeErrorDetails` | | #1, #3 |
| FR-API-08 | JSON `error_handler_t::replace` | `HttpApiTest.SearchSurvivesInvalidUtf8` | | #1 |
| FR-API-09 | `set_mount_point(web/)` | — | Docker CI job (`GET /`, `/favicon.ico`) | #1, #2 |
| FR-CLI-01 | `cmd_search` | — | CI "CLI smoke test" (gcc, clang) | #1 |
| FR-CLI-02 | `cmd_def` | — | CI "CLI smoke test" | #3 |
| FR-CLI-03 | `cmd_index` | — | Manual demonstration | #1 |
| FR-CLI-04 | `cmd_serve` | — | Docker CI job | #1 |
| FR-CLI-05 | `main`, `UsageError` | — (`Smoke.VersionIsSet` checks only the version string) | CI `codescope --version` | #1 |
| FR-UI-01 to 03 | [web/app.js](../../web/app.js), [web/common.js](../../web/common.js) | — | Manual demonstration | #1, #3 |
| FR-UI-04 to 07 | [web/app.js](../../web/app.js), [web/file.js](../../web/file.js) | — | Manual demonstration | #3 |
| FR-UI-08 | `reindex()` in [web/app.js](../../web/app.js) | — | Manual demonstration | #1 |

### 2.6 Security

| Req | Implementation | Automated tests | Other verification | PR |
|---|---|---|---|---|
| FR-SEC-01 | `Args::host = "127.0.0.1"` | — | Inspection; README | #1 |
| FR-SEC-02 | Pre-routing Host check | `HttpApiTest.ForeignHostHeaderIsRejected` | Docker CI job (`Host: evil.example` → 403) | #3 |
| FR-SEC-03 | Pre-routing Origin check for POST | `HttpApiTest.CrossOriginPostIsRejected` | | #3 |
| FR-SEC-04 | `set_payload_max_length(64 KiB)` | `HttpApiTest.OversizedBodyIsRejected` | | #3 |
| FR-SEC-05 | Default response headers | `HttpApiTest.SecurityHeadersAreSet` | | #3 |
| FR-SEC-06 | `FilesystemSource::read` containment | `FilesystemSource.RefusesFilesSwappedForSymlinks` (Linux CI; skipped on Windows without symlink rights) | | #3 |
| FR-SEC-07 | Logged `last_error`, generic 500 | `HttpApiErrors.StatsDoNotExposeErrorDetails` | | #3 |
| FR-SEC-08 | Symbol validation | `HttpApiTest.DefinitionValidatesSymbol` | | #3 |
| FR-SEC-09 | `textContent` / `CS.el` in [web/common.js](../../web/common.js) | — | Code inspection; CSP `default-src 'self'` | #1, #3 |

### 2.7 Non-functional requirements

| Req | Verification | Evidence | PR |
|---|---|---|---|
| NFR-PERF-01 | Benchmark (`codescope_bench`) | README: p50 2.41 ms, p95 7.76 ms (nlohmann/json) | #3 |
| NFR-PERF-02 | Benchmark | README: 1.2–2.2 s build | #3 |
| NFR-PERF-03 | Benchmark | README: 2.46 MB index for 14.4 MB source | #3 |
| NFR-PERF-04 | Test + inspection | `SearchService.BackgroundReindexWhileSearching` | #1 |
| NFR-PERF-05 | Test | `SerializerTest.LoadedIndexIsCompletedWithoutRetokenizing` | #1 |
| NFR-CAP-01 | Benchmark | README: 35.5 MB RSS | #3 |
| NFR-REL-01 | Inspection + test | `IndexSerializer::save` rename; `SerializerTest.SaveOverwritesExistingIndex` | #1 |
| NFR-REL-02 | Test | `SearchService.CorruptIndexFileFallsBackToRebuild` + 6 `SerializerTest` rejection tests | #1, #3 |
| NFR-REL-03 | Test | `IngestPipelineTest.ReadErrorsAreCountedAndSkipped`, `HttpApiTest.SearchSurvivesInvalidUtf8` | #1 |
| NFR-REL-04 | CI | `gcc-asan-ubsan`, `clang-asan-ubsan` jobs | #1 |
| NFR-PORT-01 | CI | `gcc`, `clang`, `msvc` jobs | #1 |
| NFR-PORT-02 | Test | `FilesystemSource.HandlesNonAsciiFileNames` | #3 |
| NFR-DEP-01 | CI | `docker` job | #1 |
| NFR-DEP-02 | Inspection | [.github/dependabot.yml](../../.github/dependabot.yml) | #6 |
| NFR-MAINT-03 | CI | `-DCODESCOPE_WERROR=ON` on gcc and clang | #1 |
| NFR-MAINT-04 | Inspection | `URL_HASH SHA256=` in [CMakeLists.txt](../../CMakeLists.txt); SHA-pinned actions | #3, #5 |
| NFR-MAINT-05 | Inspection | [docs/design/adr/](../design/adr/README.md) | #8 |
| NFR-SEC-04 | Inspection + CI | [Dockerfile](../../Dockerfile) `USER codescope` (UID 10001); CI mounts the repository `:ro` | #1 |
| NFR-SEC-05 | Inspection | [SECURITY.md](../../SECURITY.md) | #3 |

## 3. Tests → requirements (backward trace)

Every one of the 101 automated tests traces to at least one requirement.

| Test suite | Tests | Requirements covered |
|---|---:|---|
| `Smoke` | 3 | FR-SRCH-05/06 (option defaults), build version string |
| `Tokenizer` | 7 | FR-IDX-05 |
| `TrigramIndex` / `TrigramIndexTest` / `PostingList` | 11 | FR-IDX-05, FR-SRCH-02/03/09, FR-PER-03, NFR-PERF-03 |
| `QueryEngineTest` | 15 | FR-SRCH-01 to 09 |
| `Symbols` / `SymbolTable` | 9 | FR-DEF-01 to 06 |
| `IngestPipeline` / `IngestPipelineTest` | 12 | FR-IDX-02/03/04/06/07, FR-RIX-01 |
| `FilesystemSource` | 7 | FR-IDX-01/02/06/08, FR-SEC-06, NFR-PORT-02 |
| `NormalizeRepoPath` / `ExtensionOf` / `LanguageOf` | 5 | FR-FILE-01/03, FR-SRCH-04 |
| `SerializerTest` | 10 | FR-PER-02 to 06, NFR-REL-01/02 |
| `SearchService` | 7 | FR-FILE-01/02, FR-PER-01/04, FR-RIX-02, NFR-PERF-04 |
| `HttpApiTest` / `HttpApiErrors` | 15 | FR-API-01 to 08, FR-SEC-02 to 05/07/08, FR-FILE-03 |
| **Total** | **101** | |

## 4. Coverage summary

| Category | Requirements | Automated test | CI or benchmark only | Inspection or manual only |
|---|---:|---:|---:|---:|
| Functional (FR) | 67 | 50 | 5 (CLI-01/02/04/05, API-09) | 12 (UI-01 to 08, DEF-05, CLI-03, SEC-01, SEC-09) |
| Non-functional (NFR) | 29 | 9 | 8 | 12 |
| **Total** | **96** | **59** | **13** | **24** |

**Gaps and follow-ups**
- The web UI (FR-UI-\*) has no automated tests in CI. Since 2026-12-20 it is verified each release by 15 scripted cases, TC-UI-01 to TC-UI-15 ([test cases](../testing/test-cases.md#3-web-ui-test-cases-tc-ui)), all passing for 0.1.0. A browser test suite in CI is a candidate improvement.
- CLI exit codes (FR-CLI-01/05) are exercised by the CI smoke step but not asserted in CI. They are asserted each release by TC-SYS-17. A CLI test in CI that checks exit codes 0, 1 and 2 is a candidate improvement.
- FR-DEF-05 (definition ordering) has no dedicated unit test.
- FR-IDX-01's "symlinks are not followed during the walk" is verified by inspection; only the read-time check (FR-SEC-06) has a test. A listing test with a symlinked directory is a candidate improvement.
- NFR-PERF figures come from one Windows laptop. Linux and large-repository runs are listed under "Still to measure" in the README.
