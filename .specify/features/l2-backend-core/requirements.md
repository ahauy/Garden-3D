# Requirements Specification — L2 Backend Core (`l2-backend-core`)

> Authoritative Step 2 specification for `docs/backlog/00-platform-layers/L2-backend-core.md`.
> Inherits signed-off project baseline `docs/foundation/01..05` (`SIGNED-OFF v1.1`) and `L1`.

## 1. Business Context

- **Goals**: Deliver the hardened Fastify 5 HTTP core enforcing contract envelopes, DB-backed sessions, RBAC/BOLA, CSRF protection, `AuthorizationDenied` audit logging, 24h idempotency, sliding-window rate limits, and PII-masked Pino logging before feature endpoints mount.
- **Actors**: `Guest`, `Player` (`Active` / `PendingErasure`), `Admin`, Same-Origin Next.js BFF, and Observability/Log Sink.
- **Observable Success Metrics**:
  1. `GET /api/v1/health` returns `200` with canonical envelope when PostgreSQL is reachable and `503 ERR_SYS_001` when DB probe fails.
  2. Integration tests against real PostgreSQL 16 (`greenspace_app` runtime role) verify `401 ERR_AUTH_001`, `403 ERR_AUTH_003` + `audit_logs`, `403 ERR_AUTH_004` + `audit_logs`, `403 ERR_AUTH_005` + `audit_logs`, duplicate `POST` idempotency replay, `429 ERR_RATE_001` + `Retry-After`, and email/token log masking.
- **MoSCoW Boundary**:
  - **Must**: `L2-T01` Fastify 5 + Zod + envelopes + `/api/v1/health`; `L2-T02` DB session guard + `PendingErasure` + RBAC/BOLA + CSRF `Origin`/`Host` + `AuthorizationDenied` audit; `L2-T03` `Idempotency-Key` (24h TTL) + sliding-window rate limiter + PII-masked Pino logger.
  - **Won't-Have**: OAuth/Email sign-in UI (`US-AUTH-01`), garden/sim endpoints (`US-SPC-01`, `US-SIM-02`), Admin catalog CRUD (`US-ADM-02`), multi-node Redis cluster.

## 2. Product & Platform Behavior

- **Server & Contract Envelopes (`BR-L2-001`, `BR-L2-002`)**: Fastify 5 uses `fastify-type-provider-zod`, generates/propagates `request_id` (UUID v4/v7 or sanitized incoming `x-request-id`), enforces strict CORS allowlist (no wildcard `*` with credentials), exposes `/api/v1/health`, and formats every success and error response through `@greenspace/contracts`.
- **Auth, RBAC, BOLA & CSRF (`BR-L2-003`..`BR-L2-006`)**: Infrastructure Drizzle repositories resolve `auth_sessions` by SHA-256 `session_token_hash` and append `AuthorizationDenied` to `audit_logs` under `greenspace_app`. Session guard, `PendingErasure` lock, Admin role guard, BOLA helper, and CSRF `Origin`/`Host` guard run fail-closed.
- **Idempotency, Rate Limits & Masked Logging (`BR-L2-007`..`BR-L2-009`)**: `Idempotency-Key` middleware prevents duplicate `POST` execution over a 24h TTL; sliding-window rate limiter enforces `120` / `10` / `30` req/min with `Retry-After`; Pino logger masks emails (`u***@domain`) and redacts session tokens, cookies, secrets, and `display_name`.

## 3. Functional & Non-Functional Requirements

- **`REQ-L2-001`** *(Must)* — `apps/api` SHALL bootstrap a Fastify 5 server (`createApiServer`) configured with `fastify-type-provider-zod`, request correlation IDs (`request_id`), and strict origin-allowlist CORS (zero `*` wildcard with credentials).
  - *Derived from*: `BR-L2-001`, `ADR-001`
- **`REQ-L2-002`** *(Must)* — `GET /api/v1/health` SHALL probe PostgreSQL connectivity via an injected readiness port and return `200` `{ data: { status: "ok" }, meta: { request_id, next_cursor: null } }` when reachable, or `503` `{ error: { code: "ERR_SYS_001", message, details: [], request_id } }` when unreachable.
  - *Derived from*: `BR-L2-001`
- **`REQ-L2-003`** *(Must)* — The error handler plugin SHALL map Zod validation errors and `ApiError` instances deterministically to `@greenspace/contracts` `ErrorEnvelopeSchema` (`{ error: { code, message, details, request_id } }`) with matching HTTP statuses from `ERROR_HTTP_STATUS`, never leaking stack traces or DB internals.
  - *Derived from*: `BR-L2-001`, `BR-L2-002`
- **`REQ-L2-004`** *(Must)* — The PostgreSQL session guard SHALL read the session cookie (`__Secure-authjs.session-token` or `authjs.session-token`), SHA-256 hash it, query `auth_sessions` joined with `users` via a repository port (`expires_at > now`), attach immutable `authUser` on valid sessions, and reject missing/expired/revoked sessions on protected routes with `401 ERR_AUTH_001`.
  - *Derived from*: `BR-L2-003`, `BR-GLOBAL-001`, `ADR-003`
- **`REQ-L2-005`** *(Must)* — The RBAC & `PendingErasure` guard SHALL return `403 ERR_AUTH_004` when a `pending_erasure` user calls any non-recovery route, return `403 ERR_AUTH_003` when a non-`admin` user calls `/api/v1/admin/*` (or an admin-only route), expose a BOLA ownership assertion helper (`BR-GLOBAL-002`), and append an `AuthorizationDenied` `AuditLog` entry on every `403` denial.
  - *Derived from*: `BR-L2-004`, `BR-L2-006`, `BR-GLOBAL-001`, `BR-GLOBAL-002`, `BR-GLOBAL-010`
- **`REQ-L2-006`** *(Must)* — The CSRF guard SHALL reject mutating requests (`POST`, `PATCH`, `DELETE`, `PUT`) with missing or mismatched `Origin` or `Host` headers using `403 ERR_AUTH_005` and append an `AuthorizationDenied` `AuditLog` entry.
  - *Derived from*: `BR-L2-005`, `BR-L2-006`, `ADR-003`
- **`REQ-L2-007`** *(Must)* — The `Idempotency-Key` plugin SHALL validate UUID v4/v7 keys on configured/present `POST` requests, replay cached responses for duplicate keys over a 24h TTL (`86_400_000 ms`) without double-executing handlers, reject same-key different-body or concurrent collisions with `409 ERR_SIM_002`, and skip caching 5xx failures.
  - *Derived from*: `BR-L2-007`
- **`REQ-L2-008`** *(Must)* — The sliding-window rate limiter SHALL enforce per-user/IP 60-second windows (`120 req/min` sync/gameplay, `10 req/min` auth/erasure, `30 req/min` public) and respond with `429 ERR_RATE_001` plus an integer `Retry-After` header (`>= 1`) when exceeded.
  - *Derived from*: `BR-L2-008`
- **`REQ-L2-009`** *(Must)* — `apps/api/src/infrastructure/logging/logger.ts` SHALL configure structured JSON Pino logging that masks emails to `<first>***@<domain>` and redacts session tokens, cookies, authorization headers, secrets, and `display_name` completely while preserving immutability of logged objects.
  - *Derived from*: `BR-L2-009`, `02-domain-and-data.md` §4

## 4. Platform Stories & Acceptance Criteria

### `US-L2-001` (Maps to `L2-T01`): Fastify 5 Server Bootstrap, Envelopes & `/api/v1/health`
- **Traces to**: `REQ-L2-001`, `REQ-L2-002`, `REQ-L2-003`
- **AC-1.1 (Healthy DB Probe)**: **Given** PostgreSQL is reachable, **When** `GET /api/v1/health` is requested, **Then** the server returns `200` with `{ data: { status: "ok" }, meta: { request_id, next_cursor: null } }`.
- **AC-1.2 (Degraded DB Probe)**: **Given** the DB readiness probe fails, **When** `GET /api/v1/health` is requested, **Then** the server returns `503` with `{ error: { code: "ERR_SYS_001", message, details: [], request_id } }`.
- **AC-1.3 (Deterministic Zod Error Mapping)**: **Given** a Zod-typed route receives invalid input, **When** validation fails, **Then** the response conforms strictly to `ErrorEnvelopeSchema` with a canonical `ERR_*` code, `details[]`, and `request_id`.

### `US-L2-002` (Maps to `L2-T02`): PostgreSQL Session Guard, `PendingErasure`, RBAC/BOLA & CSRF
- **Traces to**: `REQ-L2-004`, `REQ-L2-005`, `REQ-L2-006`
- **AC-2.1 (Session Validation)**: **Given** a protected route, **When** called with missing, expired, or revoked session cookie, **Then** it returns `401 ERR_AUTH_001`; **When** called with a valid active DB session cookie, **Then** the handler receives the authenticated user.
- **AC-2.2 (Admin RBAC & Audit)**: **Given** a `player` session, **When** calling `/api/v1/admin/*`, **Then** it returns `403 ERR_AUTH_003` and inserts an `AuthorizationDenied` row into `audit_logs` with HMAC-pseudonymized `actor_ref`.
- **AC-2.3 (`PendingErasure` Lock)**: **Given** a `pending_erasure` user session, **When** calling a gameplay route, **Then** it returns `403 ERR_AUTH_004` + `AuthorizationDenied` `AuditLog`; **When** calling `GET /api/v1/me` or `POST /api/v1/me/erasure-cancel`, **Then** the request is permitted past the erasure lock.
- **AC-2.4 (CSRF Origin/Host Verification)**: **Given** a `POST`/`PATCH`/`DELETE` request, **When** `Origin` is missing or mismatched against allowed origins/host, **Then** it returns `403 ERR_AUTH_005` + `AuthorizationDenied` `AuditLog`.

### `US-L2-003` (Maps to `L2-T03`): `Idempotency-Key`, Sliding-Window Rate Limiter & Masked Pino Logger
- **Traces to**: `REQ-L2-007`, `REQ-L2-008`, `REQ-L2-009`
- **AC-3.1 (Idempotency Replay)**: **Given** a `POST` request with a valid UUID `Idempotency-Key`, **When** sent twice with identical body within 24h, **Then** the route handler executes exactly once and both calls receive identical status and JSON response; **When** reused with a different body, **Then** it returns `409 ERR_SIM_002`.
- **AC-3.2 (Sliding-Window Rate Limit)**: **Given** a client exceeding `120 req/min` (sync) or `10 req/min` (auth/erasure) or `30 req/min` (public), **When** the next request arrives within the 60s window, **Then** it returns `429 ERR_RATE_001` with `Retry-After` integer header (`>= 1`).
- **AC-3.3 (PII-Masked Pino Logger)**: **Given** log events containing emails (`alice@example.com`), session tokens, cookies, `authorization` headers, or `display_name`, **When** serialized by the Pino logger, **Then** emails mask to `a***@example.com` and secrets/tokens/cookies redact completely.
