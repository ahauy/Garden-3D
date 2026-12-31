# ADR-003: Mandatory Auth.js (Email + Google) with Minimal PII for All Ages

- **Status:** Accepted
- **Date:** 2026-12-31 (Gate 0 v1.1)
- **Deciders:** Project Owner
- **Technical context:** `GreenSpace 3D` requires server-persisted multi-space progress and Admin catalog governance while serving an all-ages audience (including children and families).

## Context

Mandatory authentication enables seamless cloud persistence across sessions and clear `Player`/`Admin` RBAC boundaries, but collecting personal data from an all-ages audience introduces privacy and child-safety obligations.

## Decision

Use **Auth.js v5 / OAuth2** (Email + Google OAuth) paired with **Same-Origin BFF Routing**, **DB-Backed Sessions**, and **All-Ages Privacy Minimization** (`BR-GLOBAL-001`, `BR-GLOBAL-009`, `BR-GLOBAL-010`):
- **Same-Origin BFF & Immediate Session Revocation:** Browser requests `/api/v1/*` on the `apps/web` origin (proxied server-side to Fastify `apps/api`). Sessions are persisted in PostgreSQL (`auth_sessions`) via `HttpOnly; Secure; SameSite=Lax` cookies with strict CSRF `Origin`/`Host` header checks on mutating methods, guaranteeing zero third-party cookie blockage and instant revocation on logout, role change, or erasure request.
- **Public OAuth Verification & Legal Routes:** Unauthenticated access is restricted strictly to `/`, `/privacy`, `/terms`, `/api/auth/*`, and `/api/v1/health`, satisfying Google OAuth 2.0 Consent Screen verification requirements.
- **Parental Consent Gate (Vietnam Decree `13/2023/NĐ-CP` Art. 20 & COPPA):** Users `>= 16` self-register; learners `< 16` register using a Parent/Guardian email with explicit guardian consent attestation (`age_gate_mode = 'guardian_consented'`, `guardian_consent_at`), storing zero child date-of-birth, phone, address, or uploaded media.
- **14-Day Grace Window & 30-Day Hard-Delete SLA + FK-Free Audit Logs:** Deletion requests transition accounts to `pending_erasure` (`403 ERR_AUTH_004` gameplay lock, reversible via `SCR-010` within `14 calendar days`) followed by irreversible hard-delete of `User` and owned saves within `<= 30 calendar days`. Immutable `audit_logs` (`REVOKE UPDATE, DELETE`) record write-time HMAC-SHA256 pseudonyms (`actor_ref`, `entity_ref`) with zero DB FK to `users.id`.

## Consequences

- **Positive:** Eliminates cross-origin cookie failures, passes Google OAuth verification, satisfies Vietnam `NĐ 13/2023/NĐ-CP` child-data rules by design, and prevents FK deadlocks between immutable `audit_logs` and hard-deleted `users`.
- **Negative:** Requires login + age/guardian attestation before first garden save (no anonymous guest sandbox in MVP); external legal counsel review remains scheduled prior to public regional marketing (`ASM-PROJ-004`).

### Alternatives considered

1. **Local-Only Browser Storage (No Accounts)** — Zero PII risk, but loses progress across browsers/devices and cannot support Admin-governed server persistence.
2. **Optional Guest + Cloud Sync Upgrade** — Lower onboarding friction, but adds guest-to-account merge complexity rejected for MVP in favor of mandatory login.

## Related

- `CONTEXT.md` entries: `Growing Space`, `Parental Consent Gate`
- Foundation docs: `docs/foundation/02-domain-and-data.md`, `docs/foundation/03-architecture-and-contracts.md`
