---
layer_id: "L4"
layer: "infra-and-quality"
status: "done"
depends_on:
  - "L1"
  - "L2"
  - "L3"
blocks:
  - "US-WB3-03"
traces_to:
  - "docs/foundation/03-architecture-and-contracts.md"
  - "docs/foundation/05-quality-and-gate0.md"
  - "adr/ADR-001-web-3d-typescript-stack.md"
  - "adr/ADR-002-deterministic-shared-simulation-engine.md"
---

# `L4` — `Infra & Quality`

> Target path: `docs/backlog/00-platform-layers/L4-infra-and-quality.md`.
> Wires ephemeral PostgreSQL integration testing, Playwright E2E + `axe-core`
> multi-viewport verification, architectural boundary lint rules, and OTel/Sentry hooks.

## 1. Layer Objective & Scope Fence

- **Objective:** Operationalize all 5 verification tiers in `05-quality-and-gate0.md` §1 plus non-blocking Sentry/OpenTelemetry hooks and synthetic non-PII botanical test fixtures.
- **In-Scope:** Local `docker-compose.yml` (PostgreSQL 16 + restricted app DB role), root `pnpm lint`, `pnpm typecheck`, `pnpm test:unit`, `pnpm test:integration`, `pnpm test:contract`, `pnpm test:e2e` (Playwright + `@axe-core/playwright` across `1440x900`, `1152x800`, `390x844`), `packages/sim-engine` import boundary lint rule, synthetic botanical fixture factory, and non-blocking Sentry/OTel SDK adapters.
- **Out-of-Scope:** Production cloud vendor IaC and deploy pipelines (deferred to `/command-devops` once `ASM-PROJ-005` is confirmed).

## 2. Atomic Layer Tasks

- [x] **L4-T01**: Configure Docker Compose PostgreSQL 16, Vitest unit/integration/contract runners, and `sim-engine` boundary linter
  - **Owned paths:** `docker-compose.yml`, `vitest.workspace.ts`, `eslint.config.mjs`, `packages/contracts/test-fixtures/**`
  - **Observable exit evidence:** `pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:contract && pnpm test:integration` execute deterministically using isolated schemas/rollbacks and synthetic botanical fixtures; ESLint fails if `packages/sim-engine` imports React, Three.js, Next.js, Fastify, Drizzle, or `Math.random`.
  - **Depends-on:** `L1`, `L2`, `L3`
  - **Notes / Open decisions:** `05-quality-and-gate0.md` §1, `03-architecture-and-contracts.md` §2.

- [x] **L4-T02**: Wire Playwright E2E + `@axe-core/playwright` WCAG AA suite across all 3 responsive viewport bands
  - **Owned paths:** `apps/web/playwright.config.ts`, `apps/web/e2e/smoke-a11y.spec.ts`
  - **Observable exit evidence:** `pnpm test:e2e` runs headless Chromium across `1440x900` (`>=1280px`), `1152x800` (`1024–1279px`), and `390x844` (`<1024px`) with zero Critical/Serious `axe-core` violations on shell landmarks.
  - **Depends-on:** `L4-T01`
  - **Notes / Open decisions:** `04-ux-and-screens.md` §4, `05-quality-and-gate0.md` §1.

- [x] **L4-T03**: Add non-blocking Sentry & OpenTelemetry client/server instrumentation adapters with `2s` flush timeout
  - **Owned paths:** `apps/api/src/infrastructure/telemetry/**`, `apps/web/src/lib/telemetry/**`
  - **Observable exit evidence:** Unit/contract test verifies telemetry drops silently without blocking API responses or leaking PII when `SENTRY_DSN` / `OTEL_EXPORTER_OTLP_ENDPOINT` are unset or unreachable (`2s` timeout).
  - **Depends-on:** `L2`, `L3`
  - **Notes / Open decisions:** `03-architecture-and-contracts.md` §4 & §5.

## 3. Layer Exit Evidence (`DEV_COMPLETE`)

Record only observed results before marking `status: done` here and `[x]` in
`docs/backlog/README.md`:

- **Lane & Trigger:** Full (`T1` expected diff > 250 lines / > 8 files; `T4` new telemetry instrumentation adapters and shared synthetic botanical fixture contract)
- **Verification Executed:** `docker compose config` PASS (exit 0) · `pnpm lint` PASS · `pnpm typecheck` PASS (4 workspace projects) · `pnpm i18n:check` PASS (84 keys) · `pnpm test:unit` PASS (8 files / 69 tests, incl. 13 ESLint boundary probes, 3 infra-config checks, 22 API telemetry tests) · `pnpm test:contract` PASS (2 files / 11 tests, incl. 4 synthetic fixture tests) · `pnpm test:web` PASS (7 files / 52 tests, incl. 14 web telemetry tests) · `pnpm test:integration` PASS (2 files / 11 tests) via ephemeral PG and twice consecutively against the same PostgreSQL 16 `DATABASE_URL` with 0 leftover isolated databases · `pnpm test:e2e` PASS 3/3 headless Chromium projects (`1440x900`, `1152x800`, `390x844`; zero Critical/Serious axe violations). Environment note: local Docker daemon was not running, so Compose was statically validated with `docker compose config`; `pnpm --filter @greenspace/web exec playwright install chromium` installed Chromium locally for E2E.
- **Review / Self-Check:** Gate 3 `code-reviewer` 2 rounds — Round 1: 0 Critical / 0 High; 3 Medium (`SEC-001` unmatched route-path telemetry leak, `REL-001` flush timeout queue cancellation, `REL-002` 4xx captured as telemetry errors) + `LEAN-001` dedup note + `SPEC-001` doc sync. All 3 Medium fixed with tests; `LEAN-001` recorded as accepted debt with `ponytail:` upgrade path; `SPEC-001` synced. Round 2: APPROVE — 0 Critical / 0 High / 0 Medium open; Pass D UI/a11y clean (pre-existing `LocaleSwitchButton` WCAG 2.5.3 defect fixed).
- **Artifacts / Touched Paths:** `docker-compose.yml`, `infra/postgres/init-app-role.sql`, `vitest.workspace.ts`, `package.json`, `eslint.config.mjs`, `.gitignore`, `packages/sim-engine/test/boundary-lint.unit.test.ts`, `packages/contracts/{package.json,tsconfig.json,test-fixtures/index.ts,test/test-fixtures.contract.test.ts}`, `apps/api/test/{unit/infra-config.unit.test.ts,unit/telemetry.unit.test.ts,integration/{ephemeral-pg.ts,l1-schema-and-audit.integration.test.ts,l2-backend-core.integration.test.ts}}`, `apps/api/src/{server.ts,infrastructure/telemetry/{index.ts,sanitize.ts}}`, `apps/web/{package.json,tsconfig.json,playwright.config.ts,e2e/smoke-a11y.spec.ts}`, `apps/web/src/{components/shells/LocaleSwitchButton.tsx,lib/telemetry/{index.ts,sanitize.ts}}`, `apps/web/test/{unit/{shells.test.tsx,telemetry.test.ts}}`, `pnpm-lock.yaml`, `CONTEXT.md`, `docs/features/{README.md,l4-infra-and-quality/README.md}`, `.specify/features/l4-infra-and-quality/**`
