# Domain & Infra Boundary Model — L4 Infra & Quality (`l4-infra-and-quality`)

## 1. Scope Delta (AS-IS → TO-BE)

- **AS-IS:** `pnpm lint`, `pnpm typecheck`, `pnpm test:unit`, `pnpm test:contract`, `pnpm test:integration`, and `pnpm test:web` exist in root `package.json` with ad-hoc `--config` + directory arguments. `eslint.config.mjs` restricts `sim-engine` imports but does not ban `Math.random`. No `docker-compose.yml`, no `vitest.workspace.ts`, no shared synthetic botanical fixtures, no Playwright/`axe-core` E2E runner, and no Sentry/OpenTelemetry adapters. Integration tests reuse fixed rows against `DATABASE_URL` (not repeatable on a persistent DB).
- **TO-BE:** `docker-compose.yml` provides PostgreSQL 16 + restricted `greenspace_app` role; `vitest.workspace.ts` defines deterministic unit/contract/integration projects; integration test DB creation isolates each run; ESLint fails on forbidden `sim-engine` imports and `Math.random`; `packages/contracts/test-fixtures/**` exports synthetic botanical factories consumed by tests; `pnpm test:e2e` runs Playwright + `@axe-core/playwright` across 3 viewports; API and web telemetry adapters are non-blocking, PII-safe, 2s-timeout, silent-drop.

## 2. Business Rules (`BR-L4-001..006`)

| Rule ID | Statement | Traces To |
| --- | --- | --- |
| `BR-L4-001` | Local PostgreSQL 16 via `docker-compose.yml` exposes the `postgres:16-alpine` service with a healthcheck, persistent volume, and a restricted `greenspace_app` role (`NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`, no `audit_logs` UPDATE/DELETE). Integration test runs isolate their database state from persistent data. | `05-quality-and-gate0.md` §1, `03-architecture-and-contracts.md` §2, `L4-T01` |
| `BR-L4-002` | `pnpm lint`, `pnpm typecheck`, `pnpm test:unit`, `pnpm test:contract`, `pnpm test:integration` must execute deterministically through `vitest.workspace.ts` projects. `packages/sim-engine` ESLint rules reject imports of React, Three.js, Next.js, Fastify, Drizzle, pg, or references to `Math.random`. | `03-architecture-and-contracts.md` §2, `05-quality-and-gate0.md` §1, `ADR-002`, `L4-T01` |
| `BR-L4-003` | Shared synthetic botanical fixtures (`PlantSpecies`, `SpaceTemplate`, `CareScenario`, synthetic accounts) use reserved `.test` email domains, bilingual `vi-VN`/`en-US` content, integer basis points `0..10000`, contain zero real PII/secrets, and are deterministic from an explicit slug/suffix. | `05-quality-and-gate0.md` §1 Test Data & Privacy Policy, `L4-T01` |
| `BR-L4-004` | `pnpm test:e2e` runs headless Chromium at `1440x900` (`>=1280px`), `1152x800` (`1024–1279px`), and `390x844` (`<1024px`), asserting shell landmarks (`header`, `main`, `footer`), `html[lang]`, zero horizontal overflow, and zero Critical/Serious `axe-core` violations. | `05-quality-and-gate0.md` §1, `04-ux-and-screens.md` §4, `L4-T02` |
| `BR-L4-005` | API and web telemetry adapters capture errors and latency into Sentry and OpenTelemetry transports with a non-blocking `2000ms` flush timeout; when `SENTRY_DSN` / `OTEL_EXPORTER_OTLP_ENDPOINT` (or `NEXT_PUBLIC_*` browser aliases) are unset/invalid or the collector is unreachable, telemetry is dropped silently and never blocks or throws. | `03-architecture-and-contracts.md` §4–§5, `L4-T03` |
| `BR-L4-006` | Telemetry payloads are sanitized before transmission: emails masked to `<first>***@<domain>`, tokens/cookies/secrets/display names redacted, and raw stack traces never sent to end users or stored in payload extras. | `03-architecture-and-contracts.md` §3–§4, `05-quality-and-gate0.md` §1, `L4-T03` |

## 3. Telemetry Lifecycle (Mermaid)

```mermaid
stateDiagram-v2
  [*] --> Disabled: env unset / invalid URL or DSN
  [*] --> Ready: valid Sentry DSN and/or OTLP endpoint
  Disabled --> Disabled: captureError / recordLatency (no-op)
  Ready --> Queued: captureError / recordLatency (sanitized)
  Queued --> Flushing: async flush scheduled
  Flushing --> Ready: 2xx / non-2xx or network error (drop silently)
  Flushing --> Ready: timeout after 2000ms (abort + drop silently)
  Ready --> [*]: shutdown flush completes or times out
```

## 4. Verification Matrix (Role / Tier × Check)

| Tier | Identity | Scope | Deterministic Guarantee |
| --- | --- | --- | --- |
| Static (lint/typecheck) | CI / developer | `eslint.config.mjs`, strict TS | `sim-engine` boundary probe test asserts ESLint fails on forbidden imports/`Math.random` |
| Unit (Vitest) | CI / developer | `packages/sim-engine/test`, `apps/api/test/unit` (incl. telemetry) | Isolated pure tests, injected fake timers/transports |
| Contract (Vitest) | CI / developer | `packages/contracts/test` (incl. fixture factory) | Zod validation + deterministic fixture outputs |
| Integration (Vitest + PG16) | `greenspace_app` inside `SET LOCAL ROLE`; admin for migrations | `apps/api/test/integration` | Per-run isolated database create/migrate/drop; synthetic fixtures |
| E2E / A11y | Anonymous browser | `apps/web/e2e/smoke-a11y.spec.ts` | Headless Chromium, fixed server port, 3 viewport projects |

## 5. Logical ERD (Existing Catalog Entities Touched by Fixtures — No Schema Delta)

```mermaid
erDiagram
  USER ||--o{ GROWING_SPACE : owns
  SPACE_TEMPLATE ||--o{ GROWING_SPACE : instantiates
  PLANT_SPECIES ||--o{ PLANT_INSTANCE : defines
  SPACE_TEMPLATE ||--o{ CARE_SCENARIO : stages
  CARE_SCENARIO }o--|| PLANT_SPECIES : allowed_species_ids
  USER {
    uuid id
    string email "synthetic *.test only"
    string ageGateMode
  }
  PLANT_SPECIES {
    string slug UK
    string category
    jsonb i18nContent "vi-VN + en-US"
    jsonb careThresholds "integer basis points"
  }
  SPACE_TEMPLATE {
    string slug UK
    enum environmentType
    int maxPlantSlots "1..16"
    jsonb i18nContent
    jsonb microclimateDefaults
  }
  CARE_SCENARIO {
    string slug UK
    jsonb allowedSpeciesIds "non-empty"
    jsonb initialState
    jsonb winConditions
    jsonb i18nContent
  }
```

No PII columns added. No schema migration, so `T2` does not apply.

## 6. Module Boundaries & Dependency Direction

- `packages/contracts/test-fixtures/**` exports pure factory functions via `@greenspace/contracts/test-fixtures`; depends only on local constants/types (no DB, no Node-only, no framework imports).
- `apps/api/src/infrastructure/telemetry/**` depends on `../../logging/logger.js` sanitizer and standard Web `fetch`/`AbortController` (injectable); `server.ts` optionally consumes it through `CreateApiServerOptions.telemetry`.
- `apps/web/src/lib/telemetry/**` is browser-safe (no Node imports, no `apps/api`), uses local sanitizer and injectable `fetchImpl`/`env`.
- `apps/web/playwright.config.ts` is Node-side test tooling only; `e2e/**` never imported by app runtime.
- Out-of-scope: production cloud IaC/deploy pipelines (`ASM-PROJ-005`, deferred to `/command-devops`), actual production Sentry project provisioning, and feature-specific E2E journeys (`US-*`).

## 7. UX States & NFRs

- No new UI screens; E2E smoke covers existing `SHELL-01` home shell across 3 viewports.
- NFR budgets: telemetry flush timeout `2000ms`; telemetry must not add any blocking latency to API responses (`onResponse` hook fire-and-forget); E2E per-viewport axe scan deterministic; integration DB lifecycle leaves zero residual database.
- Security: no secret values in repo/compose defaults beyond local dev placeholders; telemetry drops raw PII before enqueue; `.env` ignored.
