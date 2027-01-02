# Feature Intake — `US-AUTH-02` (`profile-erasure-recovery-and-purge`)

- **Story ID:** `US-AUTH-02` (`EPIC-01`)
- **Slug:** `profile-erasure-recovery-and-purge`
- **Lane:** `Full` (Triggers: `T3` auth/PII/erasure, `T1` diff > 250 lines / > 8 files, `T4` public API contracts)
- **Source:** `docs/backlog/epics/EPIC-01-auth-and-privacy/US-AUTH-02-profile-erasure-recovery-and-purge.md`
- **Inherited Gate 0 Baseline:** `docs/foundation/01..05` (`SIGNED-OFF v1.1`), `DESIGN.md` (`SIGNED-OFF v1.1`), `adr/ADR-003-auth-and-minimal-pii-all-ages.md`
- **Dependencies:** `US-AUTH-01` (`[x]`) — clear.
- **Open Assumptions:** None.

## Scope Delta

- **In Scope:**
  - `PATCH /api/v1/me` for caller-only `display_name` & `locale` updates (zero DB storage of device graphics quality).
  - `AccountErasureService` implementing 14-day `PendingErasure` grace window (`POST /api/v1/me/erasure-request`, revoking other sessions, write-time HMAC `AuditLog`), grace cancellation (`POST /api/v1/me/erasure-cancel`), and idempotent scheduled hard-delete purge runner (`purgeDueAccounts`, guaranteed `<= 30` days, cascading deletes across all player-owned tables + cleaning verification tokens while FK-free `audit_logs` retains pseudonymized completion event under `greenspace_app` restricted role).
  - `SCR-007` (`/settings`) in `SHELL-02` with profile preferences, device-local `localStorage` graphics tier selector, and focus-trapped two-step erasure confirmation dialog.
  - `SCR-010` (`/account/recovery`) in `SHELL-01` with localized `purge_after_at` countdown, **Cancel Erasure & Restore Account** CTA, Sign Out CTA, and all 4 UX states.
  - Integration tests under `greenspace_app` role and Playwright E2E + `axe-core` tests covering erasure request -> `SCR-010` intercept -> restore account.
- **Explicit Won't-Have:**
  - Operator CLI `pnpm admin:request-erasure` (`US-ADM-01`), WebGL capability auto-probe (`US-WB3-03`), sandbox GrowingSpace CRUD (`US-SPC-01`).
