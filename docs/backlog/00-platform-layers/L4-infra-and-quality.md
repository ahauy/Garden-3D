---
layer_id: "L4"
layer: "infra-and-quality"
status: "todo"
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

- [ ] **L4-T01**: Configure Docker Compose PostgreSQL 16, Vitest unit/integration/contract runners, and `sim-engine` boundary linter
  - **Owned paths:** `docker-compose.yml`, `vitest.workspace.ts`, `eslint.config.mjs`, `packages/contracts/test-fixtures/**`
  - **Observable exit evidence:** `pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:contract && pnpm test:integration` execute deterministically using isolated schemas/rollbacks and synthetic botanical fixtures; ESLint fails if `packages/sim-engine` imports React, Three.js, Next.js, Fastify, Drizzle, or `Math.random`.
  - **Depends-on:** `L1`, `L2`, `L3`
  - **Notes / Open decisions:** `05-quality-and-gate0.md` §1, `03-architecture-and-contracts.md` §2.

- [ ] **L4-T02**: Wire Playwright E2E + `@axe-core/playwright` WCAG AA suite across all 3 responsive viewport bands
  - **Owned paths:** `apps/web/playwright.config.ts`, `apps/web/e2e/smoke-a11y.spec.ts`
  - **Observable exit evidence:** `pnpm test:e2e` runs headless Chromium across `1440x900` (`>=1280px`), `1152x800` (`1024–1279px`), and `390x844` (`<1024px`) with zero Critical/Serious `axe-core` violations on shell landmarks.
  - **Depends-on:** `L4-T01`
  - **Notes / Open decisions:** `04-ux-and-screens.md` §4, `05-quality-and-gate0.md` §1.

- [ ] **L4-T03**: Add non-blocking Sentry & OpenTelemetry client/server instrumentation adapters with `2s` flush timeout
  - **Owned paths:** `apps/api/src/infrastructure/telemetry/**`, `apps/web/src/lib/telemetry/**`
  - **Observable exit evidence:** Unit/contract test verifies telemetry drops silently without blocking API responses or leaking PII when `SENTRY_DSN` / `OTEL_EXPORTER_OTLP_ENDPOINT` are unset or unreachable (`2s` timeout).
  - **Depends-on:** `L2`, `L3`
  - **Notes / Open decisions:** `03-architecture-and-contracts.md` §4 & §5.

## 3. Layer Exit Evidence (`DEV_COMPLETE`)

Record only observed results before marking `status: done` here and `[x]` in
`docs/backlog/README.md`:

- **Lane & Trigger:** `<Fast | Full (T# reason)>`
- **Verification Executed:** `<Commands and pass/fail summary>`
- **Review / Self-Check:** `<Zero unresolved Critical findings>`
- **Artifacts / Touched Paths:** `<Paths changed; Full feature folder if applicable>`
