# L1 — Data Core (`l1-data-core`)

> **Status**: `DEV_COMPLETE` (Gate 1..4 passed, `2026-12-31`) · **Shard**: [L1-data-core.md](../../backlog/00-platform-layers/L1-data-core.md) · **Spec**: [spec.md](../../../.specify/features/l1-data-core/spec.md)

## 1. What & Why

`L1 — Data Core` establishes the compile-time and persistence foundation for **GreenSpace 3D**:
1. **Strict TypeScript Monorepo**: `pnpm` workspace (`apps/*`, `packages/*`) with `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`, and ESLint module-boundary enforcement ([ADR-ARCH-001](../../../adr/ADR-ARCH-001-architecture-blueprint.md)).
2. **Shared API & Error Contracts (`@greenspace/contracts`)**: Canonical `{ data, meta }` and `{ error }` Zod envelopes, `0..10000` integer basis-point validator, and all 13 `ERR_<DOMAIN>_###` error codes paired with HTTP statuses ([03-architecture-and-contracts.md](../../foundation/03-architecture-and-contracts.md)).
3. **Pure Simulation Boundary (`@greenspace/sim-engine`)**: Zero-dependency ESM TypeScript boundary isolated from React, Three.js, Next.js, Fastify, Drizzle, Node, DOM, and `Math.random()` ([ADR-002](../../../adr/ADR-002-deterministic-shared-simulation-engine.md)).
4. **13-Table PostgreSQL 16+ Drizzle Schema & Immutable Audit Trail (`@greenspace/api`)**: Full relational schema with basis-point (`0..10000`) `CHECK` constraints, player `ON DELETE CASCADE`, catalog `ON DELETE RESTRICT`, FK-free append-only `audit_logs` (`REVOKE UPDATE, DELETE, TRUNCATE` on non-superuser role `greenspace_app`), and write-time `HMAC-SHA256` pseudonymization ([02-domain-and-data.md](../../foundation/02-domain-and-data.md), [ADR-003](../../../adr/ADR-003-auth-and-minimal-pii-all-ages.md)).

## 2. Quickstart & Verification Commands

```bash
pnpm install
pnpm lint
pnpm typecheck
pnpm test:unit
pnpm test:contract
pnpm test:integration
```

- `pnpm test:integration` connects to `DATABASE_URL` when set; otherwise it spawns an isolated ephemeral PostgreSQL cluster (`initdb` + `pg_ctl`) in `os.tmpdir()` on a dynamically allocated `127.0.0.1` port and tears it down automatically after tests finish.
- Generate new Drizzle migrations from `apps/api/src/infrastructure/db/schema/index.ts`:
  ```bash
  pnpm --filter @greenspace/api db:generate
  ```

## 3. Architecture & Module Seams

| Package / Path | Responsibility | Key Exports |
| --- | --- | --- |
| [packages/contracts/src/index.ts](../../../packages/contracts/src/index.ts) | Shared Zod response/error envelopes, `0..10000` basis-point primitive, 13 `ERR_<DOMAIN>_###` codes & HTTP statuses | `createSuccessEnvelopeSchema`, `ErrorEnvelopeSchema`, `BasisPointsSchema`, `ERROR_CODES`, `ERROR_HTTP_STATUS` |
| [packages/sim-engine/src/index.ts](../../../packages/sim-engine/src/index.ts) | Pure deterministic basis-point constants & runtime integer guard (`0` dependencies) | `BP_MIN`, `BP_MAX`, `BasisPoints`, `isBasisPoints`, `assertBasisPoints` |
| [apps/api/src/infrastructure/db/index.ts](../../../apps/api/src/infrastructure/db/index.ts) | Drizzle PG16 client, migration runner, 16 `pgEnum`s, 12 domain/session tables + FK-free `audit_logs` | `createDatabaseClient`, `runMigrations`, `users`, `authSessions`, `spaceTemplates`, `growingSpaces`, `plantSpecies`, `plantInstances`, `diagnosisReports`, `almanacEntries`, `almanacProgress`, `masteryBadges`, `careScenarios`, `scenarioAttempts`, `auditLogs` |
| [apps/api/src/infrastructure/audit/index.ts](../../../apps/api/src/infrastructure/audit/index.ts) | Fail-closed write-time `HMAC-SHA256` pseudonymization (`AUDIT_HMAC_SECRET >= 32` chars) | `createAuditPseudonym`, `AuditConfigError`, `MIN_AUDIT_HMAC_SECRET_LENGTH` |

## 4. Database Invariants & Rollback Notes

- **Migrations**:
  - [0000_l1_core_schema.sql](../../../apps/api/drizzle/0000_l1_core_schema.sql): Creates 16 PostgreSQL enums, all 13 tables, `0..10000` integer checks on `vitality_bp`, `moisture_bp`, `light_bp`, `nutrient_bp`, `pest_bp`, `max_plant_slots` (`1..16`), `email = lower(email)`, `< 16` `guardian_consent_at` check, non-empty `allowed_species_ids` JSON array check, multi-template `space_templates.slug` UK (no UK on `environment_type`), `(user_id, almanac_entry_id)` and `(user_id, badge_code)` uniqueness, player `ON DELETE CASCADE`, and catalog `ON DELETE RESTRICT`.
  - [0001_l1_audit_logs_permissions.sql](../../../apps/api/drizzle/0001_l1_audit_logs_permissions.sql): Provisions non-superuser `NOBYPASSRLS` role `greenspace_app`, grants CRUD on the 12 mutable tables, revokes `ALL` (`UPDATE`, `DELETE`, `TRUNCATE`) on `audit_logs` from `PUBLIC` and `greenspace_app`, and grants `SELECT, INSERT` on `audit_logs` to `greenspace_app`.
- **Rollback**: Initial greenfield DDL (`0` pre-existing production data). Local/dev reset drops the test database or public schema cleanly.

## 5. Requirement & Test Traceability

| Requirement | Story / Task | Automated Verification |
| --- | --- | --- |
| `REQ-L1-001` | `US-L1-001` (`L1-T01`) | `pnpm lint && pnpm typecheck` |
| `REQ-L1-002` | `US-L1-001` (`L1-T01`) | `TC-L1-01`: [envelopes-and-errors.contract.test.ts](../../../packages/contracts/test/envelopes-and-errors.contract.test.ts) |
| `REQ-L1-003` | `US-L1-001` (`L1-T01`) | `TC-L1-02`: [boundary.unit.test.ts](../../../packages/sim-engine/test/boundary.unit.test.ts) |
| `REQ-L1-004`..`007` | `US-L1-002`, `US-L1-003` (`L1-T02`, `L1-T03`) | `TC-L1-03`..`06`: [l1-schema-and-audit.integration.test.ts](../../../apps/api/test/integration/l1-schema-and-audit.integration.test.ts) |
| `REQ-L1-008` | `US-L1-003` (`L1-T03`) | `TC-L1-07`: [audit-hmac.unit.test.ts](../../../apps/api/test/unit/audit-hmac.unit.test.ts) |
