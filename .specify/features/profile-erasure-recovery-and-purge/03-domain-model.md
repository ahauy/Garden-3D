# Domain Model — `US-AUTH-02` (`profile-erasure-recovery-and-purge`)

## 1. Account Erasure Lifecycle State Machine

```mermaid
stateDiagram-v2
  [*] --> Active : auth_verified
  Active --> Active : profile_updated [PATCH /api/v1/me; own display_name & locale only]
  Active --> PendingErasure : erasure_requested [purge_after_at = now + 14d; revoke other sessions; AuditLog]
  PendingErasure --> Active : erasure_cancelled [now < purge_after_at; clear timestamps; AuditLog]
  PendingErasure --> [*] : hard_delete_purged [now >= purge_after_at; DELETE users CASCADE; AuditLog survives]
```

## 2. Feature Business Rules (`BR-ERASURE-###`)

| ID | Rule | Traces To |
| --- | --- | --- |
| `BR-ERASURE-001` | `PATCH /api/v1/me` updates only `display_name` (1..64 sanitized non-email chars) and/or `locale` (`vi-VN`/`en-US`) on `request.authUser.id`. Extra fields (including graphics quality, role, status, email) are rejected. `PendingErasure` callers receive `403 ERR_AUTH_004`. | `BR-GLOBAL-001`, `BR-GLOBAL-002`, `AC-1` |
| `BR-ERASURE-002` | `POST /api/v1/me/erasure-request` (with required `Idempotency-Key`, CSRF check, `auth_erasure` `10 req/min` rate limit) transitions `active -> pending_erasure`, sets `deletion_requested_at = now` and `purge_after_at = now + 14 calendar days`, deletes all other `auth_sessions` rows for that user (preserving the caller's current session), and appends an HMAC-pseudonymized `AccountErasureRequested` `AuditLog` in the same transaction. | `BR-GLOBAL-009`, `BR-GLOBAL-010`, `AC-2` |
| `BR-ERASURE-003` | While `status = 'pending_erasure'`, gameplay/settings/catalog endpoints return `403 ERR_AUTH_004`; only `/account/recovery` (`SCR-010`), `GET /api/v1/me`, `POST /api/v1/me/erasure-cancel`, and `POST /api/auth/signout` remain permitted. | `BR-GLOBAL-001`, `AC-2` |
| `BR-ERASURE-004` | `POST /api/v1/me/erasure-cancel` (with required `Idempotency-Key`, CSRF check, `auth_erasure` rate limit) restores `pending_erasure -> active` when `now < purge_after_at`, clears `deletion_requested_at` and `purge_after_at`, and appends `AccountErasureCancelled` `AuditLog` in the same transaction. Requests after `purge_after_at` fail with `403 ERR_AUTH_004`. | `BR-GLOBAL-009`, `BR-GLOBAL-010`, `AC-3` |
| `BR-ERASURE-005` | Scheduled purge runner selects `status = 'pending_erasure' AND purge_after_at <= now` in bounded batches, deletes matching `auth_verification_tokens` and physically executes `DELETE FROM users` (`ON DELETE CASCADE` across `auth_sessions`, `auth_accounts`, `growing_spaces`, `plant_instances`, `diagnosis_reports`, `almanac_progress`, `mastery_badges`, `scenario_attempts`), and appends `AccountErasurePurged` to FK-free `audit_logs` under the restricted `greenspace_app` role (`REVOKE UPDATE, DELETE`). | `BR-GLOBAL-009`, `BR-GLOBAL-010`, `ADR-003`, `AC-4` |
