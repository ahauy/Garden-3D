---
id: "US-AUTH-01"
epic: "EPIC-01"
slug: "landing-consent-and-signin"
status: "done"
effort: "M"
context_budget: "single-session"
priority: "P0"
depends_on:
  - "L2"
  - "L3"
blocks:
  - "US-AUTH-02"
  - "US-SPC-01"
  - "US-ADM-01"
traces_to:
  - "OBJ-004"
  - "BR-GLOBAL-001"
  - "BR-GLOBAL-009"
  - "SCR-001"
  - "SCR-011"
  - "ERR_AUTH_001"
  - "ERR_AUTH_002"
  - "ADR-003"
layers:
  - "L1-data"
  - "L2-domain"
  - "L3-api"
  - "L4-ui"
  - "L5-verification"
---

# `US-AUTH-01`: `Authenticate via Email or Google OAuth with All-Ages Parental Consent Gate and Public Legal Pages`

> Target path: `docs/backlog/epics/EPIC-01-auth-and-privacy/US-AUTH-01-landing-consent-and-signin.md`.

## 1. Business Value & Acceptance Criteria

- **Actor & Value:** As a `Guest` (`>= 16` learner or Parent/Guardian consenting for a `< 16` learner), I need to read bilingual privacy/terms disclosures, attest age or guardian consent, and sign in via Email or Google OAuth so that my multi-space garden progress is persisted safely with minimal PII.
- **Foundation Pointers:** `docs/foundation/01-product-foundation.md` §4–5, `02-domain-and-data.md` §1–4 & §6, `03-architecture-and-contracts.md` §3–4, `04-ux-and-screens.md` (`SCR-001`, `SCR-011`), `DESIGN.md`, `adr/ADR-003-auth-and-minimal-pii-all-ages.md`.
- **Open Decisions / Blockers:** `none` (`ASM-PROJ-004` external legal review is pre-marketing only and non-blocking for implementation).

### Acceptance Criteria (`AC-1..4`)

- [x] **AC-1:** Given an unauthenticated `Guest`, when visiting `/`, `/privacy`, or `/terms` (`SCR-001`, `SCR-011`), then bilingual (`vi-VN`/`en-US`) content renders without authentication, whereas visiting `/spaces`, `/scenarios`, `/almanac`, `/settings`, or `/admin/*` redirects to `/` (`401 ERR_AUTH_001` on `/api/v1/*`).
- [x] **AC-2:** Given a new user registering on `SCR-001`, when submitting without selecting `self_16_plus` or (`< 16` Parent/Guardian email + explicit guardian consent checkbox), then registration is rejected with `400 ERR_AUTH_002` and zero `User` row is persisted.
- [x] **AC-3:** Given valid `age_gate_mode` attestation and Email or Google OAuth sign-in, when authentication succeeds, then only `email`, `display_name`, `locale`, `age_gate_mode`, and `guardian_consent_at` (zero DOB/phone/avatar) are stored, an `auth_sessions` DB row is created with `HttpOnly; Secure; SameSite=Lax` cookie, and the user lands on `/spaces` (`SCR-002`).
- [x] **AC-4:** Given Google OAuth timeout (`> 5s`) or upstream email failure (`503 ERR_SYS_001`), when sign-in fails, then `SCR-001` displays localized fallback guidance (offering Email sign-in or retry) without leaking provider secrets or stack traces.

## 2. Tasks by Dependency Layer

### Layer 1 — Data & Schema

- [x] Wire Auth.js v5 Drizzle adapter to `users` (`email`, `display_name`, `age_gate_mode`, `guardian_consent_at`, `status`) and `auth_sessions` (`session_token_hash`, `expires_at`).
- [x] Enforce PII log-masking (`u***@domain`) across auth callbacks and sign-out session deletion.

### Layer 2 — Domain Logic & Business Rules

- [x] Enforce `BR-GLOBAL-001` public route allowlist (`/`, `/privacy`, `/terms`, `/api/auth/*`, `/api/v1/health`) and `BR-GLOBAL-009` Parental Consent Gate invariants.
- [x] Revoke `auth_sessions` row immediately on explicit sign-out.

### Layer 3 — API & Integration Contracts

- [x] Configure `/api/auth/*` Email & Google OAuth (`5s` timeout, fallback to Email) and `GET /api/v1/me` session introspection via same-origin Next.js BFF.
- [x] Map expired links, missing guardian consent, or invalid OAuth callbacks to `400 ERR_AUTH_002` and email provider outages to `503 ERR_SYS_001`.

### Layer 4 — UI & 4 UX States

- [x] Build `SCR-001` (`/`) inside `SHELL-01` using `DESIGN.md` warm parchment tokens (`#F7F6F2`), locale toggle (`vi-VN`/`en-US`), Parental Consent Gate controls, and `Empty`/`Loading`/`Error`/`Success` auth states.
- [x] Build static public `SCR-011` (`/privacy` and `/terms`) in `vi-VN` and `en-US` disclosing `NĐ 13/2023/NĐ-CP` Art. 20, COPPA, minimal PII, and 14d-grace/30d-erasure policy.

### Layer 5 — Verification

- [x] Integration & contract tests covering `AC-1..4`, DB session revocation on logout, CSRF `Origin` check, and mocked Google OAuth / Email provider failures.
- [x] Playwright E2E + `axe-core` check for `SCR-001` and `SCR-011` in both `vi-VN` and `en-US`.

## 3. `DEV_COMPLETE` Evidence

- **Lane Executed:** `Full (T3 auth/RBAC/PII, T1 >250 lines/>8 files, T4 public API contract)`
- **Verification Commands & Results:** `pnpm test` (unit + web 62/62 + contract + PG16 integration 16/16 passed); `pnpm test:e2e` (12/12 Playwright + `@axe-core/playwright` across 3 viewports in `vi-VN` & `en-US` passed); `pnpm i18n:check` (139 keys matched); `pnpm lint`; `pnpm build:web && pnpm typecheck` (all exit 0).
- **Review / Self-Check:** Independent dual-pass `Code Reviewer` subagent (`APPROVE` after 2 rounds; `0` Critical, `0` High, `0` Medium, `1` accepted Low).
- **Touched Files / Artifacts:** `.specify/features/landing-consent-and-signin/`, `docs/features/landing-consent-and-signin/README.md`, `packages/contracts/src/{auth,index}.ts`, `apps/api/drizzle/0002_us_auth_01_auth_tables.sql`, `apps/api/src/{domain/auth,infrastructure/auth,http/routes/{auth,me}.ts,infrastructure/logging/logger.ts,server.ts}`, `apps/web/src/{middleware.ts,lib/auth-proxy.ts,app/api/auth/[...nextauth]/route.ts,components/{auth,legal,spaces},app/{privacy,terms,spaces},i18n/messages/*}`, `apps/api/test/{unit,integration}/us-auth-01.*.test.ts`, `apps/web/test/unit/us-auth-01-web.test.tsx`, `apps/web/e2e/auth-and-legal.spec.ts`.
- **Completed Date:** `2027-01-02`
