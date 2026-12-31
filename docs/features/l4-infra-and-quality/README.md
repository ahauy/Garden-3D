# L4 — Infra & Quality (`l4-infra-and-quality`)

> **Status**: `DEV_COMPLETE` (Gate 1..4 passed, `2026-12-31`) · **Shard**: [L4-infra-and-quality.md](../../backlog/00-platform-layers/L4-infra-and-quality.md) · **Spec**: [spec.md](../../../.specify/features/l4-infra-and-quality/spec.md)

## 1. What & Why

`L4 — Infra & Quality` operationalizes all 5 verification tiers from `docs/foundation/05-quality-and-gate0.md` §1 and the observability/fallback contract from `docs/foundation/03-architecture-and-contracts.md` §4–§5 before feature stories begin:

1. **Data Plane, Test Runners, Boundary Linter & Synthetic Fixtures (`L4-T01`)**: `docker-compose.yml` runs `postgres:16-alpine` with healthcheck, persistent volume `greenspace_pgdata`, and restricted role `greenspace_app` (`NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`) matching `0001_l1_audit_logs_permissions.sql`; `vitest.workspace.ts` defines `unit` / `contract` / `integration` projects wired to root scripts; `apps/api/test/integration/ephemeral-pg.ts` creates and drops a unique isolated database per run when `DATABASE_URL` is set (ephemeral local `initdb`/`pg_ctl` cluster fallback when unset); `eslint.config.mjs` rejects forbidden framework/DB imports and `Math.random` (dot, computed, `globalThis.Math` variants) in `packages/sim-engine`; and `@greenspace/contracts/test-fixtures` provides pure deterministic, bilingual, `.test`-only synthetic botanical/account factories used by contract and integration tests.
2. **Playwright E2E + `axe-core` Across 3 Viewports (`L4-T02`)**: `pnpm test:e2e` runs headless Chromium at `1440x900` (`>=1280px`), `1152x800` (`1024–1279px`), and `390x844` (`<1024px`, mobile/touch), asserting visible `header`/`main`/`footer` landmarks, `html[lang="vi-VN"]`, zero horizontal overflow, zero page errors, and zero `critical`/`serious` `axe-core` WCAG AA violations. Also fixed a pre-existing `LocaleSwitchButton` WCAG 2.5.3 `label-content-name-mismatch` defect exposed by the gate.
3. **Non-blocking Sentry / OpenTelemetry Adapters (`L4-T03`)**: API (`apps/api/src/infrastructure/telemetry/**`) and browser-safe web (`apps/web/src/lib/telemetry/**`) adapters queue sanitized error/latency events and POST to Sentry store / OTLP `/v1/traces` with a `2000ms` abort timeout, bounded queue (`32`, dropping oldest), injectable transport, recursive PII/secret redaction before enqueue (emails masked, tokens/cookies/authorization/display names redacted, stacks stripped), and silent drop when env is unset/invalid/unreachable. `createApiServer` accepts optional `telemetry`; `onError` / `onResponse` hooks never await telemetry on the response path and `onClose` flushes bounded by `2000ms`.

## 2. Verification Commands

```bash
docker compose config
pnpm lint
pnpm typecheck
pnpm i18n:check
pnpm test:unit
pnpm test:contract
pnpm test:integration
pnpm test:web
pnpm test:e2e
```

- One-time browser setup for fresh E2E environments: `pnpm --filter @greenspace/web exec playwright install chromium`.
- Optional repeated-run isolation check: run `pnpm test:integration` twice with the same `DATABASE_URL`; each run creates and drops its own database.

## 3. Architecture & Module Seams

| Path | Responsibility | Key Exports |
| --- | --- | --- |
| [docker-compose.yml](../../../docker-compose.yml), [infra/postgres/init-app-role.sql](../../../infra/postgres/init-app-role.sql) | Local PG16 service, healthcheck, volume, and restricted `greenspace_app` role bootstrap | Compose service `postgres` |
| [vitest.workspace.ts](../../../vitest.workspace.ts) | `unit` / `contract` / `integration` Vitest workspace projects | Workspace default export (`--project unit\|contract\|integration`) |
| [packages/contracts/test-fixtures/index.ts](../../../packages/contracts/test-fixtures/index.ts) | Deterministic synthetic botanical/account fixtures + Zod schemas | `createSyntheticAccount`, `createSyntheticPlantSpecies`, `createSyntheticSpaceTemplate`, `createSyntheticCareScenario`, `createSyntheticBotanicalFixtureSet`, schemas, constants |
| [apps/api/test/integration/ephemeral-pg.ts](../../../apps/api/test/integration/ephemeral-pg.ts) | Per-run isolated PG database lifecycle (or ephemeral cluster fallback) | `startTestDatabase`, `TestDatabaseHandle` |
| [apps/web/playwright.config.ts](../../../apps/web/playwright.config.ts), [apps/web/e2e/smoke-a11y.spec.ts](../../../apps/web/e2e/smoke-a11y.spec.ts) | 3-viewport headless Chromium smoke + WCAG AA axe scan | Playwright projects `desktop-1440x900`, `compact-1152x800`, `mobile-390x844` |
| [apps/api/src/infrastructure/telemetry/index.ts](../../../apps/api/src/infrastructure/telemetry/index.ts), [sanitize.ts](../../../apps/api/src/infrastructure/telemetry/sanitize.ts) | API Sentry/OTel adapters, bounded queue, timeout, sanitization | `createSentryAdapter`, `createOtelAdapter`, `createTelemetry`, `DEFAULT_TELEMETRY_TIMEOUT_MS`, `DEFAULT_TELEMETRY_MAX_QUEUE`, `parseSentryDsn`, `resolveOtelTracesUrl` |
| [apps/web/src/lib/telemetry/index.ts](../../../apps/web/src/lib/telemetry/index.ts), [sanitize.ts](../../../apps/web/src/lib/telemetry/sanitize.ts) | Browser-safe web telemetry adapters + mirror sanitizer | `createSentryAdapter`, `createOtelAdapter`, `createWebTelemetry`, sanitizer helpers |
| [apps/api/src/server.ts](../../../apps/api/src/server.ts) | Optional telemetry hook wiring on Fastify server | `CreateApiServerOptions.telemetry` |

## 4. Operational Notes & Boundary Enforcement

- **Environment variable names (values never committed):** API reads `SENTRY_DSN` and `OTEL_EXPORTER_OTLP_ENDPOINT`; web reads `NEXT_PUBLIC_SENTRY_DSN` / `NEXT_PUBLIC_OTEL_EXPORTER_OTLP_ENDPOINT` with non-public alias fallback. Unset or malformed values make telemetry a zero-network no-op.
- **Telemetry safety:** defaults are `2000ms` flush timeout and `32`-entry queue; all payloads are sanitized before enqueue; collector hangs/errors/non-2xx and shutdown flush timeouts are dropped silently and never block or fail API responses.
- **Fixture policy:** `@greenspace/contracts/test-fixtures` emits synthetic `.test` emails, bilingual `vi-VN`/`en-US` copy, and bounded integer basis points only — never real PII, secrets, tokens, or production dumps.
- **Out of scope:** production cloud IaC/deploy pipelines (`ASM-PROJ-005`, deferred to `/command-devops`), real Sentry/OTel collector provisioning, real 6–8 species botanical roster (`US-SIM-03`), feature-specific E2E journeys.
- **Notes:** Vitest 3 emits a deprecation notice for `vitest.workspace.ts` (kept to match the L4 shard contract); future toolchain upgrade can migrate to `test.projects` without changing root commands. `docker compose config` validated the Compose file statically; the local Docker daemon was not running, so `docker compose up` was not exercised in this environment. Integration runs were verified on a real local PostgreSQL 16 cluster via `DATABASE_URL` as well as the ephemeral cluster fallback.
