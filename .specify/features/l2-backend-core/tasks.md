# Tasks — L2 Backend Core (`l2-backend-core`)

**Status:** `APPROVED` (Auto-approved: Pre-Gate-2 consistency check passed — 100% REQ coverage, disjoint slice files).
**Plan:** [plan.md](./plan.md) | **Spec:** [spec.md](./spec.md)

## Task Breakdown

- [x] **T001** (`L2-T01`, `REQ-L2-001`) Install `fastify`, `fastify-type-provider-zod`, `pino`, and `zod` in `apps/api/package.json` via `pnpm`.
- [x] **T002** (`L2-T03`, `REQ-L2-009`) TDD PII-masked Pino logger (`apps/api/src/infrastructure/logging/logger.ts` + `apps/api/test/unit/logger.unit.test.ts`): email `u***@domain` masking & full token/cookie/secret/`display_name` redaction.
- [x] **T003** (`L2-T01`, `REQ-L2-001..003`) Implement HTTP types, `envelope.ts` (`ApiError`, `sendSuccess`, Zod/global error & 404 formatters), `health-repository.ts`, and `routes/health.ts`.
- [x] **T004** (`L2-T02`, `REQ-L2-004..006`) Implement Drizzle repositories (`auth-session-repository.ts`, `audit-log-repository.ts`) and plugins (`auth-guard.ts`, `csrf-guard.ts`) enforcing `401 ERR_AUTH_001`, `403 ERR_AUTH_003/004/005`, BOLA helper, and `AuthorizationDenied` audit writes.
- [x] **T005** (`L2-T03`, `REQ-L2-007..008`) TDD `idempotency.ts` (24h UUID cache, replay, `409 ERR_SIM_002` conflict) and `rate-limit.ts` (sliding-window `120`/`10`/`30` req/min -> `429 ERR_RATE_001` + `Retry-After`) + unit tests.
- [x] **T006** (`L2-T01..03`, `REQ-L2-001..009`) Wire `apps/api/src/server.ts` (`createApiServer` with CORS allowlist + ordered pipeline) and run PostgreSQL 16 integration test suite (`apps/api/test/integration/l2-backend-core.integration.test.ts`).
- [x] **T007** (`Gate 3`) Run full workspace verification (`pnpm lint`, `pnpm typecheck`, `pnpm test`) and adversarial code review (`Pass A`, `Pass B`, `Pass C`).
- [x] **T008** (`Gate 4`) Write `docs/features/l2-backend-core/README.md`, update `docs/features/README.md` + `CONTEXT.md` Module Map, mark `L2` `done` / `[x]` in shard & `docs/backlog/README.md`, close `metrics.mjs`.
