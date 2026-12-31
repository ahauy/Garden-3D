# Slice Plan — `l4-infra-and-quality`

- **Lane:** Full · **Date:** `2026-12-31`
- **Source of truth:** `.specify/features/l4-infra-and-quality/plan.md`, `tasks.md`, `context-pack.md`

| Slice | Task(s) | Owner | Files | Depends on | Verification |
| --- | --- | --- | --- | --- | --- |
| `SLICE-L4-01` | `L4-T01` | Implementation orchestrator (inline, foundation) | `docker-compose.yml`, `infra/postgres/init-app-role.sql`, `vitest.workspace.ts`, `package.json`, `eslint.config.mjs`, `packages/sim-engine/test/boundary-lint.unit.test.ts`, `packages/contracts/test-fixtures/index.ts`, `packages/contracts/package.json`, `packages/contracts/tsconfig.json`, `packages/contracts/test/test-fixtures.contract.test.ts`, `apps/api/test/integration/ephemeral-pg.ts`, `apps/api/test/integration/l1-schema-and-audit.integration.test.ts`, `apps/api/test/integration/l2-backend-core.integration.test.ts`, `apps/api/test/unit/infra-config.unit.test.ts` | `L1`, `L2`, `L3` | `docker compose config`, `pnpm lint`, `pnpm typecheck`, `pnpm test:unit`, `pnpm test:contract`, `pnpm test:integration` (×2 same `DATABASE_URL`) |
| `SLICE-L4-02` | `L4-T02` | `slice-implementer` subagent | `apps/web/playwright.config.ts`, `apps/web/e2e/smoke-a11y.spec.ts`, `apps/web/package.json`, `apps/web/tsconfig.json`, `pnpm-lock.yaml` | `SLICE-L4-01` (root `test:e2e` script) | `pnpm test:e2e`, `pnpm typecheck` |
| `SLICE-L4-03` | `L4-T03` | `slice-implementer` subagent | `apps/api/src/infrastructure/telemetry/**`, `apps/api/src/server.ts`, `apps/api/test/unit/telemetry.unit.test.ts`, `apps/web/src/lib/telemetry/**`, `apps/web/test/unit/telemetry.test.ts` | `SLICE-L4-01` | `pnpm test:unit`, `pnpm test:web`, `pnpm lint`, `pnpm typecheck` |

## Disjointness check

- `SLICE-L4-02` owns web test tooling/config/lockfile.
- `SLICE-L4-03` owns API telemetry + `server.ts` + web runtime telemetry + unit tests.
- No file appears in both parallel slices.
