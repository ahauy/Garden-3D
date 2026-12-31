---
project: "GreenSpace 3D"
status: "SIGNED-OFF v1.1"
updated: "2026-12-31"
evidence_sources:
  - "docs/foundation/01-product-foundation.md"
  - "docs/foundation/02-domain-and-data.md"
  - "Phase 0 Stakeholder Elicitation (2026-12-31, Batches 4-5)"
  - "Gate 0 v1.1 Adversarial Audit & Hardening Elicitation (2026-12-31, Batches 1-3)"
  - "adr/ADR-001-web-3d-typescript-stack.md"
  - "adr/ADR-002-deterministic-shared-simulation-engine.md"
  - "adr/ADR-003-auth-and-minimal-pii-all-ages.md"
---

# 03 — System Architecture, API Governance & External Integrations

> Target path: `docs/foundation/03-architecture-and-contracts.md`.
> Owns macro system boundaries, confirmed stack, module dependency direction,
> API/event conventions, external integration fallbacks, and NFR budgets.

## 1. C4 System Context & Container Diagram

```mermaid
flowchart LR
  Player["Player (All Ages / Guardian-Consented)"] --> WebApp["Web Client & Same-Origin BFF (Next.js 15 + R3F + Web Worker sim-engine)"]
  Admin["Botanical Admin"] --> WebApp
  OpCLI["Operator CLI (pnpm admin:*)"] --> ApiSvc["Backend REST API (Fastify 5 + Drizzle ORM + Shared sim-engine Replay)"]
  WebApp -- "Same-Origin Proxy /api/v1/* (DB Session Cookie + CSRF Check)" --> ApiSvc
  WebApp -- "OAuth2 / Email Auth" --> AuthProvider["Auth.js v5 + Google OAuth / Email Provider"]
  ApiSvc --> PrimaryDB[("Managed PostgreSQL 16+ (App + Immutable audit_logs)")]
  WebApp --> PrimaryDB
  WebApp -. "Client Errors & WebGL Perf" .-> Obs["Sentry / OpenTelemetry"]
  ApiSvc -. "Masked JSON Logs & OTel Traces" .-> Obs
```

## 2. Confirmed Tech Stack & Module Blueprint

### Confirmed Tech Stack

| Layer | Confirmed Choice | Runtime / Version | ADR Reference |
| --- | --- | --- | --- |
| Language / Runtime | TypeScript (`strict: true`) on Node.js LTS across Web, API, CLI, and shared packages | Node.js 22 LTS / TypeScript 5.x | [ADR-001](../../adr/ADR-001-web-3d-typescript-stack.md) |
| Frontend, 3D & BFF | Next.js (App Router + `/api/v1/*` BFF proxy) + React + Three.js via React Three Fiber (`@react-three/fiber`, `@react-three/drei`) + DOM a11y slot overlay | Next.js 15+ / React 19 / Three.js | [ADR-001](../../adr/ADR-001-web-3d-typescript-stack.md), [ADR-003](../../adr/ADR-003-auth-and-minimal-pii-all-ages.md) |
| Simulation Core | Shared pure TypeScript deterministic package (`packages/sim-engine`), integer basis points (`0..10000`) + seeded PRNG, Web Worker runner on client | ESM TypeScript package | [ADR-002](../../adr/ADR-002-deterministic-shared-simulation-engine.md) |
| Shared Contracts | Shared Zod DTOs, command-batch schemas, and `ERR_<DOMAIN>_###` constants (`packages/contracts`) | Zod 3.x / ESM TypeScript | [ADR-001](../../adr/ADR-001-web-3d-typescript-stack.md) |
| Backend / API & CLI | **Fastify 5** TypeScript REST API (`fastify-type-provider-zod`) + audited operator CLI (`pnpm admin:*`) | Node.js 22 LTS / Fastify 5.x | [ADR-001](../../adr/ADR-001-web-3d-typescript-stack.md) |
| Database & ORM | Managed **PostgreSQL 16+** with **Drizzle ORM** & SQL migrations (`REVOKE UPDATE, DELETE ON audit_logs`) | PostgreSQL 16+ / Drizzle ORM | [ADR-001](../../adr/ADR-001-web-3d-typescript-stack.md) |
| Authentication | Auth.js v5 (Email + Google OAuth) backed by PostgreSQL `auth_sessions` (`HttpOnly; Secure; SameSite=Lax`) + CSRF `Origin`/`Host` guard | Auth.js v5+ | [ADR-003](../../adr/ADR-003-auth-and-minimal-pii-all-ages.md) |
| CI/CD & Containers | GitHub Actions + Docker multi-stage images | GitHub Actions / Docker | [ADR-001](../../adr/ADR-001-web-3d-typescript-stack.md) |
| Observability | Masked structured JSON logging (`pino`) + Sentry + OpenTelemetry (`OTel`) | Pino / Sentry SDK / OTel JS | `05-quality-and-gate0.md` |

### Module Blueprint

- **Architecture Pattern:** Monorepo with **Feature-based** application modules (`apps/web`, `apps/api`) + **Hexagonal (Ports & Adapters)** inside `packages/sim-engine` + shared schema boundary `packages/contracts`.
- **Dependency Direction:**
  - `apps/web` (Next.js UI/BFF, R3F 3D scene, Web Worker runner, HUD) -> `packages/sim-engine` & `packages/contracts`.
  - `apps/api` (`http/routes` -> `application/use-cases` -> `domain` + `packages/sim-engine` -> `infrastructure/db` Drizzle repositories & `cli/admin` scripts) -> `packages/contracts`.
  - `packages/sim-engine` has **zero** imports from React, Three.js, Next.js, Fastify, Drizzle, DOM, or `Math.random()`.
- **Forbidden Boundaries:**
  - No direct database queries from Fastify route handlers or frontend React components (BFF forwards `/api/v1/*` to `apps/api`; only Auth.js adapter touches `auth_sessions`/auth tables).
  - No floating-point (`float`) storage for plant care factors or vitality, and no WebGL/Three.js state mutations inside simulation rules.
  - No `UPDATE` or `DELETE` SQL permissions granted to the runtime database role on `audit_logs`, and no hard DB FK from `audit_logs` to `users`.
- **ADR Links:** [ADR-001](../../adr/ADR-001-web-3d-typescript-stack.md), [ADR-002](../../adr/ADR-002-deterministic-shared-simulation-engine.md), [ADR-003](../../adr/ADR-003-auth-and-minimal-pii-all-ages.md).

### Delivery, Environments & Observability

- **CI provider & required checks:** GitHub Actions running ESLint, strict typecheck (`tsc --noEmit`), i18n `vi-VN`/`en-US` key parity, Vitest unit/integration/contract suites, production build, and Playwright E2E/a11y checks on PRs. (Configured via `/command-devops`.)
- **Environments & promotion/approval:** `Local` (Docker Compose PostgreSQL 16) -> `Staging` (cloud preview/staging) -> `Production` (cloud managed deployment gated by explicit Project Owner approval per `docs/releases/<version>.md`). Final hosting vendors confirmed via `ASM-PROJ-005`.
- **Deployment & recovery approach:** Immutable container/build deployments with backward-compatible Drizzle migrations (expand-contract), instant release rollback on frontend/API, and daily managed PostgreSQL backups (`RPO <= 24h`, `RTO <= 4h`).
- **IaC tool, state & apply approval:** Defined during `/command-devops` once cloud vendor pairing (`ASM-PROJ-005`) is locked.
- **Observability & alert ownership:** `/api/v1/health` (liveness + DB readiness), masked Pino JSON logs with `request_id`, Sentry client/server error capture, and OpenTelemetry latency/error histograms; owned by Project Owner / Engineering.
- **Operations runbook:** `docs/OPERATIONS.md` (created from template when deployment readiness begins) and `docs/releases/<version>.md` per release.

## 3. Global API & Event Governance

- **URL Versioning & Same-Origin BFF:** Browser calls `/api/v1/<resource>` on the `apps/web` origin, rewritten server-side to Fastify `apps/api`; breaking contract changes require `/api/v2/`.
- **Session & CSRF Protection:** Cookie-authenticated mutating requests (`POST`, `PATCH`, `DELETE`) enforce strict `Origin` / `Host` allowlist verification (`403 ERR_AUTH_005` on mismatch) alongside `SameSite=Lax; HttpOnly; Secure` DB-backed session cookies.
- **Pagination:** Cursor-based pagination on list endpoints (`limit` default `20`, max `100`, opaque `cursor` returning `meta.next_cursor`).
- **Idempotency Keys:** `Idempotency-Key` HTTP header (UUID v4/v7, 24h TTL) required on non-idempotent `POST` endpoints (`POST /api/v1/spaces`, `POST /api/v1/spaces/:id/sync`, `POST /api/v1/scenarios/:id/attempts`, `POST /api/v1/me/erasure-request`, `POST /api/v1/me/erasure-cancel`).
- **Command-Batch Sync & Optimistic Concurrency:** `POST /api/v1/spaces/:id/sync` accepts `{ expected_version, commands[] }` (max `<= 100` commands and `<= 10,080` simulated minutes = `7 sim days` per batch). Server replays `commands[]` from the DB snapshot + `rng_state`; stale `expected_version` returns `409 ERR_SIM_002`, and invalid command/quota/step limits return `422 ERR_SIM_001`.
- **Rate Limits & CORS:** Per-user/IP sliding window rate limits (`120 req/min` authenticated gameplay/sync, `10 req/min` auth/erasure endpoints, `30 req/min` public endpoints); Fastify CORS locked to explicit internal/BFF origins (zero `*` wildcard with credentials).
- **Asynchronous Jobs:** MVP uses synchronous REST + scheduled daily/hourly idempotent background purge job deleting `PendingErasure` accounts where `now >= purge_after_at` (`14-day` grace window, guaranteed `<= 30-day` completion; `BR-GLOBAL-009`). No external message broker required in MVP.

### Standard JSON Response & Error Envelope

```json
{
  "data": {},
  "meta": {
    "request_id": "01941234-5678-7abc-8def-0123456789ab",
    "next_cursor": null
  }
}
```

```json
{
  "error": {
    "code": "ERR_SIM_002",
    "message": "Your garden was updated in another tab. Reloading latest verified state.",
    "details": [],
    "request_id": "01941234-5678-7abc-8def-0123456789ab"
  }
}
```

### Error Code Catalog (`ERR_<DOMAIN>_###`)

| Error Code | HTTP Status | Trigger Condition | Client Recovery Action |
| --- | --- | --- | --- |
| `ERR_AUTH_001` | `401` | Missing, expired, or revoked DB session cookie | Redirect to `SCR-001` sign-in while preserving safe unsynced warning |
| `ERR_AUTH_002` | `400` | Invalid OAuth callback, expired magic link, or missing `< 16` Parental Consent attestation | Show inline localization hint and prompt retry on `SCR-001` |
| `ERR_AUTH_003` | `403` | Authenticated user lacks required role (`Admin`) or cross-user ownership | Show access denied banner; append `AuthorizationDenied` to `AuditLog` |
| `ERR_AUTH_004` | `403` | Authenticated user account is in `PendingErasure` 14-day grace window | Redirect to `SCR-010` (`/account/recovery`) to cancel erasure or sign out |
| `ERR_AUTH_005` | `403` | Mutating request failed CSRF `Origin`/`Host` header verification | Reject request, log `AuthorizationDenied`, prompt clean page reload |
| `ERR_SPACE_001` | `404` | Requested `GrowingSpace` or `PlantInstance` not found (or not owned) | Navigate back to `SCR-002` spaces hub |
| `ERR_SPACE_002` | `422` | Invalid 3D slot coordinate, unknown `soil_type` enum, or quota exceeded (`> 8` active sandbox spaces or `> 16` plants/space; suboptimal agronomic soil is **not** an error) | Show localized quota/slot validation hint in `SCR-002` or `SCR-003` |
| `ERR_SIM_001` | `422` | Command batch fails deterministic `sim-engine` validation, references disallowed scenario species, or exceeds `10,080` sim-minute batch cap | Re-fetch authoritative server `GrowingSpace` state and notify learner |
| `ERR_SIM_002` | `409` | Optimistic lock `expected_version` mismatch on `GrowingSpace` sync | Fetch latest server state and offer one-click reload |
| `ERR_CATALOG_001` | `422` | Admin catalog save/publish missing `vi-VN`/`en-US` copy or invalid basis-point care thresholds | Highlight field-level validation errors in `SCR-008` |
| `ERR_CATALOG_002` | `409` | Admin attempted `Published -> Draft` unpublish on a catalog record already referenced by player saves or scenarios | Prompt Admin in `SCR-008` to use `Archive` or clone a new slug/version |
| `ERR_RATE_001` | `429` | Client exceeded per-user/IP rate limit | Respect `Retry-After` header with exponential backoff |
| `ERR_SYS_001` | `503` | PostgreSQL or upstream auth/email dependency temporarily unavailable | Show non-blocking retry banner; retain pending command batch in memory |

## 4. Third-Party Integrations & Fallback Catalog

*(Environment variable names only — zero secret values stored in repository.)*

| System | Purpose | Secret Env Var Name (no values) | Timeout / Rate Limit | Fallback / Circuit-Breaker |
| --- | --- | --- | --- | --- |
| Google OAuth 2.0 | Player & Admin SSO sign-in (verified with public `/privacy` & `/terms`) | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AUTH_SECRET` | `5s` timeout per token exchange | Fall back to Email authentication path; fail-closed on token verification error |
| Transactional Email Provider | Email Magic Link / Verification & Erasure confirmation notices | `AUTH_EMAIL_API_KEY`, `AUTH_EMAIL_FROM` | `5s` timeout, retry 2x with backoff | Return `503` (`ERR_SYS_001`) with retry guidance; never leak provider keys |
| Managed PostgreSQL 16+ | Primary persistent store (`users`, `auth_sessions`, gardens, catalog, append-only `audit_logs`) | `DATABASE_URL`, `AUDIT_HMAC_SECRET` | `3s` query timeout, bounded Drizzle pool | Fail-closed on writes with `ERR_SYS_001`; client retains command batch in memory for retry |
| Sentry / OpenTelemetry | Client & server error tracking + latency/WebGL performance traces | `SENTRY_DSN`, `OTEL_EXPORTER_OTLP_ENDPOINT` | `2s` non-blocking async flush | Drop telemetry silently if collector unreachable; never block gameplay or API |

## 5. Cross-Cutting NFRs & SLA Budgets

| Dimension | Confirmed Target | Measurement / Enforcement | Evidence / ASM |
| --- | --- | --- | --- |
| Web 3D Frame Rate | `>= 30–60 FPS` on mid-range desktop/laptop (`<= 16` plants/space); device-local Quality tiers + `2D Fallback Mode` (`localStorage`) | Automated perf profiling + in-app WebGL capability probe | Batch 5 & Gate 0 v1.1 |
| Initial Garden Load | `< 4s` (cold load to interactive 3D workspace on broadband) | Lighthouse / Playwright perf budget + Draco/KTX2 asset caps | Batch 5 |
| API & Sim Latency (p95) | `< 300ms` p95 for REST read & Command-Batch sync endpoints; `< 100ms` Web Worker `Fast-Forward` batch (`<= 7 sim days`) | OTel API latency histograms & Vitest micro-benchmarks | Batch 4, 5 & Gate 0 v1.1 |
| Concurrency / Throughput | `100 CCU` (`~30 RPS` sustained read/sync mix, burst `60 RPS`) without error-rate degradation (`< 0.5%` 5xx) on single MVP API instance | Load test (`k6`/autocannon) against staging sync & catalog routes | Gate 0 v1.1 |
| Availability / RPO / RTO | Standard managed cloud availability; automated daily PostgreSQL backups with `RPO <= 24h`, `RTO <= 4h` | Daily backup check & periodic restore drill | Batch 5 |
| Security & Privacy | TLS 1.2+, DB-backed `HttpOnly; Secure; SameSite=Lax` cookies + CSRF `Origin` guard, Zod DTO validation, zero PII in logs, 14d grace / `<= 30d` hard-delete SLA | Integration RBAC/CSRF/revocation tests & purge job audit checks | Batch 3, 4 & Gate 0 v1.1 |
| Observability | Masked Pino JSON logs (`request_id`), Sentry exception tracking, OTel traces; alert owner = Project Owner / Engineering | Sentry / OTel dashboard & `/api/v1/health` probes | Batch 5 |
