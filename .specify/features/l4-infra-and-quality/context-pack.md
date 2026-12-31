# Context Pack — `l4-infra-and-quality`

**Phase written:** `2` · **Updated:** `2026-12-31` · **Lane:** `Full`

---

## 1. Scope

Deliver `L4` Infra & Quality: `docker-compose.yml` (PostgreSQL 16 + restricted `greenspace_app` role), `vitest.workspace.ts` runners + per-run isolated integration DB, `packages/sim-engine` ESLint boundary incl. `Math.random` + probe test, shared synthetic botanical fixtures (`@greenspace/contracts/test-fixtures`), Playwright + `@axe-core/playwright` E2E across `1440x900`/`1152x800`/`390x844`, and non-blocking Sentry/OTel adapters for API and web with `2000ms` flush timeout, PII masking, silent drop. Out of scope: cloud IaC/deploy pipelines, real Sentry/OTel collector provisioning, real species roster, feature journeys, UI redesign.

## 2. Ids in play

| Id | Type | One-line meaning |
| --- | --- | --- |
| `BR-L4-001`..`006` | business rules | PG16 compose + isolated tests; vitest workspace + sim-engine lint; synthetic fixtures; E2E 3 viewports + axe; non-blocking 2s telemetry; PII masking |
| `REQ-L4-001`..`009` | requirements | Verifiable infra/quality contracts mapping to `L4-T01..T03` |
| `US-L4-001`..`003` | stories | `L4-T01` infra/fixtures/lint, `L4-T02` Playwright/axe, `L4-T03` telemetry adapters |

## 3. Acceptance criteria

- [ ] `US-L4-001` — `docker compose config` valid with PG16 + restricted role; `vitest.workspace.ts` projects + root scripts; ESLint fails forbidden sim-engine imports & `Math.random`; fixtures `.test` only, bilingual, `0..10000` bp; repeated `pnpm test:integration` with same `DATABASE_URL` passes; `pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:contract && pnpm test:integration` all exit 0.
- [ ] `US-L4-002` — `pnpm test:e2e` headless Chromium at `1440x900`, `1152x800`, `390x844`; landmarks `header`/`main`/`footer` + `html[lang]="vi-VN"` + zero horizontal overflow + zero Critical/Serious `axe-core` violations.
- [ ] `US-L4-003` — API + web adapters: `DEFAULT_TELEMETRY_TIMEOUT_MS = 2000`; unset/invalid env → zero network; unreachable/hanging → silent flush within timeout; PII masked/redacted; Fastify response never awaits telemetry; `app.close()` bounded; bounded queue.

## 4. Contracts

| Surface | Shape | Notes |
| --- | --- | --- |
| Fixtures export | `@greenspace/contracts/test-fixtures` | `createSyntheticAccount`, `createSyntheticPlantSpecies`, `createSyntheticSpaceTemplate`, `createSyntheticCareScenario`, `createSyntheticBotanicalFixtureSet` + Zod schemas |
| Telemetry transport | `(url, { method:'POST', headers, body, signal }) => Promise<{ ok, status }>` | Default wraps global `fetch`; tests inject fakes |
| Telemetry client | `{ enabled, captureError(error, ctx?), recordLatency(span), flush(timeoutMs?) }` | `void` capturers never throw; `flush` defaults 2000ms, never rejects |
| Sentry endpoint | `${protocol}//${host}/api/${projectId}/store/` + `X-Sentry-Auth` | Sanitized `{ platform, level, message, timestamp, environment, tags, extra }` |
| OTLP endpoint | `${endpoint}/v1/traces` | OTLP JSON `resourceSpans` → `scopeSpans` → `spans` |
| API server option | `CreateApiServerOptions.telemetry?: TelemetryClient` | default `createTelemetry()`; hooks `onError`/`onResponse`/`onClose` |

## 5. Files to touch

| Path | Why |
| --- | --- |
| `docker-compose.yml`, `vitest.workspace.ts`, `package.json`, `eslint.config.mjs` | Root infra & lint config |
| `packages/contracts/test-fixtures/**`, `packages/contracts/package.json`, `packages/contracts/tsconfig.json`, `packages/contracts/test/test-fixtures.contract.test.ts` | Synthetic fixtures |
| `packages/sim-engine/test/boundary-lint.unit.test.ts` | Boundary lint probe |
| `apps/api/test/integration/ephemeral-pg.ts`, `apps/api/test/integration/l1-*.test.ts`, `l2-*.test.ts`, `apps/api/test/unit/infra-config.unit.test.ts` | Isolated DB + fixture usage + config checks |
| `apps/web/playwright.config.ts`, `apps/web/e2e/smoke-a11y.spec.ts`, `apps/web/package.json`, `apps/web/tsconfig.json` | Playwright + axe |
| `apps/api/src/infrastructure/telemetry/**`, `apps/api/src/server.ts`, `apps/api/test/unit/telemetry.unit.test.ts` | API telemetry + wiring + tests |
| `apps/web/src/lib/telemetry/**`, `apps/web/test/unit/telemetry.test.ts` | Web telemetry + tests |
| `CONTEXT.md`, `docs/features/l4-infra-and-quality/README.md`, `docs/features/README.md`, `.specify/features/l4-infra-and-quality/**`, `docs/backlog/00-platform-layers/L4-infra-and-quality.md`, `docs/backlog/README.md` | Gate 4 docs + closeout |

## 6. Open questions / assumptions

None (`0` open `ASM-`).

## 7. Do not re-derive

- No DB schema migration; no new HTTP route; no UI redesign.
- `packages/sim-engine` remains zero-dependency pure TypeScript (no `Math.random`).
- Telemetry never blocks responses and drops silently; never include raw PII/secrets tokens/display names in payloads.
- Use existing `sanitizeLogValue`/`maskSensitiveString` in API; mirror minimal rules in web.
- Viewports fixed: `1440x900`, `1152x800`, `390x844`; viewport bands from `04-ux-and-screens.md` §4.
- Integration DB isolation: create/drop unique database per run when `DATABASE_URL` is set; keep ephemeral cluster fallback.
