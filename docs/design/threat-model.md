# Threat model: CodeScope

| | |
|---|---|
| **Document ID** | CS-TM-001 |
| **Version** | 1.0 |
| **Status** | Baselined |
| **Product release** | 0.1.0 |
| **Method** | STRIDE per element on a data-flow diagram |
| **Owner** | Rupeshwar Rao (Maintainer) |
| **Last updated** | 2026-12-19 |
| **Related documents** | [SECURITY.md](../../SECURITY.md) · [SRS §3.10](../requirements/SRS.md#310-security-fr-sec) · [HLD](HLD.md) · [ADR-0009](adr/0009-loopback-default-and-host-allow-list.md) |

---

## 1. Scope and security objectives

CodeScope makes a source tree readable over HTTP. Its main security property is therefore **confidentiality of the indexed code** against anyone the operator didn't intend to give it to. The objectives:

| ID | Objective |
|---|---|
| SO-1 | Only the intended local user (or users behind the operator's proxy) can read the indexed code. |
| SO-2 | No request can read a file outside the indexed repository. |
| SO-3 | Content from the repository can't execute in the user's browser. |
| SO-4 | Crafted index files, file names or file contents can't crash the server or corrupt its results. |
| SO-5 | The software supply chain (dependencies, CI, base image) is pinned and reviewable. |

**Out of scope:** authentication and authorization (delegated to a reverse proxy), TLS (proxy), denial of service by an already-authorized user, and protection against a malicious user who already has a shell on the host.

## 2. Assets

| Asset | Sensitivity | Where |
|---|---|---|
| A1 Source code content | High (may be private or proprietary) | Repository on disk; process memory |
| A2 File and directory names | Medium (reveal project structure) | Memory; `index.bin` |
| A3 Files outside the repository (e.g. `~/.ssh`, `/etc`) | High | Host filesystem |
| A4 Index file | Low–medium (paths, metadata, trigram postings) | `index.bin` |
| A5 Server availability | Low–medium | Process |
| A6 Build and release integrity | High | CI, dependencies, Docker image |

## 3. Data-flow diagram and trust boundaries

```mermaid
flowchart LR
    subgraph TB1["Trust boundary 1: the browser (untrusted web content)"]
        EvilSite(["Other websites<br/>open in the same browser"])
        UI["CodeScope web UI<br/>(same origin)"]
    end

    subgraph TB2["Trust boundary 2: network"]
        Net(["Other hosts on the LAN"])
        Proxy(["Operator's reverse proxy<br/>(auth + TLS)"])
    end

    subgraph TB3["Trust boundary 3: the codescope process"]
        HTTP["HTTP layer<br/>(Host and Origin filter, validation)"]
        SVC["SearchService<br/>+ in-memory snapshot"]
        ING["IngestPipeline"]
        SER["IndexSerializer"]
    end

    subgraph TB4["Trust boundary 4: the filesystem"]
        Repo[("Repository<br/>(content is untrusted input)")]
        Outside[("Rest of the filesystem")]
        Idx[("index.bin<br/>(untrusted on load)")]
    end

    UI -- "DF1: HTTP JSON requests" --> HTTP
    EvilSite -. "DF2: cross-site / rebinding attempts" .-> HTTP
    Net -. "DF3: direct requests" .-> HTTP
    Proxy -- "DF4: authenticated requests" --> HTTP
    HTTP -- "DF5: JSON responses (code)" --> UI
    HTTP --> SVC
    SVC --> ING
    ING -- "DF6: walk + read" --> Repo
    ING -. "must never reach" .-x Outside
    SVC --> SER
    SER -- "DF7: save / load" --> Idx
```

## 4. Threat analysis (STRIDE)

Risk = Likelihood × Impact on a 1–3 scale, rated **before** mitigation. *Status* records whether the mitigation is implemented and how it is verified.

| ID | STRIDE | Element / flow | Threat | L | I | Risk | Mitigation | Status / verification |
|---|---|---|---|---|---|---|---|---|
| T-01 | **I**nformation disclosure | DF2 | **DNS rebinding:** a malicious site rebinds its domain to 127.0.0.1, so the victim's browser lets that site's script read `/api/file` responses | 3 | 3 | **9** | Host allow-list in pre-routing (`localhost`, `127.0.0.1`, `[::1]`, the bound host, `--allow-host`) → 403 | ✅ `HttpApiTest.ForeignHostHeaderIsRejected`; Docker CI job |
| T-02 | **I** | DF3 | Another host on the LAN reads the code over the network | 2 | 3 | **6** | Bind to `127.0.0.1` by default; Docker example publishes on `127.0.0.1` only; SECURITY.md deployment guidance | ✅ Inspection (FR-SEC-01) |
| T-03 | **I** | `/api/file` | **Path traversal:** `?path=../../etc/passwd`, absolute paths, `C:\`, `file.txt:stream`, NUL | 3 | 3 | **9** | `normalize_repo_path` rejects these; content is served **only** from the in-memory index, keyed by indexed path; the filesystem is never opened with client input | ✅ `NormalizeRepoPath.*`, `HttpApiTest.FileRejectsPathTraversal`, `SearchService.FileRejectsTraversalAndUnknownPaths` |
| T-04 | **I** | DF6 | **Symlink escape:** a symlink in the repository points to `~/.ssh`, so indexing makes secrets searchable | 2 | 3 | **6** | The walk doesn't follow symlinks; only regular files are listed | ✅ Inspection (`FilesystemSource::list` skips symlink entries); the read-time check (T-05) is the tested backstop |
| T-05 | **I / T** | DF6 | **TOCTOU swap:** a file is replaced by a symlink (or a directory by a junction) between listing and reading | 1 | 3 | **3** | `read()` re-checks `symlink_status` and the canonical containment under the root | ✅ `FilesystemSource.RefusesFilesSwappedForSymlinks` (Linux CI) |
| T-06 | **T**ampering / Elevation | DF5 → UI | **Stored XSS:** source code containing `<script>` is rendered as HTML | 3 | 3 | **9** | The UI builds the DOM with `textContent` only; CSP `default-src 'self'` and `object-src 'none'`, no inline scripts | ✅ Inspection of `CS.el`/`renderLine`; `HttpApiTest.SecurityHeadersAreSet` |
| T-07 | **T** | DF2 | **CSRF:** a cross-site form POSTs `/api/reindex` repeatedly | 2 | 1 | **2** | Cross-origin POSTs rejected (Origin ≠ Host → 403); the operation is idempotent and single-flight | ✅ `HttpApiTest.CrossOriginPostIsRejected` |
| T-08 | **I** | UI | **Clickjacking / framing:** the UI is embedded in a hostile page | 1 | 2 | **2** | `frame-ancestors 'none'`, `X-Frame-Options: DENY` | ✅ `HttpApiTest.SecurityHeadersAreSet` |
| T-09 | **I** | DF5 | **Error details leak** local paths or internals in 500 responses or `/api/stats` | 2 | 2 | **4** | Generic `internal error`; `last_error` redacted to "see the server log"; details on stderr only | ✅ `HttpApiErrors.StatsDoNotExposeErrorDetails` |
| T-10 | **I** | DF5 | Referrer or MIME sniffing leaks URLs (which contain queries) or misinterprets content | 1 | 1 | **1** | `Referrer-Policy: no-referrer`, `nosniff`, `Cross-Origin-Resource-Policy: same-origin` | ✅ `HttpApiTest.SecurityHeadersAreSet` |
| T-11 | **D**enial of service | DF1–4 | Huge request bodies exhaust memory | 2 | 2 | **4** | 64 KiB body cap → 413 | ✅ `HttpApiTest.OversizedBodyIsRejected` |
| T-12 | **D** | `/api/search` | Expensive queries: very large `limit` or `context`, 1–2 character full scans | 2 | 1 | **2** | `limit` ≤ 5000, `context` ≤ 10; a full scan is bounded by the repository size and `limit` | ✅ `HttpApiTest.SearchValidatesParameters` |
| T-13 | **D / T** | `/api/definition` | Unbounded or odd symbol input | 1 | 1 | **1** | Identifier characters only, ≤ 200 characters | ✅ `HttpApiTest.DefinitionValidatesSymbol` |
| T-14 | **D / T** | DF7 | **Malicious or corrupt `index.bin`** (a crafted length, varint overflow, unsorted ids) causes out-of-bounds reads or wrong results | 2 | 3 | **6** | Every length checked against the remaining bytes; varint ≤ 5 bytes; exact counts; strictly increasing ids below doc_count; unique paths; no trailing bytes → reject and rebuild | ✅ `SerializerTest.*` rejection tests, `PostingList.FromBytesValidates`; ASan/UBSan CI |
| T-15 | **D** | DF6 | A crafted repository: invalid UTF-8, huge files, binaries, odd file names | 3 | 1 | **3** | JSON `error_handler_t::replace`; 1 MiB file cap; NUL-byte binary check; UTF-8 path conversion | ✅ `HttpApiTest.SearchSurvivesInvalidUtf8`, `IngestPipelineTest.FullBuildFiltersAndIndexes`, `FilesystemSource.HandlesNonAsciiFileNames` |
| T-16 | **D** | DF7 | A crash or full disk during save corrupts the index | 2 | 2 | **4** | Write to a temp file, then atomic rename; the old file survives; load validation as a backstop | ✅ `SerializerTest.SaveOverwritesExistingIndex`; inspection |
| T-17 | **T / E** | A6 | **Supply chain:** a tampered dependency tarball or compromised CI action | 1 | 3 | **3** | `URL_HASH SHA256` on every FetchContent download; actions pinned to commit SHAs; `permissions: contents: read`; `persist-credentials: false`; Dependabot for updates | ✅ Inspection of [CMakeLists.txt](../../CMakeLists.txt) and [ci.yml](../../.github/workflows/ci.yml) |
| T-18 | **E**levation of privilege | Container | A compromised server process gains root, or writes to the repository | 1 | 3 | **3** | Runs as non-root UID 10001; repository mounted `:ro`; only `/data` is writable; minimal runtime image | ✅ [Dockerfile](../../Dockerfile); Docker CI job uses `:ro` |
| T-19 | **S**poofing | DF4 | A user reaches the server around the proxy, bypassing its authentication | 2 | 3 | **6** | Bind to loopback or a private interface behind the proxy; allow only the proxy's Host with `--allow-host` | ⚠️ Operator responsibility (documented in SECURITY.md) |
| T-20 | **R**epudiation | All | No audit trail of who searched for what | 2 | 1 | **2** | None in the binary; the proxy's access log is the audit trail | ⚠️ Accepted (out of scope) |
| T-21 | **I** | A1 | Secrets inside the repository (`.env`, keys) become searchable to everyone who can reach the server | 2 | 3 | **6** | Documented: don't index directories that contain secrets; `--ignore` can exclude directories | ⚠️ Operator responsibility (SECURITY.md) |
| T-22 | **D** | `--allow-host "*"` | The operator disables the Host check, which re-opens T-01 | 1 | 3 | **3** | Opt-in only; documented as turning the check off | ⚠️ Accepted (explicit opt-in) |

## 5. Risk summary

```mermaid
quadrantChart
    title Threats by likelihood and impact (before mitigation)
    x-axis Low likelihood --> High likelihood
    y-axis Low impact --> High impact
    quadrant-1 Mitigate first
    quadrant-2 Mitigate
    quadrant-3 Monitor
    quadrant-4 Harden
    T01 rebinding: [0.85, 0.9]
    T03 traversal: [0.8, 0.85]
    T06 XSS: [0.75, 0.8]
    T02 LAN exposure: [0.5, 0.88]
    T04 symlink: [0.45, 0.82]
    T14 bad index: [0.5, 0.75]
    T19 proxy bypass: [0.55, 0.7]
    T21 secrets: [0.6, 0.78]
    T05 TOCTOU: [0.2, 0.8]
    T17 supply chain: [0.15, 0.9]
    T18 container: [0.25, 0.72]
    T09 error leak: [0.5, 0.5]
    T11 big body: [0.45, 0.45]
    T16 crash on save: [0.4, 0.55]
    T15 crafted repo: [0.8, 0.25]
    T07 CSRF: [0.45, 0.2]
    T12 heavy query: [0.55, 0.15]
```

| Rating (before mitigation) | Count | Status after mitigation |
|---|---:|---|
| High (6–9) | 8 | 6 mitigated (T-01, T-03, T-06, T-14 with automated tests; T-02, T-04 by inspection); 2 (T-19, T-21) depend on the operator and are documented |
| Medium (3–5) | 8 | 7 mitigated; T-22 accepted (opt-in) |
| Low (1–2) | 6 | 5 mitigated; T-20 accepted |

## 6. Residual risks and recommendations for operators

1. **No built-in authentication.** Anyone who can reach the port can read everything that is indexed. Keep the default loopback binding, or put an authenticating proxy in front and allow only its Host.
2. **The index contains whatever is in the repository.** Exclude secret-bearing directories with `--ignore`, or don't index them at all.
3. **`--allow-host "*"`** removes the DNS-rebinding defense. Use it only when the network path is fully controlled.
4. **Availability:** there are no request rate limits; a proxy should apply them if the server is shared.

## 7. Review triggers

This model is to be revisited when any of these change:
- a new endpoint, or a new parameter that reaches the filesystem;
- authentication, multi-repository support or regex search (ReDoS considerations with RE2) is added;
- a new dependency or a new deployment target;
- a vulnerability report under [SECURITY.md](../../SECURITY.md).
