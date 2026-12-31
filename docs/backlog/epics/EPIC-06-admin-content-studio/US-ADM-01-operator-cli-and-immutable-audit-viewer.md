---
id: "US-ADM-01"
epic: "EPIC-06"
slug: "operator-cli-and-immutable-audit-viewer"
status: "todo"
effort: "M"
context_budget: "single-session"
priority: "P1"
depends_on:
  - "L2"
  - "L3"
  - "US-AUTH-01"
blocks:
  - "US-ADM-02"
traces_to:
  - "OBJ-004"
  - "BR-GLOBAL-001"
  - "BR-GLOBAL-008"
  - "BR-GLOBAL-010"
  - "SCR-009"
  - "ERR_AUTH_003"
layers:
  - "L1-data"
  - "L2-domain"
  - "L3-api"
  - "L4-ui"
  - "L5-verification"
---

# `US-ADM-01`: `Provide Audited Operator CLI for Role and Erasure Governance and Build Immutable Audit Log Viewer`

> Target path: `docs/backlog/epics/EPIC-06-admin-content-studio/US-ADM-01-operator-cli-and-immutable-audit-viewer.md`.

## 1. Business Value & Acceptance Criteria

- **Actor & Value:** As a Project Operator / `Admin`, I need audited CLI commands (`pnpm admin:*`) to bootstrap the initial `Admin`, manage role changes, or trigger support erasure, and an immutable `AuditLog` viewer (`SCR-009`) so that every privileged action is traceable with zero player PII exposure.
- **Foundation Pointers:** `docs/foundation/01-product-foundation.md` §4 (`Won't-Have` Web User-CRM), `02-domain-and-data.md` §1 & §5–6 (`BR-GLOBAL-008`, `010`), `03-architecture-and-contracts.md` §2–3, `04-ux-and-screens.md` (`SCR-009`, `SHELL-03`), `DESIGN.md`.
- **Open Decisions / Blockers:** `none`.

### Acceptance Criteria (`AC-1..4`)

- [ ] **AC-1:** Given an existing `User` account, when the operator executes `pnpm admin:grant-role --email <addr>` or `pnpm admin:revoke-role --email <addr>`, then `User.role` updates transactionally, active `auth_sessions` for that user are revoked immediately, and an immutable `UserRoleChanged` `AuditLog` row (`actor_role = 'system_cli'`, HMAC `entity_ref`, zero raw email in `masked_diff`) is appended.
- [ ] **AC-2:** Given a support erasure request, when the operator executes `pnpm admin:request-erasure --email <addr>`, then the target account transitions to `pending_erasure` (`purge_after_at = now + 14d`), sessions revoke, and an `AccountErasureLifecycle` `AuditLog` is appended.
- [ ] **AC-3:** Given a non-`Admin` `Player` requesting `/admin/audit` or `GET /api/v1/admin/audit-logs`, when evaluated, then the request is rejected with `403 ERR_AUTH_003` and an `AuthorizationDenied` `AuditLog` entry is appended (`BR-GLOBAL-010`).
- [ ] **AC-4:** Given an authenticated `Admin` on `SCR-009` (`/admin/audit`), when filtering by `entity_type`, `actor_role`, `action`, or date range with cursor pagination, then `tabular-nums` timestamps, correlation IDs, and PII-free `masked_diff` payloads render cleanly across all 4 UX states.

## 2. Tasks by Dependency Layer

### Layer 1 — Data & Schema

- [ ] Implement cursor-paginated `AuditLogRepository` filter queries (`entity_type`, `actor_role`, `action`, `created_at` range) and CLI Drizzle transaction helpers.

### Layer 2 — Domain Logic & Business Rules

- [ ] Implement `grantAdminRole`, `revokeAdminRole`, and `supportRequestErasure` CLI use cases enforcing session revocation and write-time HMAC `AuditLog` recording (`BR-GLOBAL-010`).

### Layer 3 — API & Integration Contracts

- [ ] Expose `GET /api/v1/admin/audit-logs` (cursor pagination `limit <= 100`, `Admin` RBAC guard `ERR_AUTH_003`) and wire `pnpm admin:grant-role`, `pnpm admin:revoke-role`, `pnpm admin:request-erasure` package scripts.

### Layer 4 — UI & 4 UX States

- [ ] Build `SCR-009` (`/admin/audit`) inside `SHELL-03` using `JetBrains Mono` `tabular-nums` for IDs/timestamps, filter bar, JSON diff drawer, and `Empty`/`Loading`/`Error`/`Success` states.

### Layer 5 — Verification

- [ ] Integration tests verifying CLI role promotion/revocation + immediate session invalidation, `403 ERR_AUTH_003` logging, and zero raw email/token leakage in `audit_logs`.

## 3. `DEV_COMPLETE` Evidence

- **Lane Executed:** `<Fast | Full (T# escalation trigger)>`
- **Verification Commands & Results:** `<Exact command(s) and observed pass summary>`
- **Review / Self-Check:** `<Self-check or dual-pass code-reviewer result; zero unresolved Critical>`
- **Touched Files / Artifacts:** `<Changed paths; .specify/features/<slug>/ path for Full lane only>`
- **Completed Date:** `<YYYY-MM-DD>`
