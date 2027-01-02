# Traceability Matrix — `US-AUTH-02` (`profile-erasure-recovery-and-purge`)

| Requirement | Business Rule | Acceptance Criteria | Layer | Verification |
| --- | --- | --- | --- | --- |
| `REQ-ERASURE-001` | `BR-ERASURE-001`, `BR-GLOBAL-002` | `AC-1` | L1–L3 | Unit + PG16 integration (`PATCH /api/v1/me` updates caller only, rejects extra fields & `pending_erasure`) |
| `REQ-ERASURE-002` | `BR-ERASURE-002`, `BR-ERASURE-003` | `AC-2` | L1–L3 | PG16 integration (`Idempotency-Key`, 14d `purge_after_at`, other sessions revoked, HMAC `AuditLog`, `403 ERR_AUTH_004`) |
| `REQ-ERASURE-003` | `BR-ERASURE-004` | `AC-3` | L1–L3 | PG16 integration (`erasure-cancel` restores `active`, clears timestamps, appends `AuditLog`, rejects post-deadline) |
| `REQ-ERASURE-004` | `BR-ERASURE-005`, `ADR-003` | `AC-4` | L1–L2 | PG16 integration under `SET LOCAL ROLE greenspace_app` verifying cascade delete & `audit_logs` survival |
| `REQ-ERASURE-005` | `BR-ERASURE-001`, `BR-ERASURE-002` | `AC-1`, `AC-2` | L4 UI | RTL unit tests (profile save, `localStorage` graphics, focus-trapped dialog) + Playwright E2E + `axe-core` |
| `REQ-ERASURE-006` | `BR-ERASURE-003`, `BR-ERASURE-004` | `AC-2`, `AC-3` | L4 UI | RTL unit tests + Playwright E2E + `axe-core` (erasure request -> `SCR-010` intercept -> restore -> `/spaces`) |
