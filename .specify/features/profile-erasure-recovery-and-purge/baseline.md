# Domain Baseline — Profile Preferences, 14-Day Erasure Recovery & 30-Day Purge (`US-AUTH-02`)

- **Feature Slug:** `profile-erasure-recovery-and-purge`
- **Status:** `SIGNED-OFF v1.0`
- **Signed off by:** `Automated Gate 1 Validation (2027-01-02)`
- **Inherited Macro Baseline:** `docs/foundation/01..05` (`SIGNED-OFF v1.1`), `DESIGN.md` (`SIGNED-OFF v1.1`), `adr/ADR-003-auth-and-minimal-pii-all-ages.md`

## Gate 1 Checklist

- [x] Scope delta & inherited Gate 0 evidence confirmed (`00-intake.md`)
- [x] Lifecycle state machine & `BR-ERASURE-001..005` (`03-domain-model.md`)
- [x] Complete `REQ-ERASURE-001..006` and `AC-1..4` (`requirements.md`)
- [x] Zero unconfirmed `ASM-` unknowns
- [x] IEEE 29148 validation passed (`validation-report.md`) with 100% traceability (`traceability-matrix.md`)

## Dev Handover Brief

- **What is being built:** `PATCH /api/v1/me`, `POST /api/v1/me/erasure-request`, `POST /api/v1/me/erasure-cancel`, transactional `AccountErasureService`, idempotent scheduled hard-delete purge runner (`purgeDueAccounts`), `SCR-007` (`/settings`) with focus-trapped two-step deletion dialog + `localStorage` graphics selector, and `SCR-010` (`/account/recovery`) with 14-day countdown and restore flow.
- **Explicit Won't-Have:** Operator CLI (`US-ADM-01`), WebGL auto-probe (`US-WB3-03`), sandbox GrowingSpace CRUD (`US-SPC-01`).
- **Next Step:** `technical-planning` (Gate 2).

## Implementation Closeout Note

- `v1.1` — `2027-01-02` — Implementation complete across 2 slices (`Slice 1`: contracts/erasure repository/service/routes/purge job; `Slice 2`: `SCR-007` `/settings`, focus-trapped erasure dialog, `SCR-010` `/account/recovery`, E2E + `axe-core`). Review: `APPROVE` after `2` rounds (`0` Critical, `0` High, `0` Medium). Docs indexed at `docs/features/profile-erasure-recovery-and-purge/README.md`.
