# Elicitation Evidence — L4 Infra & Quality (`l4-infra-and-quality`)

> Gate 0 foundation is `SIGNED-OFF v1.1`; this feature delta reuses confirmed
> answers and asks nothing new. No business rules are invented here.

## 1. Business Value

- Operationalizes all 5 verification tiers from `05-quality-and-gate0.md` §1 so every later story (`US-AUTH-01`, `US-SPC-01`, `US-SIM-01`, `US-WB3-01..03`, …) ships against deterministic automated checks.
- Objective from backlog shard: "Operationalize all 5 verification tiers in `05-quality-and-gate0.md` §1 plus non-blocking Sentry/OpenTelemetry hooks and synthetic non-PII botanical test fixtures."

## 2. RBAC & Access

- No new user-facing roles or permissions (`BR-GLOBAL-002` unchanged).
- Test/CI identity is the restricted non-superuser `greenspace_app` PostgreSQL role; `audit_logs` stays append-only (`REVOKE UPDATE/DELETE`).
- Telemetry endpoints are configured through environment variable **names only** (no secret values in repo).

## 3. State Machine & Lifecycle

- Existing `PlantSpecies`, `SpaceTemplate`, `CareScenario` catalog lifecycles unchanged (no schema migration in L4).
- Telemetry adapter lifecycle: `disabled` (env unset/invalid) → queued event → async flush (aborted/dropped after `2000ms`) → closed. Drops are silent and never surface to users.

## 4. Business Rules & Algorithms

- Reused from Gate 0:
  - `03-architecture-and-contracts.md` §2: `packages/sim-engine` has **zero** imports from React, Three.js, Next.js, Fastify, Drizzle, DOM, or `Math.random()`.
  - `03-architecture-and-contracts.md` §4: Sentry / OpenTelemetry `2s` non-blocking async flush; "Drop telemetry silently if collector unreachable; never block gameplay or API".
  - `05-quality-and-gate0.md` §1: synthetic botanical fixtures (`PlantSpecies`, `SpaceTemplate`, `CareScenario`, synthetic test accounts) only; never real player/guardian emails, tokens, `AUDIT_HMAC_SECRET`, or production dumps; isolate test DB state per run via transactional rollbacks or ephemeral schemas.
  - `05-quality-and-gate0.md` §1: `pnpm test:e2e` across `>=1280px` / `1024–1279px` / `<1024px` with zero Critical/Serious `axe-core` violations.
  - `04-ux-and-screens.md` §4: viewport bands correspond to `1440x900`, `1152x800`, `390x844`; WCAG AA landmarks.
- L4 backlog shard:
  - `L4-T01` exit evidence: `pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:contract && pnpm test:integration` deterministic with isolated schemas/rollbacks + synthetic fixtures; ESLint fails for forbidden `sim-engine` imports or `Math.random`.
  - `L4-T02` exit evidence: `pnpm test:e2e` headless Chromium at 3 viewports with zero Critical/Serious `axe-core` violations on shell landmarks.
  - `L4-T03` exit evidence: unit/contract test verifies silent drop without blocking API or leaking PII when `SENTRY_DSN` / `OTEL_EXPORTER_OTLP_ENDPOINT` unset/unreachable (`2s` timeout).

## 5. Workflows & Edge Cases

- `DATABASE_URL` set (CI / Docker Compose) vs unset (local ephemeral cluster) must both yield deterministic, repeatable integration runs.
- Telemetry when env unset, malformed URL/DSN, HTTP 500, network error, or hanging request (`> 2000ms`) → silent drop, no unhandled rejection, no response delay.
- Playwright web server must start on a deterministic local port (`E2E_PORT` override allowed) and run headless.

## 6. Data, Privacy & UX/NFR

- Privacy: fixture emails use reserved `.test` domains; telemetry payloads run through the same email/token/secret masking rules used by the masked Pino logger; sensitive keys redacted; errors sanitized before enqueue.
- UX: no user-facing screen changes; E2E verifies existing shell semantics (`header`, `main`, `footer`, `html[lang]`, no horizontal overflow, keyboard focusable skip link).
- Observed gaps (`ASM-`): none (`0` open assumptions).
