# Context Pack — `profile-erasure-recovery-and-purge`

**Phase written:** `2` · **Updated:** `2027-01-02` · **Lane:** `Full`

## 1. Scope

Implement `US-AUTH-02`: `PATCH /api/v1/me`, `POST /api/v1/me/erasure-request`, `POST /api/v1/me/erasure-cancel`, transactional `AccountErasureService`, idempotent scheduled hard-delete purge runner (`purgeDueAccounts`), `SCR-007` (`/settings`) with `localStorage` graphics selector & focus-trapped two-step erasure modal, and `SCR-010` (`/account/recovery`) with countdown, restore, and sign-out.

## 2. Ids in play

| Id | Type | One-line meaning |
| --- | --- | --- |
| `BR-GLOBAL-001` | business rule | `PendingErasure` locked with `403 ERR_AUTH_004` except `/account/recovery`, `GET /api/v1/me`, `POST /api/v1/me/erasure-cancel`, sign-out |
| `BR-GLOBAL-002` | business rule | Caller updates own `User` record only |
| `BR-GLOBAL-009` | business rule | 14-day `PendingErasure` grace window, `<= 30d` irreversible hard-delete |
| `BR-GLOBAL-010` | business rule | Immutable HMAC-pseudonymized `AuditLog` (`REVOKE UPDATE, DELETE`) with zero DB FK to `users` |
| `REQ-ERASURE-001..006` | requirement | Profile update, erasure request/cancel, scheduled purge job, `SCR-007` & `SCR-010` |

## 3. Acceptance criteria

- [ ] `AC-1` — `PATCH /api/v1/me` updates caller's `display_name`/`locale` only; zero graphics quality in PostgreSQL.
- [ ] `AC-2` — `POST /api/v1/me/erasure-request` (`Idempotency-Key`) sets `pending_erasure`, `purge_after_at = now + 14d`, revokes other sessions, appends HMAC `AuditLog`, gameplay returns `403 ERR_AUTH_004` -> `SCR-010`.
- [ ] `AC-3` — `POST /api/v1/me/erasure-cancel` before `purge_after_at` restores `active`, clears timestamps, appends `AuditLog`, gameplay resumes.
- [ ] `AC-4` — Purge runner cascades `DELETE FROM users` under `greenspace_app` role while FK-free `audit_logs` retains pseudonymized completion event.

## 4. Contracts

- `PATCH /api/v1/me` -> `{ display_name?, locale? }` -> `200 MeProfile`
- `POST /api/v1/me/erasure-request` (`Idempotency-Key` required, `auth_erasure` tier, CSRF) -> `200 MeProfile`
- `POST /api/v1/me/erasure-cancel` (`Idempotency-Key` required, `allowPendingErasure: true`, `auth_erasure` tier, CSRF) -> `200 MeProfile`

## 5. Files to touch

- Slice 1: `packages/contracts/src/{auth,index}.ts`, `apps/api/package.json`, `apps/api/src/infrastructure/db/repositories/{account-erasure-repository,index}.ts`, `apps/api/src/domain/auth/account-erasure-service.ts`, `apps/api/src/jobs/purge-erasure.ts`, `apps/api/src/http/routes/me.ts`, `apps/api/src/server.ts`, `apps/api/test/{unit,integration}/us-auth-02.*.test.ts`, `apps/api/test/integration/l2-backend-core.integration.test.ts`
- Slice 2: `apps/web/src/middleware.ts`, `apps/web/src/components/spaces/SpacesAuthLanding.tsx`, `apps/web/src/components/settings/{SettingsView,ErasureConfirmDialog}.tsx`, `apps/web/src/app/settings/page.tsx`, `apps/web/src/components/recovery/AccountRecoveryView.tsx`, `apps/web/src/app/account/recovery/page.tsx`, `apps/web/src/i18n/messages/{en-US,vi-VN}.json`, `apps/web/test/unit/us-auth-02-web.test.tsx`, `apps/web/e2e/settings-and-recovery.spec.ts`

## 6. Open questions / assumptions

None.

## 7. Do not re-derive

- Zero `drizzle-orm`/`pg`/`@greenspace/api` in `apps/web`.
- Keep `Cache-Control: no-store` on `/api/v1/me*` endpoints.
- Keep functions `< 50` lines, nesting `< 3`, zero raw PII in logs or `masked_diff`.
