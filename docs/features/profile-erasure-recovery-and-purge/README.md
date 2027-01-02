# Feature Guide — Profile Preferences, 14-Day Erasure Recovery & 30-Day Purge (`US-AUTH-02`)

- **Story ID:** `US-AUTH-02` (`EPIC-01`)
- **Status:** `DEV_COMPLETE` (`2027-01-02`)
- **Spec & Baseline:** [baseline.md](../../../.specify/features/profile-erasure-recovery-and-purge/baseline.md) · [spec.md](../../../.specify/features/profile-erasure-recovery-and-purge/spec.md) · [review-report.md](../../../.specify/features/profile-erasure-recovery-and-purge/implementation/review-report.md)
- **ADR:** [ADR-003](../../../adr/ADR-003-auth-and-minimal-pii-all-ages.md)

## Overview

Delivers caller-scoped profile management (`PATCH /api/v1/me`), device-local (`localStorage`) graphics quality selection, reversible 14-day `PendingErasure` grace window (`POST /api/v1/me/erasure-request`, `POST /api/v1/me/erasure-cancel`, `SCR-010` `/account/recovery`), and an idempotent scheduled hard-delete purge runner (`pnpm --filter @greenspace/api job:purge-erasure`) operating safely under the restricted `greenspace_app` PostgreSQL role (`REVOKE UPDATE, DELETE ON audit_logs`).

## Key Modules

- **`packages/contracts/src/auth.ts`**: Strict `UpdateMeRequestSchema`, `ErasureActionRequestSchema`, and `'/account'` protected route prefix.
- **`apps/api/src/infrastructure/db/repositories/account-erasure-repository.ts`**: Transactional Drizzle queries for `updateProfile`, `requestErasureTx` (revoking other sessions + appending HMAC `AccountErasureRequested` audit log), `cancelErasureTx` (`AccountErasureCancelled`), `selectDueErasureAccounts`, and `hardDeleteUserTx` (cascading `DELETE FROM users` + cleaning `auth_verification_tokens` + appending `AccountErasurePurged`).
- **`apps/api/src/domain/auth/account-erasure-service.ts`**: 14-day grace window calculation (`GRACE_WINDOW_DAYS = 14`), clamped batch purge loop (`MAX_PURGE_BATCH_SIZE = 500`), and `AccountErasureService` use-cases.
- **`apps/api/src/jobs/purge-erasure.ts`**: Standalone scheduled purge job (`pnpm --filter @greenspace/api job:purge-erasure`).
- **`apps/api/src/http/routes/me.ts`**: `GET/PATCH /api/v1/me`, `POST /api/v1/me/erasure-request`, `POST /api/v1/me/erasure-cancel` with `Idempotency-Key`, CSRF, `auth_erasure` rate limit, `Cache-Control: no-store`, and `AuthorizationDenied` audit logging.
- **`apps/web/src/components/settings/{SettingsView,ErasureConfirmDialog}.tsx` & `apps/web/src/app/settings/page.tsx`**: `SCR-007` (`/settings`) in `SHELL-02` with profile form, native-radio `localStorage` graphics selector, and window-trapped two-step deletion dialog.
- **`apps/web/src/components/recovery/AccountRecoveryView.tsx` & `apps/web/src/app/account/recovery/page.tsx`**: `SCR-010` (`/account/recovery`) in `SHELL-01` with localized deadline countdown, **Cancel Erasure & Restore Account** CTA, and explicit Sign Out.
- **`apps/web/src/lib/idempotency.ts`**: Shared RFC 4122 v4 `createIdempotencyKey()` helper.

## Verification

- `pnpm test` (`unit`, `web` 66/66, `contract`, PG16 `integration` 19/19 including `greenspace_app` non-superuser cascade purge): all passing.
- `pnpm test:e2e`: 15/15 Playwright + `@axe-core/playwright` checks across `1440x900`, `1152x800`, and `390x844` (0 critical/serious violations).
- `pnpm i18n:check` (`178` keys matched), `pnpm lint`, `pnpm build:web && pnpm typecheck`, and `job:purge-erasure` CLI boot check: all clean.
