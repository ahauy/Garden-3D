---
id: "US-AUTH-02"
epic: "EPIC-01"
slug: "profile-erasure-recovery-and-purge"
status: "done"
effort: "M"
context_budget: "single-session"
priority: "P0"
depends_on:
  - "US-AUTH-01"
blocks: []
traces_to:
  - "OBJ-004"
  - "BR-GLOBAL-001"
  - "BR-GLOBAL-009"
  - "BR-GLOBAL-010"
  - "SCR-007"
  - "SCR-010"
  - "ERR_AUTH_004"
  - "ADR-003"
layers:
  - "L1-data"
  - "L2-domain"
  - "L3-api"
  - "L4-ui"
  - "L5-verification"
---

# `US-AUTH-02`: `Manage Profile Preferences, 14-Day Erasure Grace Recovery, and 30-Day Hard-Delete Purge`

> Target path: `docs/backlog/epics/EPIC-01-auth-and-privacy/US-AUTH-02-profile-erasure-recovery-and-purge.md`.

## 1. Business Value & Acceptance Criteria

- **Actor & Value:** As an authenticated `Player`, I need to update my `display_name` and `locale`, request account deletion with a 14-day recovery grace window, and have all my PII permanently purged within `<= 30` calendar days so that I retain full control over my personal data.
- **Foundation Pointers:** `docs/foundation/02-domain-and-data.md` §1–6, `03-architecture-and-contracts.md` §3, `04-ux-and-screens.md` (`SCR-007`, `SCR-010`), `DESIGN.md`, `adr/ADR-003-auth-and-minimal-pii-all-ages.md`.
- **Open Decisions / Blockers:** `none`.

### Acceptance Criteria (`AC-1..4`)

- [x] **AC-1:** Given an `Active` `Player` on `SCR-007` (`/settings`), when submitting valid `display_name` (`<= 64` sanitized chars) or `locale` (`vi-VN`/`en-US`) via `PATCH /api/v1/me`, then only the caller's `User` record updates (`BR-GLOBAL-002`) without storing device graphics quality in PostgreSQL.
- [x] **AC-2:** Given an `Active` `Player`, when confirming account deletion (`POST /api/v1/me/erasure-request` with `Idempotency-Key`), then `User.status` becomes `pending_erasure` with `purge_after_at = now + 14 days`, other active `auth_sessions` are revoked, an HMAC-pseudonymized `AccountErasureLifecycle` `AuditLog` is appended, and gameplay routes return `403 ERR_AUTH_004` redirecting to `SCR-010` (`/account/recovery`).
- [x] **AC-3:** Given a `PendingErasure` user signing in before `purge_after_at`, when clicking **Cancel Erasure & Restore Account** (`POST /api/v1/me/erasure-cancel`) on `SCR-010`, then `User.status` returns to `active`, `deletion_requested_at`/`purge_after_at` clear, an `AuditLog` entry is written, and gameplay access resumes.
- [x] **AC-4:** Given `PendingErasure` accounts where `now >= purge_after_at` (guaranteed `<= 30` days), when the scheduled purge job runs, then `DELETE FROM users` cascades across sessions, spaces, plants, diagnoses, almanac progress, badges, and scenario attempts while FK-free `audit_logs` (`REVOKE UPDATE, DELETE`) retains its pseudonymized completion event without FK errors.

## 2. Tasks by Dependency Layer

### Layer 1 — Data & Schema

- [x] Add Drizzle queries for `PendingErasure` transitions, `ON DELETE CASCADE` verification across player-owned tables, and scheduled batch selection (`status = 'pending_erasure' AND purge_after_at <= now()`).

### Layer 2 — Domain Logic & Business Rules

- [x] Implement `AccountErasureService` enforcing 14-day grace window transitions, session revocation, and write-time HMAC `AuditLog` recording (`BR-GLOBAL-009`, `BR-GLOBAL-010`).
- [x] Implement idempotent scheduled purge runner guaranteeing `<= 30-day` completion.

### Layer 3 — API & Integration Contracts

- [x] Implement `PATCH /api/v1/me`, `POST /api/v1/me/erasure-request`, and `POST /api/v1/me/erasure-cancel` (`Idempotency-Key`, `10 req/min` rate limit, CSRF check).

### Layer 4 — UI & 4 UX States

- [x] Build `SCR-007` (`/settings`) in `SHELL-02` for `display_name`, `locale`, `localStorage` graphics selector preview, and two-step erasure confirmation dialog with focus trapping.
- [x] Build `SCR-010` (`/account/recovery`) in `SHELL-01` displaying scheduled `purge_after_at` countdown, restore CTA, and sign-out button across all 4 UX states.

### Layer 5 — Verification

- [x] Integration tests verifying `ERR_AUTH_004` lock, 14-day cancel recovery, and `DELETE FROM users` succeeding against a non-superuser DB role where `UPDATE, DELETE` on `audit_logs` are revoked.
- [x] Playwright E2E + `axe-core` flow covering erasure request -> `SCR-010` intercept -> restore account.

## 3. `DEV_COMPLETE` Evidence

- **Lane Executed:** `Full (T3 auth/PII/erasure, T1 >250 lines/>8 files, T4 public API contracts)`
- **Verification Commands & Results:** `pnpm test` (unit + web 66/66 + contract + PG16 integration 19/19 passed including restricted `greenspace_app` cascade purge); `pnpm test:e2e` (15/15 Playwright + `@axe-core/playwright` across 3 viewports passed); `pnpm i18n:check` (178 keys matched); `pnpm lint`; `pnpm build:web && pnpm typecheck`; `job:purge-erasure` CLI boot verified.
- **Review / Self-Check:** Independent dual-pass `Code Reviewer` subagent (`APPROVE` after 2 rounds; `0` Critical, `0` High, `0` Medium).
- **Touched Files / Artifacts:** `.specify/features/profile-erasure-recovery-and-purge/`, `docs/features/profile-erasure-recovery-and-purge/README.md`, `packages/contracts/src/{auth,index}.ts`, `apps/api/src/{domain/auth/account-erasure-service.ts,infrastructure/db/repositories/account-erasure-repository.ts,jobs/purge-erasure.ts,http/routes/me.ts,server.ts}`, `apps/web/src/{middleware.ts,lib/idempotency.ts,components/{settings,recovery,spaces,shells/WorkbenchShell.tsx},app/{settings,account/recovery},i18n/messages/*}`, `apps/api/test/{unit,integration}/us-auth-02.*.test.ts`, `apps/web/test/unit/us-auth-02-web.test.tsx`, `apps/web/e2e/settings-and-recovery.spec.ts`.
- **Completed Date:** `2027-01-02`
