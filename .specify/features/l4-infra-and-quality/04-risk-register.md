# Risk Register, Assumptions & Scope — L4 Infra & Quality (`l4-infra-and-quality`)

## 1. Contradiction Scan

| Check | Result |
| --- | --- |
| `BR-L4-001` vs `L1` audit permission migration | **Clear** — compose role mirrors `greenspace_app` restricted flags; `audit_logs` grants remain append-only via existing migration. |
| `BR-L4-002` vs `ADR-002` purity rule | **Clear** — lint rule enforces exactly the ADR's zero-dependency / no-`Math.random` constraint. |
| `BR-L4-003` vs `ASM-PROJ-003` | **Clear** — fixtures are explicitly synthetic placeholders (not the real 6–8 MVP species roster), so `US-SIM-03` remains blocked independently. |
| `BR-L4-004` vs `04-ux-and-screens.md` §4 | **Clear** — viewports `1440x900` / `1152x800` / `390x844` map directly to the 3 bands; shell landmarks exist from `L3`. |
| `BR-L4-005/006` vs `03-architecture-and-contracts.md` §4 | **Clear** — `2s` non-blocking async flush and silent drop on unreachable collector match the Confirmed Fallback Catalog. |
| State machines | **Clear** — telemetry lifecycle has no deadlock; disabled is terminal no-op, flushing always returns to ready via success/error/timeout. |
| Backward compatibility | **Clear** — no DB schema change, no public API route change, no UI contract break. |

## 2. Risk Register (`RISK-L4-###`)

| Risk ID | Category | Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- | --- | --- |
| `RISK-L4-001` | Reliability | Telemetry fetch hangs and blocks API response or test/shutdown | Medium | High | Enqueue + fire-and-forget; `AbortController` timeout default `2000ms`; flush races timeout; tests assert bounded flush and non-blocking Fastify responses. |
| `RISK-L4-002` | Security / Privacy | PII leaks into Sentry/OTel payloads (emails, session tokens, display names, auth headers) | Medium | High | Shared sanitizer rules (`maskSensitiveString`/`sanitizeLogValue` in API, mirrored pure sanitizer in web) before enqueue; unit tests with PII fixtures assert transport payload contains zero raw PII/secrets. |
| `RISK-L4-003` | Reliability | Playwright/Next dev server flaky startup or port collision in E2E | Medium | Medium | Fixed test port with `reuseExistingServer: false` on CI, `webServer.url` readiness wait, headless Chromium, explicit `E2E_PORT` override. |
| `RISK-L4-004` | Operational | Docker daemon unavailable in developer/agent environment | High | Low | `docker-compose.yml` validated statically with `docker compose config`; integration runner keeps ephemeral local PG cluster fallback via `initdb`/`pg_ctl` when `DATABASE_URL` unset. |
| `RISK-L4-005` | Security | `Math.random` or forbidden imports bypass lint via aliases (`globalThis.Math.random`, dynamic import) | Low | Medium | ESLint `no-restricted-properties` + `no-restricted-syntax` + `no-restricted-imports`; boundary probe unit test runs ESLint programmatically on synthetic forbidden sources. |
| `RISK-L4-006` | Reliability | Integration tests fail on repeated runs against persistent `DATABASE_URL` (duplicate slugs/emails) | High | Medium | Per-run isolated database created from admin URL and dropped after run; synthetic fixtures use explicit run-scoped suffixes where needed. |
| `RISK-L4-007` | Operational | Playwright browser binary missing in fresh CI | Medium | Medium | Pin `@playwright/test` devDependency and document `pnpm --filter @greenspace/web exec playwright install chromium` (CI/dev setup); add `test:e2e` script in root + web. |

## 3. Assumptions & Constraints (`ASM-L4-###`)

- **Open assumptions:** none (`0` unconfirmed).
- Confirmed inherited constraints: `ADR-001` confirmed stack (`Vitest`, `Playwright`, `@axe-core/playwright`, `PostgreSQL 16+`); `ASM-PROJ-005` cloud vendor deferred to `/command-devops` (out of scope). Local dev compose credentials are non-secret placeholders (`.env` ignored).

## 4. MoSCoW Scope Table

| Priority | Item |
| --- | --- |
| **Must** | `docker-compose.yml` PG16 + restricted role; `vitest.workspace.ts` + root scripts; `sim-engine` ESLint rules incl. `Math.random`; `packages/contracts/test-fixtures/**` + contract tests + integration usage; Playwright + `@axe-core/playwright` E2E across 3 viewports; API + web Sentry/OTel adapters with 2s timeout, PII masking, silent drop + unit tests; isolated integration DB per run. |
| **Should** | Wire API telemetry into `createApiServer` (`onResponse` latency + error capture + shutdown flush) without blocking; document env var names in feature README. |
| **Could** | Optional root script `test:e2e` aliases / CI workflow addition (only if low risk). |
| **Won't-Have (out of scope)** | Production cloud IaC/deploy pipelines (`/command-devops`), real Sentry project/DSN provisioning, real 6–8 species botanical roster (`US-SIM-03`), feature E2E user journeys (`US-AUTH-*`, `US-SPC-*`, `US-WB3-*`), UI redesign. |
