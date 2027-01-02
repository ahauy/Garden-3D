# Implementation Plan — `US-AUTH-02` (`profile-erasure-recovery-and-purge`)

- **Feature Slug:** `profile-erasure-recovery-and-purge`
- **Status:** `APPROVED (Automated Gate 2 Consistency Check, 2027-01-02)`
- **Spec:** `.specify/features/profile-erasure-recovery-and-purge/spec.md`

## 1. Vertical Slice Architecture

| Slice | Owns (Disjoint Files) | Covers |
| --- | --- | --- |
| **Slice 1 — Contracts, AccountErasureService, Drizzle Transactions, API Routes & Purge Job** | `packages/contracts/src/auth.ts`, `packages/contracts/src/index.ts`, `apps/api/package.json`, `apps/api/src/infrastructure/db/repositories/account-erasure-repository.ts`, `apps/api/src/infrastructure/db/repositories/index.ts`, `apps/api/src/domain/auth/account-erasure-service.ts`, `apps/api/src/jobs/purge-erasure.ts`, `apps/api/src/http/routes/me.ts`, `apps/api/src/server.ts`, `apps/api/test/unit/us-auth-02.unit.test.ts`, `apps/api/test/integration/us-auth-02.integration.test.ts`, `apps/api/test/integration/l2-backend-core.integration.test.ts` (remove obsolete stub `/api/v1/me/erasure-cancel`) | `REQ-ERASURE-001`..`REQ-ERASURE-004` |
| **Slice 2 — Web `SCR-007` (`/settings`), `SCR-010` (`/account/recovery`), Middleware & E2E/a11y** | `apps/web/src/middleware.ts`, `apps/web/src/components/spaces/SpacesAuthLanding.tsx`, `apps/web/src/components/settings/{SettingsView,ErasureConfirmDialog}.tsx`, `apps/web/src/app/settings/page.tsx`, `apps/web/src/components/recovery/AccountRecoveryView.tsx`, `apps/web/src/app/account/recovery/page.tsx`, `apps/web/src/i18n/messages/{en-US,vi-VN}.json`, `apps/web/test/unit/us-auth-02-web.test.tsx`, `apps/web/e2e/settings-and-recovery.spec.ts` | `REQ-ERASURE-005`, `REQ-ERASURE-006` |

## 2. Consistency Check (Pre-Gate-2)

- **Orphan REQs:** `0` (`REQ-ERASURE-001..006` all mapped).
- **Contradictions:** `0` (note: L2 integration test mounted stub `POST /api/v1/me/erasure-cancel`; we will cleanly update `l2-backend-core.integration.test.ts` to use the real route just as we did for `GET /api/v1/me`).
- **File Ownership:** Disjoint across Slice 1 and Slice 2.
