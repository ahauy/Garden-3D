# Context Pack — `l2-backend-core`

**Phase written:** `3` · **Updated:** `2026-12-31` · **Lane:** `Full`

## 1. Scope

Hardened Fastify 5 HTTP foundation in `apps/api` implementing standard `@greenspace/contracts` envelopes, Zod validation error mapping, `/api/v1/health`, PostgreSQL `auth_sessions` + `PendingErasure` + Admin RBAC + BOLA guards with `AuthorizationDenied` audit logs, strict CSRF `Origin`/`Host` guard, 24h `Idempotency-Key` middleware, sliding-window rate limiter (`120`/`10`/`30` req/min), and PII-masked Pino logger. Excludes auth UI (`US-AUTH-01`), garden/sim routes (`US-SPC-01`, `US-SIM-02`), and Admin CRUD (`US-ADM-02`).

## 2. Ids in play

| Id | Type | One-line meaning |
| --- | --- | --- |
| `BR-L2-001..002` | business rule | Canonical JSON envelopes, `/api/v1/health` (200/503), deterministic Zod error mapping |
| `BR-L2-003..006` | business rule | DB session (`401`), `PendingErasure` (`403`), Admin RBAC & BOLA (`403`), CSRF (`403`) + `AuditLog` |
| `BR-L2-007..009` | business rule | 24h `Idempotency-Key`, sliding-window rate limit (`429`), PII-masked Pino logger |
| `REQ-L2-001..009` | requirement | Functional & NFR specs for `L2-T01..T03` |
| `US-L2-001..003` | story | Maps 1-to-1 to `L2-T01`, `L2-T02`, `L2-T03` |

## 3. Acceptance criteria

- [ ] `US-L2-001` — `GET /api/v1/health` -> `200` `{ data: { status: "ok" }, meta: { request_id, next_cursor: null } }` or `503 ERR_SYS_001`; Zod errors -> `ErrorEnvelopeSchema`.
- [ ] `US-L2-002` — Missing/revoked session -> `401 ERR_AUTH_001`; non-Admin `/api/v1/admin/*` -> `403 ERR_AUTH_003` + `AuditLog`; `pending_erasure` -> `403 ERR_AUTH_004` + `AuditLog` (allows `GET /api/v1/me` & `POST /api/v1/me/erasure-cancel`); bad `Origin`/`Host` on mutating method -> `403 ERR_AUTH_005` + `AuditLog`.
- [ ] `US-L2-003` — Duplicate `POST` with same `Idempotency-Key` replays cached response without double-execution; exceeding `120` (sync) or `10` (auth/erasure) or `30` (public) req/min -> `429 ERR_RATE_001` + `Retry-After`; Pino masks emails to `u***@domain` and redacts tokens/cookies/secrets/`display_name`.

## 4. Contracts

| Surface | Shape | Notes |
| --- | --- | --- |
| `GET /api/v1/health` | `{ data: { status: "ok" }, meta: { request_id, next_cursor: null } }` | `503 ERR_SYS_001` on DB failure |
| Error Envelope | `{ error: { code, message, details, request_id } }` | Strict `ERROR_CODES` + `ERROR_HTTP_STATUS` |
| Session Cookie | `__Secure-authjs.session-token` / `authjs.session-token` | SHA-256 -> `auth_sessions.session_token_hash` |
| `AuditLog` Denial | `action: 'AuthorizationDenied'`, `actor_ref`: HMAC or `'anon'` | Inserted via `greenspace_app` role |

## 5. Files to touch

| Path | Why |
| --- | --- |
| `apps/api/package.json` | Add `fastify`, `fastify-type-provider-zod`, `pino`, `zod` |
| `apps/api/src/server.ts` | Fastify 5 bootstrap, CORS allowlist, ordered middleware wiring |
| `apps/api/src/http/types.ts` | Route config & `authUser` request typing |
| `apps/api/src/http/plugins/{envelope,auth-guard,csrf-guard,idempotency,rate-limit}.ts` | Core HTTP plugins (`L2-T01..03`) |
| `apps/api/src/http/routes/health.ts` | `/api/v1/health` endpoint |
| `apps/api/src/infrastructure/logging/logger.ts` | PII-masked Pino logger |
| `apps/api/src/infrastructure/db/repositories/*.ts` | Hexagonal Drizzle/pg ports (health, sessions, audit logs) |
| `apps/api/test/{unit,integration}/*.test.ts` | Unit & PostgreSQL 16 integration verification |

## 6. Open questions / assumptions

None (`0` open `ASM-`).

## 7. Do not re-derive

- Zero direct Drizzle/SQL queries in `apps/api/src/http/**`.
- Use `greenspace_app` runtime role in integration tests for `audit_logs` inserts.
- Never emit wildcard `*` CORS with credentials; never mutate caller objects in logger/plugins.
