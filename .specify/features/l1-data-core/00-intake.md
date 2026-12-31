# Intake: L1 — Data Core

- **Date**: 2026-12-31
- **Requested by**: Project Owner (`/command-continue-project`)
- **Shard Source**: `docs/backlog/00-platform-layers/L1-data-core.md` (`L1-T01`..`L1-T03`)
- **Lane**: Full
- **Escalation trigger**:
  - `T1`: Expected diff > 250 lines and > 8 files across workspace config, two shared packages, 13-table Drizzle schema, SQL migrations, audit helper, and test suites.
  - `T2`: Structural PostgreSQL 16 schema and DDL migration for all 13 ERD entities plus `REVOKE UPDATE, DELETE` permissions on `audit_logs`.
  - `T3`: Security, PII, and RBAC data foundations (`users`, `auth_sessions`, `AUDIT_HMAC_SECRET` pseudonymization, non-superuser runtime role enforcement).
  - `T4`: Core domain data entities and public shared API/error contracts (`packages/contracts`, `packages/sim-engine` boundary).
- **Override**: none

## One-line problem statement

Establish the strict TypeScript `pnpm` monorepo workspace, shared Zod API/error contracts (`packages/contracts`), zero-dependency `packages/sim-engine` package boundary, and the 13-table PostgreSQL 16 Drizzle schema with FK-free append-only `audit_logs` and write-time HMAC pseudonymization so downstream layers (`L2`, `L4`, `US-SIM-01`) build against verified compile-time and database invariants.
