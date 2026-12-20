# ADR-0009: Secure by default with loopback binding and a Host allow-list; delegate authentication

| | |
|---|---|
| **Status** | Accepted |
| **Decided** | 2026-11-13 (loopback default, PR #1); 2026-11-14 (Host and Origin checks, headers, PR #3) |
| **Recorded** | 2026-12-19 |
| **Deciders** | Rupeshwar Rao |
| **Requirements** | BR-07, FR-SEC-01 to 05, threats T-01, T-02, T-07, T-19 |

## Context

The server exposes source code with no authentication. Binding to localhost alone is **not** enough: through DNS rebinding, any website the developer visits can make the browser send requests to `127.0.0.1` under the attacker's origin and read the responses. Adding real authentication (users, sessions, TLS) would considerably widen the scope and attack surface of a small tool.

## Options considered

1. **Built-in authentication** (token or password, TLS): self-contained, but a large security-critical surface and key management.
2. **A random access token in the URL** (as Jupyter does): blocks rebinding, but tokens leak through history and logs, and the API gets less convenient.
3. **Loopback binding + Host allow-list + Origin check**, with authentication delegated to a reverse proxy.

## Decision

We will:
- bind to `127.0.0.1` by default;
- reject, before routing, any request whose `Host` name isn't `localhost`, `127.0.0.1`, `[::1]`, the bound host, or listed with `--allow-host` (`*` disables the check, as an explicit opt-in);
- reject POSTs whose `Origin` doesn't match `Host`;
- send a strict CSP, `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff`, `no-referrer` and CORP `same-origin` on every response;
- document that shared deployments put an authenticating reverse proxy in front ([SECURITY.md](../../../SECURITY.md)).

## Consequences

**Positive**
- Rebinding and CSRF are blocked with no setup for local use.
- Team deployments reuse the organization's existing SSO proxy.

**Negative / trade-offs**
- Operators must remember `--allow-host` behind a proxy (a clear 403 message tells them).
- Anyone who can reach the port directly bypasses the proxy, so the binding must be chosen carefully (threat T-19).

## Verification

`HttpApiTest.ForeignHostHeaderIsRejected`, `HttpApiTest.CrossOriginPostIsRejected`, `HttpApiTest.SecurityHeadersAreSet`; Docker CI job asserts `Host: evil.example` → 403.
