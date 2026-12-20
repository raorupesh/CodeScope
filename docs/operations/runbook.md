# Operations runbook: CodeScope

| | |
|---|---|
| **Document ID** | CS-RUN-001 |
| **Version** | 1.0 |
| **Status** | Baselined |
| **Product release** | 0.1.0 |
| **Owner** | Rupeshwar Rao (Maintainer); used by whoever operates an instance |
| **Last updated** | 2026-12-20 |
| **Related documents** | [Deployment guide](deployment-guide.md) · [LLD §5 REST API](../design/LLD.md#5-rest-api-contract) · [Sequence and state diagrams](../design/sequence-diagrams.md) · [SECURITY.md](../../SECURITY.md) |

---

## 1. Service overview

| Item | Value |
|---|---|
| Process | `codescope serve <repo> …`, one process per repository |
| Listens on | `127.0.0.1:8080` by default (`--host`, `--port`) |
| State | `index.bin` (derived, rebuildable); everything else is in memory |
| Logs | stderr: startup, listening address, errors with details |
| Liveness | `GET /health` → `200 {"status":"ok"}` |
| Metrics | `GET /api/stats` |
| Dependencies at runtime | None: no database, no network services |

## 2. Start, stop, restart

| Task | Binary | Docker |
|---|---|---|
| Start | `codescope serve /repo --index /var/lib/codescope/index.bin` | `docker start codescope` |
| Stop | Stop the process (Ctrl+C, `kill`, or the service manager) | `docker stop codescope` |
| Restart | Stop, then start with the same arguments | `docker restart codescope` |
| Logs | Wherever stderr goes (journal, service log) | `docker logs codescope` |

Stopping at any moment is safe: the index is written to a temporary file and renamed into place, so a stop during a save leaves the previous `index.bin` intact.

On start, the log shows `codescope: indexing <repo> ...` and then `codescope: listening on http://HOST:PORT`. If the port is taken, it prints `cannot listen on HOST:PORT` and exits.

## 3. Monitoring

**Health check:** poll `GET /health` every 30 to 60 seconds; alert after 3 consecutive failures. Send the probe to `127.0.0.1` or an allowed host name; any other `Host` gets 403 by design.

**Statistics:** `GET /api/stats` returns, among others:

| Field | Meaning | Watch for |
|---|---|---|
| `docs` | Files currently indexed | Sudden drop: files deleted, or newly ignored or skipped |
| `content_bytes` | Bytes of source held in memory | Growth toward host memory (RSS ≈ 2.5× source) |
| `index_bytes` | In-memory posting-list size | Proportional to `content_bytes` |
| `symbols` | C/C++ definitions found | — |
| `last_index_ms` | Duration of the last re-index | Large increase: slow disk or a big change |
| `indexed`, `unchanged`, `removed` | Last run's counters | — |
| `skipped.binary`, `skipped.too_large`, `skipped.ignored` | Files not indexed, by reason | Files a user expects to find |
| `read_errors` | Files that couldn't be read on the last run | Non-zero: permissions or files changing during the walk |
| `reindexing` | A re-index is running | Stuck `true` for far longer than `last_index_ms` |
| `last_error` | Empty, or a note that an error occurred | Non-empty: read the server log for the details |
| `loaded_from_disk` | Whether the last start reused `index.bin` | `false` after every restart: the index isn't being saved or loaded |

Suggested alerts: health check failing; `read_errors > 0` for several runs; `last_error` non-empty; process memory above 80 % of the host.

## 4. Routine tasks

| Task | How | When |
|---|---|---|
| Pick up code changes | `POST /api/reindex` (same-origin), the **Re-index** button, or a restart | After pulls or deploys of the indexed repository; can run from a cron job or a Git hook |
| Rebuild the index from scratch | Stop, delete `index.bin`, start | After changing `--ignore` or `--max-file-bytes`, or if results look wrong |
| Update CodeScope | Follow [deployment guide §7](deployment-guide.md#7-upgrade-and-rollback) | Each release; security releases promptly |
| Back up | Not required: `index.bin` is rebuilt from the repository. Back up the repository and your configuration instead | — |

Re-index from a script on the same host:

```sh
curl -fsS -X POST http://127.0.0.1:8080/api/reindex      # 202 {"status":"started"} or {"status":"already_running"}
```

`curl` sends no `Origin` header, so the cross-origin check doesn't apply; browsers always send one.

## 5. Troubleshooting

![Incident response flow](../images/incident-response.png)

| Symptom | Likely cause | Action |
|---|---|---|
| `/health` doesn't answer | Process stopped, or the port is wrong or blocked | Check the process and its log; restart; confirm `--port` and any Docker port mapping |
| Every request returns **403** | The `Host` header isn't allowed (reverse proxy or a custom host name) | Add the public name with `--allow-host`; check the proxy forwards the browser's `Host` ([deployment guide §5](deployment-guide.md#5-option-c-shared-team-instance-behind-a-reverse-proxy)) |
| **Re-index** fails with "cross-origin request rejected" | The proxy rewrites `Host`, so it no longer matches the browser's `Origin` | Use `proxy_set_header Host $http_host` (or equivalent) |
| A file is missing from results | It is in an ignored directory, over `--max-file-bytes`, binary (NUL byte in the first 8 KB), or changed after the last re-index | Check `skipped.*` in `/api/stats`; adjust options; re-index |
| Results are stale | No re-index since the files changed | `POST /api/reindex`, or automate it |
| A query under 3 characters is slow | Short queries can't use the trigram index and scan every file (shown as `used_index:false`) | Expected; use longer queries |
| Start-up rebuilds the whole index every time | `--no-index-file` set, the index path isn't writable, or the file was rejected as corrupt or an old format | Check the log and the path's permissions; `loaded_from_disk` in `/api/stats` |
| `reindexing` stays `true` | A very large change, a slow or network disk | Compare with `last_index_ms`; wait; restart if it never clears (searches keep working meanwhile) |
| Memory keeps growing | Repository content is held in RAM | Prune generated or vendored directories with `--ignore`; lower `--max-file-bytes`; give the host more memory |
| Go to definition misses a symbol | The C/C++ heuristic didn't recognize the construct ([ADR-0008](../design/adr/0008-heuristic-cpp-definition-extractor.md)) | Use a plain search for the name; report the construct as an issue |
| `/api/stats` shows `last_error` | An internal error was caught; clients see only that one occurred | Read the server log, which has the full message |

## 6. Incident response

| Severity | Examples | Response |
|---|---|---|
| **SEV-1** | Source code exposed to people who shouldn't see it (instance reachable without authentication) | Stop the instance or block the port immediately; find out who could reach it and for how long; fix the binding or proxy; if a CodeScope bug caused it, report it privately per [SECURITY.md](../../SECURITY.md) |
| **SEV-2** | Instance down or returning wrong results for everyone | Follow the flow above; restart; rebuild the index if needed |
| **SEV-3** | One feature degraded (definitions, stale results, slow short queries) | Troubleshooting table; report an issue if it is a product defect |

After a SEV-1 or SEV-2, write down what happened, the time to detect and to recover, and what would have prevented it. File product defects as issues with the bug report form.

## 7. Capacity planning

| Source size | Expected RSS | Expected index file | Full build (reference laptop, hard disk) |
|---|---|---|---|
| 3 MB (`fmtlib/fmt`) | ~15 MB | ~0.74 MB | 0.27 to 0.39 s |
| 14 MB (`nlohmann/json`) | ~36 MB | ~2.5 MB | 1.2 to 2.2 s |
| Larger | Scale roughly linearly from these measurements | | Not yet measured; verify on your hardware |
