# Intake & Lane Escalation — L4 Infra & Quality (`l4-infra-and-quality`)

- **Item:** `L4` — Infra & Quality (`docs/backlog/00-platform-layers/L4-infra-and-quality.md`)
- **Date:** `2026-12-31`
- **Lane:** `Full`
- **Escalation Triggers:**
  - `T1`: Expected diff exceeds `250` lines and `8` files (Docker Compose PG16, Vitest workspace runners, ESLint boundary rule, shared synthetic fixtures, Playwright + `axe-core` E2E suite, API + web telemetry adapters and tests).
  - `T4`: Introduces new telemetry instrumentation service adapters (`apps/api/src/infrastructure/telemetry/**`, `apps/web/src/lib/telemetry/**`) and a shared synthetic botanical fixture factory contract (`packages/contracts/test-fixtures/**`).
- **Dependencies Verified:** `L1` (`done`), `L2` (`done`), `L3` (`done`).
- **Inherited Evidence (Reused Without Re-Elicitation):**
  - `docs/foundation/03-architecture-and-contracts.md` §2, §4, §5 (`SIGNED-OFF v1.1`)
  - `docs/foundation/05-quality-and-gate0.md` §1 (`SIGNED-OFF v1.1`)
  - `docs/foundation/04-ux-and-screens.md` §4 (`SIGNED-OFF v1.1`)
  - `adr/ADR-001-web-3d-typescript-stack.md`, `adr/ADR-002-deterministic-shared-simulation-engine.md`
  - Existing `apps/api/test/integration/ephemeral-pg.ts`, `eslint.config.mjs`, `vitest.config.ts`, root `package.json`.
- **Open Business Assumptions (`ASM-`):** `0` (all verification tiers, viewport bands, privacy masking rules, telemetry fallback timeout, and stack choices are settled in signed-off Gate 0 documents).
