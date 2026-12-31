---
layer_id: "L2"
layer: "backend-core"
status: "done"
depends_on:
  - "L1"
blocks:
  - "L3"
  - "L4"
  - "US-AUTH-01"
  - "US-SIM-02"
  - "US-ADM-01"
traces_to:
  - "docs/foundation/02-domain-and-data.md"
  - "docs/foundation/03-architecture-and-contracts.md"
  - "adr/ADR-001-web-3d-typescript-stack.md"
  - "adr/ADR-003-auth-and-minimal-pii-all-ages.md"
---

# `L2` — `Backend Core`

> Target path: `docs/backlog/00-platform-layers/L2-backend-core.md`.
> Establishes the Fastify 5 API server, Zod envelope/error pipeline, DB-backed
> session/RBAC/CSRF guards, idempotency middleware, rate limiting, and masked logging.

## 1. Layer Objective & Scope Fence

- **Objective:** Deliver a hardened Fastify 5 HTTP foundation enforcing `03-architecture-and-contracts.md` §3 envelopes, error codes, DB session lookup, CSRF checks, rate limits, and PII-masked Pino logs before feature routes are mounted.
- **In-Scope:** `apps/api` bootstrap, `fastify-type-provider-zod`, `/api/v1/health`, `request_id` correlation, DB `auth_sessions` & `PendingErasure` (`ERR_AUTH_004`) middleware, RBAC/BOLA helpers (`ERR_AUTH_001/003`), CSRF `Origin`/`Host` guard (`ERR_AUTH_005`), `Idempotency-Key` store (24h TTL), sliding-window rate limits (`ERR_RATE_001`), and masked Pino logging.
- **Out-of-Scope:** OAuth/Email sign-in UI flows (`US-AUTH-01`), garden/simulation endpoints (`US-SPC-01`, `US-SIM-02`), and Admin catalog CRUD (`US-ADM-02`).

## 2. Atomic Layer Tasks

- [x] **L2-T01**: Bootstrap Fastify 5 server (`apps/api`) with Zod type provider, standard JSON envelopes, and `/api/v1/health`
  - **Owned paths:** `apps/api/package.json`, `apps/api/src/server.ts`, `apps/api/src/http/plugins/envelope.ts`, `apps/api/src/http/routes/health.ts`
  - **Observable exit evidence:** `GET /api/v1/health` returns `200` `{ data: { status: "ok" }, meta: { request_id } }` when Postgres is reachable and `503 ERR_SYS_001` when DB probe fails; Zod validation errors map deterministically to `{ error: { code, message, details, request_id } }`.
  - **Depends-on:** `L1`
  - **Notes / Open decisions:** `03-architecture-and-contracts.md` §2 & §3 (`ADR-001`).

- [x] **L2-T02**: Implement PostgreSQL session guard, `PendingErasure` lock, RBAC hooks, and CSRF `Origin`/`Host` verification
  - **Owned paths:** `apps/api/src/http/plugins/auth-guard.ts`, `apps/api/src/http/plugins/csrf-guard.ts`
  - **Observable exit evidence:** Contract/integration tests verify: missing/revoked session -> `401 ERR_AUTH_001`; non-Admin on `/api/v1/admin/*` -> `403 ERR_AUTH_003` + `AuthorizationDenied` `AuditLog`; `pending_erasure` user on gameplay route -> `403 ERR_AUTH_004`; mismatched `Origin` on `POST/PATCH/DELETE` -> `403 ERR_AUTH_005`.
  - **Depends-on:** `L2-T01`
  - **Notes / Open decisions:** `BR-GLOBAL-001`, `BR-GLOBAL-002`, `BR-GLOBAL-010`, `ADR-003`.

- [x] **L2-T03**: Wire `Idempotency-Key` (24h TTL), sliding-window rate limiter (`ERR_RATE_001`), and PII-masked Pino logger
  - **Owned paths:** `apps/api/src/http/plugins/idempotency.ts`, `apps/api/src/http/plugins/rate-limit.ts`, `apps/api/src/infrastructure/logging/logger.ts`
  - **Observable exit evidence:** Duplicate `POST` with identical `Idempotency-Key` returns cached response without double-execution; exceeding `120 req/min` (sync) or `10 req/min` (auth/erasure) returns `429 ERR_RATE_001` with `Retry-After`; log unit tests confirm emails mask to `u***@domain` and session tokens redact completely.
  - **Depends-on:** `L2-T01`
  - **Notes / Open decisions:** `02-domain-and-data.md` §4, `03-architecture-and-contracts.md` §3.

## 3. Layer Exit Evidence (`DEV_COMPLETE`)

Record only observed results before marking `status: done` here and `[x]` in
`docs/backlog/README.md`:

- **Lane & Trigger:** `Full (T1 > 8 files / > 250 lines, T3 auth/RBAC/CSRF/PII masking, T4 new HTTP server & guard contracts)`
- **Verification Executed:** `pnpm lint` (PASS), `pnpm typecheck` (PASS, 3 workspace packages), `pnpm test:unit` (5 files / 31 tests PASS), `pnpm test:contract` (1 file / 7 tests PASS), `pnpm test:integration` (2 files / 11 tests PASS on real PG16 under `greenspace_app`)
- **Review / Self-Check:** Gate 3 Adversarial Review (`Pass A`, `Pass B`, `Pass C`) — `APPROVE` at Round 2/3 (`0` Critical, `0` High, `0` Medium; all 9 Round 1 findings + 6 Lean cuts resolved)
- **Artifacts / Touched Paths:** `apps/api/package.json`, `apps/api/src/server.ts`, `apps/api/src/http/types.ts`, `apps/api/src/http/plugins/{envelope,auth-guard,csrf-guard,idempotency,rate-limit}.ts`, `apps/api/src/http/routes/health.ts`, `apps/api/src/infrastructure/logging/logger.ts`, `apps/api/src/infrastructure/db/repositories/*.ts`, `apps/api/test/{unit,integration}/*.test.ts`, `.specify/features/l2-backend-core/**`, `docs/features/l2-backend-core/README.md`, `docs/features/README.md`, `CONTEXT.md`
