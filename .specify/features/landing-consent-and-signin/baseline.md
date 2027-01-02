# Domain Baseline — Public Landing, Parental Consent Gate & Sign-In (`US-AUTH-01`)

- **Feature Slug:** `landing-consent-and-signin`
- **Status:** `SIGNED-OFF v1.0`
- **Signed off by:** `Automated Gate 1 Validation (2027-01-02)`
- **Inherited Macro Baseline:** `docs/foundation/01..05` (`SIGNED-OFF v1.1`), `DESIGN.md` (`SIGNED-OFF v1.1`), `adr/ADR-003-auth-and-minimal-pii-all-ages.md`

## Gate 1 Checklist

- [x] Scope delta & inherited Gate 0 evidence confirmed (`00-intake.md`)
- [x] AS-IS / TO-BE / GAP, auth state machine, `BR-AUTH-001..006`, NFRs (`03-domain-model.md`)
- [x] Complete `REQ-AUTH-001..008` and `AC-1..4` (`requirements.md`)
- [x] Zero unconfirmed `ASM-` unknowns (`ASM-PROJ-004` is pre-marketing only)
- [x] IEEE 29148 8-criterion validation passed (`validation-report.md`) with complete traceability (`traceability-matrix.md`)

## Dev Handover Brief

- **What is being built:** Auth.js v5 Drizzle adapter + additive PG16 auth tables (`auth_accounts`, `auth_verification_tokens`), PII-masked auth service & routes (`/api/auth/*` Email + Google OAuth with 5s timeout + Sign-Out, `GET /api/v1/me`) in `apps/api`; same-origin `/api/auth/*` BFF route handler, protected-route redirect middleware, `SCR-001` (`/`) with Parental Consent Gate & 4 UX states, static bilingual `SCR-011` (`/privacy`, `/terms`), and authenticated `/spaces` landing shell in `apps/web`.
- **Explicit Won't-Have:** Profile edits / `SCR-010` / 30-day purge job (`US-AUTH-02`), full sandbox spaces hub CRUD (`US-SPC-01`), Admin CLI/Audit UI (`US-ADM-01`).
- **Pointers:** `.specify/features/landing-consent-and-signin/requirements.md`, `.specify/features/landing-consent-and-signin/traceability-matrix.md`.
- **Next Step:** `technical-planning` (Gate 2).

## Implementation Closeout Note

- `v1.1` — `2027-01-02` — Implementation complete across 2 slices (`Slice 1`: contracts/PG16/API auth; `Slice 2`: web BFF/guards/`SCR-001`/`SCR-011`/`/spaces`). Review: `APPROVE` after `2` rounds (`0` Critical, `0` High, `0` Medium, `1` accepted Low). Docs indexed at `docs/features/landing-consent-and-signin/README.md`.
