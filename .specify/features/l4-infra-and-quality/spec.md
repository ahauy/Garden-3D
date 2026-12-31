# Technical Specification — L4 Infra & Quality (`l4-infra-and-quality`)

- **Feature / Layer:** `L4` (`l4-infra-and-quality`)
- **Baseline:** `.specify/features/l4-infra-and-quality/baseline.md` (`SIGNED-OFF v1.0`)
- **Inherited Architecture:** `docs/foundation/03-architecture-and-contracts.md` §2, §4, §5; `docs/foundation/05-quality-and-gate0.md` §1; `ADR-001`, `ADR-002`. No new public HTTP API or DB schema migration.

## 1. Data Plane & Test Runners (`REQ-L4-001`, `REQ-L4-002`, `BR-L4-001`)

- **`docker-compose.yml`** (repo root):
  - `name: greenspace-3d`; service `postgres` using `postgres:16-alpine`, local non-secret dev credentials (`POSTGRES_USER=postgres`, `POSTGRES_PASSWORD=postgres`, `POSTGRES_DB=greenspace_dev`), `5432:5432` port mapping, named volume `greenspace_pgdata:/var/lib/postgresql/data`, `healthcheck` `pg_isready -U postgres -d greenspace_dev`.
  - Inline `configs` init script creates restricted role `greenspace_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS` when absent; table grants/audit `REVOKE` remain owned by migration `0001_l1_audit_logs_permissions.sql`.
- **`vitest.workspace.ts`** (root, Vitest 3 `defineWorkspace`):
  - Project `unit`: `environment: 'node'`, includes `packages/sim-engine/test/**/*.test.ts`, `apps/api/test/unit/**/*.test.ts`.
  - Project `contract`: includes `packages/contracts/test/**/*.test.ts`.
  - Project `integration`: includes `apps/api/test/integration/**/*.test.ts`, timeout `60_000`.
  - Root scripts: `test:unit` → `vitest run --project unit`, `test:contract` → `vitest run --project contract`, `test:integration` → `vitest run --project integration`, `test:e2e` → `pnpm --filter @greenspace/web test:e2e`; keep `test:web`, `test`, `lint`, `typecheck`, `i18n:check`, `build:web`.
- **`apps/api/test/integration/ephemeral-pg.ts`** isolation:
  - When `DATABASE_URL` is unset: keeps ephemeral local cluster (`initdb`/`pg_ctl` temp dir).
  - When `DATABASE_URL` is set: connects to admin database `postgres` with same credentials, creates unique quoted identifier database `greenspace_test_<hex>` (validated `[a-z0-9_]`), returns connection URL pointing at it; `stop()` connects to admin DB and runs `DROP DATABASE IF EXISTS "<name>" WITH (FORCE)`.
  - Existing integration tests (`l1`, `l2`) run unchanged against the isolated DB and pass on repeated invocations with the same `DATABASE_URL`.

## 2. `sim-engine` Boundary Linter (`REQ-L4-003`, `BR-L4-002`)

- **`eslint.config.mjs`** `packages/sim-engine/**/*.ts` block keeps `no-restricted-imports` (React, Three.js, `@react-three/*`, Next.js, Fastify, Drizzle, `pg`, `@greenspace/api`, `@greenspace/web`) and adds:
  - `no-restricted-properties`: `Math.random` error.
  - `no-restricted-syntax`: error for member access of `random` on `Math` (dot or computed) and on `*.Math` / `globalThis.Math` chains so `Math['random']`, `globalThis.Math.random`, `globalThis.Math['random']` fail.
- **`packages/sim-engine/test/boundary-lint.unit.test.ts`** imports `ESLint` from `eslint`, constructs `new ESLint({ cwd: repoRoot })`, lints virtual text at `filePath: 'packages/sim-engine/src/__boundary_probe__.ts'`, asserts at least one error for each forbidden import (`react`, `three`, `@react-three/fiber`, `next`, `fastify`, `drizzle-orm`, `pg`) and for `Math.random()`, `Math['random']()`, `globalThis.Math.random()`, and asserts clean `sim-engine` code produces zero errors.

## 3. Synthetic Botanical Fixture Factory (`REQ-L4-004`, `REQ-L4-005`, `BR-L4-003`)

- **Package export:** `packages/contracts/package.json` adds `"./test-fixtures": { "types": "./test-fixtures/index.ts", "default": "./test-fixtures/index.ts" }`; `packages/contracts/tsconfig.json` includes `test-fixtures/**/*.ts`.
- **`packages/contracts/test-fixtures/index.ts`** (pure TypeScript + `zod`, zero DB/Node/framework imports):
  - Constants: `SYNTHETIC_EMAIL_DOMAIN = 'example.test'`, `SYNTHETIC_BP_MIN = 0`, `SYNTHETIC_BP_MAX = 10_000`, `SYNTHETIC_UUID_PLACEHOLDER_1/2`.
  - Zod schemas + inferred types: `SyntheticAccountSchema`, `SyntheticPlantSpeciesSchema`, `SyntheticSpaceTemplateSchema`, `SyntheticCareScenarioSchema`, `SyntheticBotanicalFixtureSetSchema` with `careThresholds` bounded integer `0..10000`, bilingual `i18nContent` requiring `vi-VN` + `en-US` non-empty names, non-empty `allowedSpeciesIds`, `maxPlantSlots` `1..16`, email ends `@example.test`.
  - Builders (deterministic from explicit `suffix`, default `'sample'`; accept overrides; never mutate caller input; return new objects):
    - `createSyntheticAccount(overrides?)` → `{ email: 'synthetic.<suffix>@example.test', displayName: 'Synthetic Learner <suffix>', role: 'player', locale: 'vi-VN', ageGateMode: 'self_16_plus', guardianConsentAt: null, status: 'active', deletionRequestedAt: null, purgeAfterAt: null }`.
    - `createSyntheticPlantSpecies(overrides?)` → `{ slug: 'synthetic-species-<suffix>', category: 'leafy', i18nContent: { 'vi-VN': {...}, 'en-US': {...} }, careThresholds: { moisture_bp: 4500, light_bp: 6000, nutrient_bp: 5000, pest_bp: 2000 }, status: 'draft' }`.
    - `createSyntheticSpaceTemplate(overrides?)` → `{ slug: 'synthetic-template-<suffix>', environmentType: 'balcony', maxPlantSlots: 4, i18nContent: {...}, microclimateDefaults: {...}, status: 'draft' }`.
    - `createSyntheticCareScenario({ suffix, spaceTemplateId, allowedSpeciesIds, ...overrides })` → `{ slug: 'synthetic-scenario-<suffix>', spaceTemplateId, allowedSpeciesIds: [...], initialState: {...}, winConditions: {...}, i18nContent: {...}, status: 'draft' }`; throws `RangeError` when `allowedSpeciesIds` empty or `spaceTemplateId` empty.
    - `createSyntheticBotanicalFixtureSet({ suffix? })` → `{ account, plantSpecies, spaceTemplate, careScenario }` using placeholder UUIDs for scenario FKs.
- **Contract test** `packages/contracts/test/test-fixtures.contract.test.ts`: validates schemas, deterministic suffix output, unique slugs per suffix, `.test` emails only, bilingual parity, basis point bounds, non-mutation of input overrides, rejection of invalid overrides via schema, and `RangeError` on empty scenario inputs.
- **Integration usage** (`REQ-L4-005`): `l1`/`l2` integration tests seed catalog/accounts via `@greenspace/contracts/test-fixtures` builders (overriding with real DB ids where FKs require).

## 4. Playwright E2E + `@axe-core/playwright` (`REQ-L4-006`, `BR-L4-004`)

- **Dependencies (web workspace devDependencies):** `@playwright/test`, `@axe-core/playwright` (confirmed Gate 0 stack). `apps/web/package.json` adds `"test:e2e": "playwright test"`.
- **`apps/web/playwright.config.ts`**:
  - `testDir: './e2e'`, `fullyParallel: false`, `headless: true`, `reporter: [['list']]`, `forbidOnly: !!process.env.CI`, retries `0` local / `1` CI.
  - Base URL `http://127.0.0.1:${E2E_PORT ?? 3210}`.
  - `webServer`: `pnpm exec next dev --hostname 127.0.0.1 --port <port>`, `url` = base URL, `reuseExistingServer: !process.env.CI`, `timeout: 120_000`.
  - Projects: `desktop-1440x900` (`1440x900`), `compact-1152x800` (`1152x800`), `mobile-390x844` (`390x844`, mobile + touch), each Chromium headless.
- **`apps/web/e2e/smoke-a11y.spec.ts`**:
  - Navigate `/`; assert `header`, `main`, `footer` visible; `html[lang]` = `vi-VN`; `document.documentElement.scrollWidth <= clientWidth` (zero horizontal overflow); zero page errors.
  - Run `new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()`; filter `impact === 'critical' || impact === 'serious'`; assert empty with readable violation summary.
- `apps/web/tsconfig.json` includes `playwright.config.ts` and `e2e/**/*.ts` so `pnpm typecheck` covers E2E code.

## 5. Telemetry Adapters (`REQ-L4-007..009`, `BR-L4-005`, `BR-L4-006`)

### 5.1 Shared contract (both apps)

- `DEFAULT_TELEMETRY_TIMEOUT_MS = 2000`; `DEFAULT_TELEMETRY_MAX_QUEUE = 32`.
- Injectable HTTP transport type:
  ```ts
  export interface TelemetryHttpRequest {
    readonly method: 'POST';
    readonly headers: Readonly<Record<string, string>>;
    readonly body: string;
    readonly signal: AbortSignal;
  }
  export type TelemetryFetch = (url: string, init: TelemetryHttpRequest) => Promise<{ readonly ok: boolean; readonly status: number }>;
  ```
  Default wraps global `fetch`. Tests inject fakes.
- `TelemetryClient` interface:
  - `readonly enabled: boolean`
  - `captureError(error: unknown, context?: Record<string, unknown>): void` (void, never throws)
  - `recordLatency(span: { name: string; durationMs: number; status?: 'ok' | 'error'; attributes?: Record<string, string | number | boolean> }): void` (void, never throws)
  - `flush(timeoutMs?: number): Promise<void>` (never rejects; resolves within `timeoutMs ?? 2000`)
- Sanitization before enqueue:
  - Text: mask emails (`a***@domain`), `Bearer ...` → `Bearer [REDACTED]`, session cookie tokens → `[REDACTED]`.
  - Records: redact sensitive keys (`sessiontoken`, `session_token`, `session_token_hash`, `cookie`, `set-cookie`, `authorization`, `password`, `secret`, `token`, `access_token`, `refresh_token`, `apikey`, `api_key`, `audit_hmac_secret`, `database_url`, `display_name`, `displayname`), recursively; errors become `{ name, message: masked }` without raw stack in payload extras.
  - API adapter reuses `sanitizeLogValue` / `maskSensitiveString` from `../logging/logger.js`. Web adapter ships a browser-safe mirror in `apps/web/src/lib/telemetry/sanitize.ts` (`ponytail:` deliberate mirror of API masking rules; upgrade to shared contracts helper if a third consumer appears).
- Queued adapter behavior:
  - `enqueue` drops silently when disabled; caps queue length at `maxQueue` (drops oldest); schedules `void drain()` (fire-and-forget, all rejections caught) with default timeout abort.
  - `flush(timeoutMs)` returns immediately resolved when disabled; otherwise races current drain vs `timeoutMs` timer, cleans timers, never rejects.
  - Each HTTP request gets `AbortController`; timer aborts at `timeoutMs`; non-2xx/network error/abort all dropped silently.

### 5.2 API adapters (`apps/api/src/infrastructure/telemetry/`)

- **`sanitize.ts`**: `sanitizeTelemetryRecord`, `sanitizeTelemetryText`, `normalizeErrorEvent` wrapping API logger helpers; no mutation of inputs.
- **`index.ts`**:
  - `createSentryAdapter({ dsn, fetchImpl?, timeoutMs?, maxQueue?, serviceName, env?, now? })`: parses DSN (`http(s)://<publicKey>@<host>/<projectId>`), disabled on invalid/missing; endpoint `${protocol}//${host}/api/${projectId}/store/`; headers `Content-Type: application/json`, `X-Sentry-Auth: Sentry sentry_version=7, sentry_key=<publicKey>, sentry_client=greenspace-api-telemetry/1.0`; body `{ platform:'javascript', level:'error', message, timestamp, environment, tags, extra }` sanitized.
  - `createOtelAdapter({ endpoint, fetchImpl?, timeoutMs?, maxQueue?, serviceName, now? })`: validates `http(s)` URL, appends `/v1/traces` unless present; POST OTLP JSON `{ resourceSpans: [{ resource: { attributes: [{ key:'service.name', value:{ stringValue }}] }, scopeSpans: [{ scope:{ name:'@greenspace/telemetry' }, spans:[{ traceId, spanId, name, kind:1, startTimeUnixNano, endTimeUnixNano, status:{ code: 1|2 }, attributes:[...] }] }] }] }`; error spans named `error:<name>` with sanitized attributes; hex ids deterministic via injected `generateId` fallback.
  - `createTelemetry({ env?, fetchImpl?, timeoutMs?, serviceName? })`: reads `SENTRY_DSN`, `OTEL_EXPORTER_OTLP_ENDPOINT`; returns composite client; `enabled` true if either adapter enabled; `flush` bounded `Promise.all`.
- **`apps/api/src/server.ts`**: `CreateApiServerOptions.telemetry?: TelemetryClient`; default `createTelemetry()` (no-op when env unset). `onError` hook calls `telemetry.captureError(error, { request_id, method, route })` (route template only, no query string); `onResponse` hook calls `telemetry.recordLatency({ name: '<METHOD> <route>', durationMs: reply.elapsedTime, status: reply.statusCode >= 500 ? 'error' : 'ok', attributes: { 'http.method', 'http.status_code' } })`; `onClose` awaits `telemetry.flush()` (bounded 2s). None of these hooks delay or fail the HTTP response.

### 5.3 Web adapters (`apps/web/src/lib/telemetry/`)

- **`sanitize.ts`**: browser-safe mirror sanitizer (same regex/redaction key rules; exported for tests).
- **`index.ts`**: `createSentryAdapter`, `createOtelAdapter`, `createWebTelemetry` sharing the same queued core/contracts; reads literal `process.env.NEXT_PUBLIC_SENTRY_DSN` / `NEXT_PUBLIC_OTEL_EXPORTER_OTLP_ENDPOINT` (guarded by `typeof process !== 'undefined'`) with server alias fallback `SENTRY_DSN` / `OTEL_EXPORTER_OTLP_ENDPOINT` when env not injected; Sentry `sentry_client=greenspace-web-telemetry/1.0`, service name `greenspace-web`. No Node-only imports; zero `apps/api` imports (ESLint boundary enforced).

## 6. Traceability Summary

`REQ-L4-001/002` → slices 1 (`docker-compose.yml`, `vitest.workspace.ts`, root scripts, `ephemeral-pg.ts`); `REQ-L4-003` → slice 1 (`eslint.config.mjs`, boundary probe); `REQ-L4-004/005` → slice 1 (`test-fixtures`, contract/integration tests); `REQ-L4-006` → slice 2 (`playwright.config.ts`, `smoke-a11y.spec.ts`); `REQ-L4-007/009` → slice 3 API; `REQ-L4-008/009` → slice 3 web. Full mapping in `test-plan.md` and `tasks.md`.
