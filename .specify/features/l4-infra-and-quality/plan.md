# Implementation Plan — L4 Infra & Quality (`l4-infra-and-quality`)

- **Status:** `APPROVED` (Auto-approved: pre-Gate-2 consistency check passed — `0` orphan REQs, `0` contradictions, disjoint slice files)
- **Approved Date:** `2026-12-31`

## 1. Vertical Slice Architecture

Execution is split into 3 dependency-ordered slices matching `L4-T01..T03`:

1. **SLICE-L4-01 (`L4-T01` — Data Plane, Runner, Boundary Linter & Synthetic Fixtures):**
   - Create `docker-compose.yml` (PostgreSQL 16 service + healthcheck + volume + inline restricted `greenspace_app` role init config).
   - Create `vitest.workspace.ts` (`unit`, `contract`, `integration` projects) and update root `package.json` scripts (`test:unit`/`test:contract`/`test:integration` via `--project`, add `test:e2e`).
   - Update `eslint.config.mjs` `packages/sim-engine` block with `Math.random` restrictions; add `packages/sim-engine/test/boundary-lint.unit.test.ts` running ESLint programmatically on forbidden/clean probes.
   - Create `packages/contracts/test-fixtures/index.ts` (+ package export / tsconfig include) and `packages/contracts/test/test-fixtures.contract.test.ts`.
   - Update `apps/api/test/integration/ephemeral-pg.ts` to create/drop a unique isolated database per run when `DATABASE_URL` is set; update `l1`/`l2` integration tests to seed via synthetic fixture factories.
   - Add `apps/api/test/unit/infra-config.unit.test.ts` verifying compose/workspace/script contract shapes.
   - Verify: `pnpm lint`, `pnpm typecheck`, `pnpm test:unit`, `pnpm test:contract`, `pnpm test:integration` (twice with same `DATABASE_URL` if available), `docker compose config`.

2. **SLICE-L4-02 (`L4-T02` — Playwright E2E + `axe-core` Across 3 Viewports):**
   - Install `@playwright/test` and `@axe-core/playwright` as devDependencies of `@greenspace/web` (`pnpm --filter @greenspace/web add -D ...`).
   - Create `apps/web/playwright.config.ts` (3 projects at `1440x900`, `1152x800`, `390x844`; headless Chromium; deterministic port `3210`/`E2E_PORT`; `webServer` starting Next dev).
   - Create `apps/web/e2e/smoke-a11y.spec.ts` (landmarks, `html[lang]`, zero overflow, zero page errors, zero Critical/Serious `axe-core` violations).
   - Update `apps/web/package.json` `test:e2e` script and `apps/web/tsconfig.json` include for `playwright.config.ts` + `e2e/**/*.ts`.
   - Verify: `pnpm --filter @greenspace/web test:e2e` (and root `pnpm test:e2e` after slice 1), `pnpm typecheck`.

3. **SLICE-L4-03 (`L4-T03` — Non-blocking Sentry/OTel Adapters + Server Hooks):**
   - Create `apps/api/src/infrastructure/telemetry/sanitize.ts` + `index.ts` (queued Sentry + OTel adapters, 2000ms default timeout, injectable fetch, PII masking/redaction, silent drop, composite `createTelemetry`).
   - Wire optional `telemetry` into `apps/api/src/server.ts` (`onError` capture, `onResponse` latency, `onClose` bounded flush; zero response-path await).
   - Create `apps/web/src/lib/telemetry/sanitize.ts` + `index.ts` (browser-safe mirror reading `NEXT_PUBLIC_*` aliases).
   - Create `apps/api/test/unit/telemetry.unit.test.ts` and `apps/web/test/unit/telemetry.test.ts` covering unset env, invalid config, unreachable/hanging collector timeout, PII/secret masking, non-blocking Fastify response + bounded close, queue cap, no unhandled rejections.
   - Verify: `pnpm test:unit`, `pnpm test:web`, `pnpm lint`, `pnpm typecheck`.

## 2. Dependencies & Sequencing

- `SLICE-L4-01` is the foundation (root config/scripts/fixtures) and runs first inline. `SLICE-L4-02` and `SLICE-L4-03` have disjoint file ownership (`apps/web/playwright*`/`e2e`/web `package.json`+lockfile vs `apps/api/src/...telemetry`+`server.ts`, `apps/web/src/lib/telemetry/**`+web tests) and can run **in parallel** after slice 1.
- New dependencies allowed: `@playwright/test`, `@axe-core/playwright` only (confirmed Gate 0 stack `05-quality-and-gate0.md` §1; no telemetry SDK packages added — adapters use standard `fetch` + injectable transport per minimal-code ladder).
- Reused helpers: `apps/api/src/infrastructure/logging/logger.ts` (`sanitizeLogValue`, `maskSensitiveString`), `apps/api/test/integration/ephemeral-pg.ts`, existing `apps/web` Vitest config and home shell.

## 3. Risks & Mitigations

- Hanging telemetry fetch → abort timer + `Promise.race` timeout on `flush`; tests inject short timeouts while asserting `DEFAULT_TELEMETRY_TIMEOUT_MS === 2000`.
- PII leak → sanitize at enqueue boundary (before queue) using logger rules; tests assert zero raw emails/tokens/display names in sent bodies.
- Persistent DB pollution → per-run isolated DB create/drop in `startTestDatabase()`.
- Playwright flake → dedicated port, readiness via `webServer.url`, headless Chromium, `reuseExistingServer` only outside CI.
- Existing test regressions → zero schema/API/UI contract changes; existing tests remain green; backward-compatible script names preserved.

## 4. Pre-Gate-2 Consistency Check

- **Orphan REQs:** `0` (`REQ-L4-001..009` all map to tasks in `tasks.md` and tests in `test-plan.md`).
- **Contradictions:** `0` (compose role mirrors L1 migration; lint rules match ADR-002; viewports match 04 §4; 2s/silent-drop/PII match 03 §4–§5).
- **Disjoint Ownership:** `SLICE-L4-01` (root config + sim-engine test + contracts fixtures + api integration tests/unit infra test), `SLICE-L4-02` (`apps/web/playwright.config.ts`, `apps/web/e2e/**`, `apps/web/package.json`, `apps/web/tsconfig.json`, `pnpm-lock.yaml`), `SLICE-L4-03` (`apps/api/src/infrastructure/telemetry/**`, `apps/api/src/server.ts`, `apps/api/test/unit/telemetry.unit.test.ts`, `apps/web/src/lib/telemetry/**`, `apps/web/test/unit/telemetry.test.ts`). No shared files across parallel slices (`SLICE-L4-02` ↔ `SLICE-L4-03` disjoint).
