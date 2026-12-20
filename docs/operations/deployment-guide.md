# Deployment guide: CodeScope

| | |
|---|---|
| **Document ID** | CS-DEP-001 |
| **Version** | 1.0 |
| **Status** | Baselined |
| **Product release** | 0.1.0 |
| **Owner** | Rupeshwar Rao (Maintainer) |
| **Last updated** | 2026-12-20 |
| **Audience** | Developers running CodeScope for themselves; team leads and platform engineers running a shared instance |
| **Related documents** | [Runbook](runbook.md) · [SECURITY.md](../../SECURITY.md) · [HLD §8 deployment view](../design/HLD.md#8-deployment-view) · [Threat model](../design/threat-model.md) · [LLD §6 configuration](../design/LLD.md#6-configuration-reference) |

---

## 1. Choose a topology

![Deployment options](../images/deployment-options.png)

| Option | Use when | Exposure |
|---|---|---|
| **A. Workstation** | One developer, own machine | Loopback only (default) |
| **B. Docker** | You want an isolated, reproducible, non-root runtime | Loopback port on the host |
| **C. Shared team instance** | Several people use one instance | Through a reverse proxy that adds TLS and login |

> **CodeScope has no authentication.** Anyone who can reach the port can read every indexed file. Never bind it to a network interface without an authenticating proxy in front (option C).

## 2. Requirements

| Resource | Guidance |
|---|---|
| CPU | Any x86-64 or ARM64; indexing is single-threaded in 0.1.0 |
| Memory | About **2.5× the size of the indexed source** (contents are kept in RAM, [ADR-0005](../design/adr/0005-keep-file-contents-in-memory.md)); 35.5 MB RSS for a 14.4 MB repository |
| Disk | Index file about **17 % of the source size**; the repository is only read |
| Build tools | CMake ≥ 3.25 and gcc 11+, clang 14+ or MSVC 2022, or Docker |
| Network | None outbound at runtime. The build downloads dependencies from GitHub once, checked against pinned SHA-256 hashes |

## 3. Option A: workstation

```sh
git clone https://github.com/raorupesh/CodeScope && cd CodeScope
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release -DCODESCOPE_BUILD_TESTS=OFF -DCODESCOPE_BUILD_BENCH=OFF
cmake --build build --config Release
./build/codescope serve ~/src/project --index ~/.cache/codescope/project.bin
# listening on http://127.0.0.1:8080
```

**Windows:** run the commands in *Developer PowerShell for VS 2022*; the binary is `build\Release\codescope.exe`.

Run `codescope --help` for every option. The common ones:

| Option | Default | Notes |
|---|---|---|
| `--port N` | 8080 | `0` picks a free port |
| `--index FILE` | `index.bin` in the working directory | Keep it outside the repository so it isn't indexed or committed |
| `--no-index-file` | — | Don't load or save an index; every start rebuilds |
| `--ignore LIST` | `.git,.hg,.svn,node_modules,build,third_party` | Directory **names** to prune, not paths; replaces the default list |
| `--max-file-bytes N` | 1048576 | Files above this size are skipped |

## 4. Option B: Docker

```sh
docker build -t codescope:0.1.0 .
docker run -d --name codescope --restart unless-stopped \
  -p 127.0.0.1:8080:8080 \
  -v /path/to/repo:/repo:ro \
  -v codescope-data:/data \
  codescope:0.1.0
```

What the image does ([Dockerfile](../../Dockerfile)):

- A multi-stage build: compiled on Ubuntu 24.04, shipped on Ubuntu 24.04 with only the stripped binary and `web/`.
- Runs as the non-root user `codescope` (UID 10001).
- Serves `/repo` on `0.0.0.0:8080` **inside the container**; the `-p 127.0.0.1:8080:8080` mapping keeps it on the host's loopback.
- Keeps the index in the `/data` volume, so replacing the container doesn't force a full rebuild.

To pass extra options, override the command; keep the defaults you still need:

```sh
docker run ... codescope:0.1.0 serve /repo --host 0.0.0.0 --port 8080 \
  --index /data/index.bin --web /app/web --ignore .git,node_modules,build,vendor
```

## 5. Option C: shared team instance behind a reverse proxy

The proxy terminates TLS and authenticates users; CodeScope only accepts requests whose `Host` is on its allow-list.

```sh
codescope serve /srv/monorepo --host 127.0.0.1 --port 8080 \
  --index /var/lib/codescope/index.bin --allow-host search.team.internal
```

Example nginx server block (any proxy with authentication works the same way):

```nginx
server {
    listen 443 ssl;
    server_name search.team.internal;
    ssl_certificate     /etc/ssl/certs/search.team.internal.pem;
    ssl_certificate_key /etc/ssl/private/search.team.internal.key;

    # Replace with your SSO (oauth2-proxy, auth_request, …); basic auth shown for brevity.
    auth_basic           "CodeScope";
    auth_basic_user_file /etc/nginx/codescope.htpasswd;

    location / {
        proxy_pass       http://127.0.0.1:8080;
        proxy_set_header Host $http_host;   # pass the browser's Host unchanged
    }
}
```

Why these settings matter:

- **`--allow-host search.team.internal`**: CodeScope rejects any request whose `Host` (port ignored) isn't localhost or an allowed name, with 403. Without it, every request through the proxy fails.
- **`proxy_set_header Host $http_host`**: the **Re-index** button sends a POST, which CodeScope accepts only when the `Origin` authority equals the `Host` header exactly. Forwarding the browser's own `Host` keeps them equal; rewriting `Host` to `127.0.0.1:8080` breaks re-index with "cross-origin request rejected".
- **Bind to `127.0.0.1`** (or a private interface only the proxy can reach), so users can't bypass the proxy's login ([threat T-19](../design/threat-model.md)).
- **Never use `--allow-host "*"` on a network**: it turns off the DNS-rebinding protection.

## 6. Hardening checklist

- [ ] Bound to `127.0.0.1` or a private interface; port not reachable from other hosts except through the proxy.
- [ ] Authentication in front of any shared instance; TLS on the proxy.
- [ ] `--allow-host` lists only the proxy's public name; no `*`.
- [ ] Repository mounted or owned **read-only** for the CodeScope user.
- [ ] Runs as a non-root user (the Docker image already does).
- [ ] The indexed tree contains no secrets: `.env` files, private keys, credentials. CodeScope serves every text file it indexes.
- [ ] `index.bin` stored outside the repository, on storage only the service user can write.
- [ ] Health check wired to `GET /health` (see the [runbook](runbook.md#3-monitoring)).
- [ ] Built from a tagged release, and rebuilt when a new release or a base-image update ships.

## 7. Upgrade and rollback

**Upgrade**

1. Read the release notes for the new version, especially upgrade notes and changed defaults.
2. Build the new binary or image from the new tag.
3. Stop the old process and start the new one with the same arguments. Downtime is the time to load the index plus an incremental re-index (seconds on a ~15 MB repository).
4. Check `GET /health` and a known query.

The saved index is safe across versions: a binary that can't read the file's format (for example a v1 file read by 0.1.0) rebuilds it from the repository instead of failing.

**Rollback:** start the previous tag's binary or image with the same arguments. If it can't read the newer index format, it rebuilds; to skip the validation attempt, delete `index.bin` first. The index is derived data, so deleting it never loses information.

## 8. Uninstall

Stop the process or container, then remove the binary or image, the index file or `codescope-data` volume, and any proxy configuration. CodeScope writes nothing else.
