# Slice Plan — L2 Backend Core (`l2-backend-core`)

- **Feature / Layer:** `L2` (`l2-backend-core`)
- **Context Pack:** `../context-pack.md`
- **Plan:** `../plan.md`

| Slice | Status | Dependencies | Owned Files | Verification |
| --- | --- | --- | --- | --- |
| `SLICE-L2-01` — Logger, HTTP Types, Envelopes & Health (`L2-T01`, logger) | `pending` | `T001` deps installed | `apps/api/src/infrastructure/logging/logger.ts`, `apps/api/src/infrastructure/db/repositories/health-repository.ts`, `apps/api/src/http/types.ts`, `apps/api/src/http/plugins/envelope.ts`, `apps/api/src/http/routes/health.ts`, `apps/api/test/unit/logger.unit.test.ts` | `pnpm test:unit && pnpm typecheck` |
| `SLICE-L2-02` — Auth, RBAC, BOLA, CSRF & Drizzle Repos (`L2-T02`) | `pending` | `SLICE-L2-01` (`types.ts`, `envelope.ts`) | `apps/api/src/infrastructure/db/repositories/auth-session-repository.ts`, `apps/api/src/infrastructure/db/repositories/audit-log-repository.ts`, `apps/api/src/infrastructure/db/repositories/index.ts`, `apps/api/src/http/plugins/auth-guard.ts`, `apps/api/src/http/plugins/csrf-guard.ts` | `pnpm typecheck && pnpm lint` |
| `SLICE-L2-03` — Idempotency & Sliding-Window Rate Limiter (`L2-T03`) | `pending` | `SLICE-L2-01` (`types.ts`, `envelope.ts`) | `apps/api/src/http/plugins/idempotency.ts`, `apps/api/src/http/plugins/rate-limit.ts`, `apps/api/test/unit/idempotency-and-rate-limit.unit.test.ts` | `pnpm test:unit && pnpm typecheck` |
| `SLICE-L2-04` — Server Assembly & PG16 Integration Suite (`L2-T01..03`) | `pending` | `SLICE-L2-02`, `SLICE-L2-03` | `apps/api/src/server.ts`, `apps/api/test/integration/l2-backend-core.integration.test.ts` | `pnpm lint && pnpm typecheck && pnpm test` |
