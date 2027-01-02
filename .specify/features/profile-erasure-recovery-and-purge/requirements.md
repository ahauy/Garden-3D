# Requirements — `US-AUTH-02` (`profile-erasure-recovery-and-purge`)

## 1. Objective & Actors

Give authenticated `Player`s (and `Admin`s for their own account) full control over profile preferences (`display_name`, `locale`), device-local graphics preferences (`localStorage`), 14-day reversible `PendingErasure` recovery, and guaranteed irreversible `<= 30`-day hard-delete purging with immutable HMAC-pseudonymized audit trails (`OBJ-004`, `BR-GLOBAL-001`, `BR-GLOBAL-009`, `BR-GLOBAL-010`, `ADR-003`).

## 2. Functional Requirements (`REQ-ERASURE-###`)

- **`REQ-ERASURE-001` (Profile Update `PATCH /api/v1/me`):** Accept `{ display_name?, locale? }` (at least one field, `.strict()`), update only the authenticated active caller's `users` row, return updated `MeProfile` (`200`, `Cache-Control: no-store`), and never store device graphics quality in PostgreSQL.
- **`REQ-ERASURE-002` (Erasure Request `POST /api/v1/me/erasure-request`):** Require `Idempotency-Key` (UUID v4/v7), CSRF check, and `auth_erasure` rate limit (`10 req/min`); atomically set `status = 'pending_erasure'`, `deletion_requested_at = now`, `purge_after_at = now + 14d`, delete all other `auth_sessions` for that user, and append HMAC-pseudonymized `AccountErasureRequested` to `audit_logs` (zero PII).
- **`REQ-ERASURE-003` (Erasure Cancel `POST /api/v1/me/erasure-cancel`):** Allow `pending_erasure` callers with required `Idempotency-Key`, CSRF check, and `auth_erasure` rate limit; verify `now < purge_after_at`, atomically restore `status = 'active'` and null timestamps, and append `AccountErasureCancelled` to `audit_logs`.
- **`REQ-ERASURE-004` (Idempotent Scheduled Purge Runner):** Batch-select `status = 'pending_erasure' AND purge_after_at <= now`, delete associated `auth_verification_tokens` and physically `DELETE FROM users` (cascading all owned records), append `AccountErasurePurged` to FK-free `audit_logs`, and execute cleanly under the restricted `greenspace_app` role (`REVOKE UPDATE, DELETE ON audit_logs`).
- **`REQ-ERASURE-005` (`SCR-007` `/settings` UI):** Render in `WorkbenchShell` (`SHELL-02`) with `display_name` & `locale` form (`PATCH /api/v1/me`), device-local `localStorage` graphics quality selector (`useGraphicsPreference`), two-step erasure confirmation dialog with keyboard focus trapping and Escape restoration, redirect to `/account/recovery` on erasure request, and all 4 UX states.
- **`REQ-ERASURE-006` (`SCR-010` `/account/recovery` UI & Redirect Intercept):** Render in `PublicEntryShell` (`SHELL-01`) with localized `purge_after_at` deadline & countdown (`tabular-nums`), **Cancel Erasure & Restore Account** button (`POST /api/v1/me/erasure-cancel` -> `/spaces`), explicit Sign Out button, and redirect `PendingErasure` users from `/spaces` and `/settings` to `/account/recovery`.

## 3. Acceptance Criteria

- **`AC-1`:** Active `Player` updates `display_name` (`<= 64` sanitized) or `locale` (`vi-VN`/`en-US`) via `PATCH /api/v1/me`; only caller's row updates; zero graphics preference in PostgreSQL.
- **`AC-2`:** Active `Player` requests erasure (`POST /api/v1/me/erasure-request` + `Idempotency-Key`) -> `status = 'pending_erasure'`, `purge_after_at = now + 14d`, other sessions revoked, HMAC `AuditLog` appended, gameplay routes return `403 ERR_AUTH_004` redirecting to `/account/recovery`.
- **`AC-3`:** `PendingErasure` user cancels erasure (`POST /api/v1/me/erasure-cancel`) before `purge_after_at` -> `status = 'active'`, timestamps cleared, `AuditLog` appended, gameplay resumes.
- **`AC-4`:** Scheduled purge job deletes due `PendingErasure` accounts (`DELETE FROM users` cascades across all 8 child tables + verification tokens) under `greenspace_app` non-superuser role while FK-free `audit_logs` retains pseudonymized completion event without FK errors.
