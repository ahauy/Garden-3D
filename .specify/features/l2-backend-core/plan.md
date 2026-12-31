# Implementation Plan — L2 Backend Core (`l2-backend-core`)

**Status:** `APPROVED` (Auto-approved: Pre-Gate-2 consistency check passed — `0` orphan REQs, `0` contradictions, disjoint slice ownership).
**Baseline:** `SIGNED-OFF v1.0` ([baseline.md](./baseline.md)) | **Spec:** [spec.md](./spec.md)
**Requirements:** [requirements.md](./requirements.md) | **Date:** `2026-12-31`

## Approach & Simplicity Ladder

1. Install only confirmed Gate 0 stack dependencies in `apps/api`: `fastify`, `fastify-type-provider-zod`, `pino` (reuse workspace `zod`, `node:crypto`, and native Fastify `Symbol.for('skip-override')` — zero unapproved extra packages).
2. Enforce strict hexagonal boundaries (`03-architecture-and-contracts.md` §2): repositories in `infrastructure/db/repositories/` encapsulate all Drizzle/SQL calls; `http/plugins/` and `http/routes/` depend only on narrow TypeScript ports.
3. Single-instance MVP in-memory stores for `IdempotencyStore` (24h TTL) and `RateLimitStore` (60s sliding window) behind narrow ports with `ponytail:` upgrade comments for future multi-instance Redis/Postgres scaling.
4. Integration tests run against real ephemeral PostgreSQL 16 (reusing `apps/api/test/integration/ephemeral-pg.ts`) under non-superuser runtime role `greenspace_app` to verify session queries and append-only `audit_logs` writes end-to-end.

## Scope & Slice Ownership

| Slice | Requirement IDs | Owned Files (Disjoint) |
| --- | --- | --- |
| **Slice 1 — Bootstrap, Logger, Envelopes & Health** (`L2-T01`, logger part of `L2-T03`) | `REQ-L2-001`, `REQ-L2-002`, `REQ-L2-003`, `REQ-L2-009` | `apps/api/package.json`, `apps/api/src/infrastructure/logging/logger.ts`, `apps/api/src/infrastructure/db/repositories/health-repository.ts`, `apps/api/src/http/types.ts`, `apps/api/src/http/plugins/envelope.ts`, `apps/api/src/http/routes/health.ts`, `apps/api/test/unit/logger.unit.test.ts` |
| **Slice 2 — Auth, RBAC, BOLA, CSRF & Audit Repos** (`L2-T02`) | `REQ-L2-004`, `REQ-L2-005`, `REQ-L2-006` | `apps/api/src/infrastructure/db/repositories/auth-session-repository.ts`, `apps/api/src/infrastructure/db/repositories/audit-log-repository.ts`, `apps/api/src/infrastructure/db/repositories/index.ts`, `apps/api/src/http/plugins/auth-guard.ts`, `apps/api/src/http/plugins/csrf-guard.ts` |
| **Slice 3 — Idempotency, Rate Limiter, Server Wiring & Full Integration Suite** (`L2-T03`, server assembly) | `REQ-L2-007`, `REQ-L2-008`, all `REQ-L2-001..009` | `apps/api/src/http/plugins/idempotency.ts`, `apps/api/src/http/plugins/rate-limit.ts`, `apps/api/src/server.ts`, `apps/api/test/unit/idempotency-and-rate-limit.unit.test.ts`, `apps/api/test/integration/l2-backend-core.integration.test.ts` |

## Verification Plan

- `pnpm lint` (ESLint across `packages` & `apps`)
- `pnpm typecheck` (`tsc --noEmit` strict across workspace)
- `pnpm test:unit` (PII-masked logger, idempotency TTL/conflict, sliding-window rate limiter, L1 unit tests)
- `pnpm test:contract` (existing `@greenspace/contracts` tests)
- `pnpm test:integration` (PostgreSQL 16 ephemeral DB under `greenspace_app`: `/api/v1/health` 200 & 503, Zod error mapping, `401 ERR_AUTH_001`, `403 ERR_AUTH_003` + `audit_logs`, `403 ERR_AUTH_004` + `audit_logs`, `403 ERR_AUTH_005` + `audit_logs`, BOLA helper, duplicate `POST` idempotency replay, `429 ERR_RATE_001` + `Retry-After`)
