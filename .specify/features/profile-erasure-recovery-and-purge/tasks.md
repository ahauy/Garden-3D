# Tasks — `US-AUTH-02` (`profile-erasure-recovery-and-purge`)

- **Status:** `COMPLETED (2027-01-02)`

## Slice 1 — Contracts, Data, Erasure Service, API Routes & Purge Job

- [x] `T-ERASE-01` (`L1/Contracts`): Add `UpdateMeRequestSchema`, `ErasureActionRequestSchema`, and `'/account'` protected route prefix in `packages/contracts/src/auth.ts`.
- [x] `T-ERASE-02` (`L1/L2`): Implement `account-erasure-repository.ts`, `account-erasure-service.ts`, and `jobs/purge-erasure.ts` enforcing 14-day grace window, other-session revocation, transactional HMAC `AuditLog`, and idempotent cascade hard-delete under `greenspace_app`.
- [x] `T-ERASE-03` (`L3/API`): Implement `PATCH /api/v1/me`, `POST /api/v1/me/erasure-request`, and `POST /api/v1/me/erasure-cancel` in `apps/api/src/http/routes/me.ts` and wire in `server.ts`.
- [x] `T-ERASE-04` (`L5/API Tests`): Add unit tests and real PG16 integration tests (including `SET LOCAL ROLE greenspace_app` cascade purge with `REVOKE UPDATE, DELETE ON audit_logs`).

## Slice 2 — Web `SCR-007`, `SCR-010`, Focus-Trapped Dialog & E2E/a11y

- [x] `T-ERASE-05` (`L3/L4`): Update `middleware.ts` (`/account/:path*`), `SpacesAuthLanding.tsx` (`pending_erasure` redirect), i18n dictionaries (`en-US.json`, `vi-VN.json`), `SCR-007` (`/settings` + focus-trapped `ErasureConfirmDialog`), and `SCR-010` (`/account/recovery`).
- [x] `T-ERASE-06` (`L5/Web & E2E`): Add RTL unit tests for `SCR-007`, `SCR-010`, focus trap, `localStorage` graphics, and Playwright E2E + `axe-core` flow (`erasure request -> SCR-010 intercept -> restore account`).
