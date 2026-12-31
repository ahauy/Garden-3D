# Tasks — L4 Infra & Quality (`l4-infra-and-quality`)

- **Status:** `APPROVED`
- **Date:** `2026-12-31`

## Slice 1 — Docker Compose PG16, Vitest Workspace, Boundary Linter & Synthetic Fixtures (`L4-T01`)

- [x] `T-L4-01` Create `docker-compose.yml` (`postgres:16-alpine`, healthcheck, named volume, restricted `greenspace_app` role init) and `apps/api/test/unit/infra-config.unit.test.ts` contract-shape checks (`REQ-L4-001`)
- [x] `T-L4-02` Create `vitest.workspace.ts` (`unit`/`contract`/`integration`) and update root `package.json` scripts (`--project` runners + `test:e2e`); update `apps/api/test/integration/ephemeral-pg.ts` for per-run isolated database create/drop (`REQ-L4-002`)
- [x] `T-L4-03` Extend `eslint.config.mjs` `sim-engine` block (Math.random dot/computed/globalThis restrictions) and add `packages/sim-engine/test/boundary-lint.unit.test.ts` ESLint probe tests (`REQ-L4-003`)
- [x] `T-L4-04` Create `packages/contracts/test-fixtures/index.ts` (Zod schemas + deterministic synthetic account/species/template/scenario/fixture-set builders), package subpath export, tsconfig include, and `packages/contracts/test/test-fixtures.contract.test.ts` (`REQ-L4-004`)
- [x] `T-L4-05` Update `apps/api/test/integration/l1-schema-and-audit.integration.test.ts` and `l2-backend-core.integration.test.ts` to seed through `@greenspace/contracts/test-fixtures`; verify repeated `pnpm test:integration` runs against same `DATABASE_URL` (`REQ-L4-005`)
- [x] `T-L4-06` Run slice 1 verification: `pnpm lint`, `pnpm typecheck`, `pnpm test:unit`, `pnpm test:contract`, `pnpm test:integration` (×2 with `DATABASE_URL`), `docker compose config` (`REQ-L4-001..005`)

## Slice 2 — Playwright E2E + `axe-core` Across 3 Viewports (`L4-T02`)

- [x] `T-L4-07` Install `@playwright/test` + `@axe-core/playwright` devDependencies in `apps/web`, create `apps/web/playwright.config.ts` (3 viewport projects, headless Chromium, `webServer`), `apps/web/e2e/smoke-a11y.spec.ts`, update `apps/web/package.json` `test:e2e` script & `apps/web/tsconfig.json` includes (`REQ-L4-006`)
- [x] `T-L4-08` Run `pnpm --filter @greenspace/web test:e2e` + `pnpm typecheck` and confirm 3 viewport projects pass with zero Critical/Serious axe violations (`REQ-L4-006`)

## Slice 3 — Non-blocking Sentry/OTel Adapters (`L4-T03`)

- [x] `T-L4-09` Implement `apps/api/src/infrastructure/telemetry/{sanitize.ts,index.ts}` (queued Sentry/OTel adapters, `DEFAULT_TELEMETRY_TIMEOUT_MS = 2000`, injectable transport, PII masking, silent drop) and wire `CreateApiServerOptions.telemetry` hooks in `apps/api/src/server.ts` (`REQ-L4-007`, `REQ-L4-009`)
- [x] `T-L4-10` Implement `apps/web/src/lib/telemetry/{sanitize.ts,index.ts}` browser-safe mirror (`NEXT_PUBLIC_*` env resolution, bounded queue, silent drop) (`REQ-L4-008`, `REQ-L4-009`)
- [x] `T-L4-11` Add `apps/api/test/unit/telemetry.unit.test.ts` and `apps/web/test/unit/telemetry.test.ts` (unset/invalid env → zero network; unreachable/hanging → bounded silent flush; PII masking/redaction; non-blocking Fastify response/close; queue cap) (`REQ-L4-007..009`)

## Review, Docs & Closeout (Full Lane Gates 3–4)

- [x] `T-L4-12` Gate 3 adversarial review (`code-reviewer` Pass A + Pass B + Pass C if > 300 lines; fix findings; zero unresolved Critical)
- [x] `T-L4-13` Gate 4 documentation (`docs/features/l4-infra-and-quality/README.md`, index row in `docs/features/README.md`, `CONTEXT.md` module map sync, feature CHANGELOG)
- [x] `T-L4-14` Final verification (`pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:contract && pnpm test:integration && pnpm test:web && pnpm test:e2e`), mark shard `status: done` + README `[x]`, run `metrics.mjs end --review-rounds <n>`
