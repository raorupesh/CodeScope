# ADR-0010: Access files only through an `IFileSource` interface

| | |
|---|---|
| **Status** | Accepted |
| **Decided** | 2026-11-13, in PR #1 |
| **Recorded** | 2026-12-19 |
| **Deciders** | Rupeshwar Rao |
| **Requirements** | BR-10, NFR-MAINT-01/02, FR-IDX-06/07 |

## Context

The ingest pipeline's important behaviors (change detection by mtime and size, files that change after listing, read errors, binaries, deletions) are hard to reproduce reliably on a real filesystem: mtime granularity differs between platforms, and I/O errors are hard to inject.

## Options considered

1. **Test against temporary directories only**: realistic, but slow, flaky on timestamps, and unable to inject errors.
2. **Mock the filesystem with a framework** (gMock): flexible, but verbose, and the tests couple to call sequences.
3. **A small interface** with two methods, `list(skip_dirs)` and `read(path)`, a production `FilesystemSource`, and hand-written in-memory fakes in the tests.

## Decision

We will make `IngestPipeline` and `SearchService` depend only on `IFileSource`. `FilesystemSource` holds all the real-filesystem concerns (pruning, no symlink following, read-time containment, UTF-8 paths) and is tested separately against temporary directories.

## Consequences

**Positive**
- Pipeline tests are fast and deterministic, and can simulate edits, deletions, a file growing after listing, and I/O errors.
- Security-critical filesystem code is concentrated in one class.
- A future source (a Git tree or a remote repository) can be added without touching the pipeline.

**Negative / trade-offs**
- A virtual call per list or read (negligible next to I/O).

## Verification

`IngestPipelineTest.*` (12 tests using the fake); `FilesystemSource.*` (7 tests on real directories).
