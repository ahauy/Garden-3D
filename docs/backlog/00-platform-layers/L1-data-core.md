---
layer_id: "L1"
layer: "data-core"
status: "done"
depends_on: []
blocks:
  - "L2"
  - "L4"
  - "US-SIM-01"
traces_to:
  - "docs/foundation/02-domain-and-data.md"
  - "docs/foundation/03-architecture-and-contracts.md"
  - "adr/ADR-001-web-3d-typescript-stack.md"
  - "adr/ADR-002-deterministic-shared-simulation-engine.md"
  - "adr/ADR-003-auth-and-minimal-pii-all-ages.md"
---

# `L1` — `Data Core`

> Target path: `docs/backlog/00-platform-layers/L1-data-core.md`.
> Establishes the TypeScript monorepo workspace, shared Zod contracts, pure
> `sim-engine` package skeleton, and Drizzle PostgreSQL 16 schema + permissions.

## 1. Layer Objective & Scope Fence

- **Objective:** Establish shared compile-time contracts (`packages/contracts`), zero-dependency `packages/sim-engine` package boundaries, and the 13-entity PostgreSQL 16 Drizzle schema including FK-free append-only `audit_logs`.
- **In-Scope:** `pnpm-workspace.yaml`, strict root `tsconfig.base.json`, `packages/contracts` (standard JSON envelopes + 13 `ERR_<DOMAIN>_###` codes), `packages/sim-engine` package entry, Drizzle schema/migrations for all 13 ERD tables, basis-point (`0..10000`) check constraints, and SQL `REVOKE UPDATE, DELETE ON audit_logs`.
- **Out-of-Scope:** Botanical tick math (`US-SIM-01`), HTTP route handlers (`L2`), Auth UI (`US-AUTH-01`), and MVP 6–8 species production content seed (`US-SIM-03`).

## 2. Atomic Layer Tasks

- [x] **L1-T01**: Initialize `pnpm` TypeScript monorepo workspace, `packages/contracts`, and `packages/sim-engine` skeleton
  - **Owned paths:** `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `packages/contracts/**`, `packages/sim-engine/**`
  - **Observable exit evidence:** `pnpm typecheck` passes with strict mode; `packages/contracts` exports standard `{ data, meta }` / `{ error }` Zod envelopes and all 13 `ERR_<DOMAIN>_###` codes from `03-architecture-and-contracts.md` §3.
  - **Depends-on:** `none confirmed`
  - **Notes / Open decisions:** `ADR-001`, `ADR-002` (`packages/sim-engine` must have zero runtime dependencies on React, Three.js, Next.js, Fastify, or Drizzle).

- [x] **L1-T02**: Author Drizzle PostgreSQL 16 core domain & session tables with basis-point and uniqueness invariants
  - **Owned paths:** `apps/api/src/infrastructure/db/schema/**`, `apps/api/drizzle/**`, `apps/api/drizzle.config.ts`
  - **Observable exit evidence:** Drizzle migration generates and applies cleanly against PostgreSQL 16 creating `users`, `auth_sessions`, `space_templates` (`slug UK`, no `UK` on `environment_type`), `growing_spaces` (`rng_state`, `version`), `plant_species`, `plant_instances` (`*_bp` integer `0..10000` checks), `diagnosis_reports`, `almanac_entries`, `almanac_progress`, `mastery_badges`, `care_scenarios` (`allowed_species_ids`), and `scenario_attempts` (`growing_space_id` FK).
  - **Depends-on:** `L1-T01`
  - **Notes / Open decisions:** `02-domain-and-data.md` §2 & §4; enforce `(user_id, almanac_entry_id)` and `(user_id, badge_code)` unique constraints (`BR-GLOBAL-007`).

- [x] **L1-T03**: Author FK-free append-only `audit_logs` migration, DB role permission revoke, and write-time HMAC helper
  - **Owned paths:** `apps/api/src/infrastructure/db/schema/audit-logs.ts`, `apps/api/drizzle/**`, `apps/api/src/infrastructure/audit/**`
  - **Observable exit evidence:** Integration check verifies runtime DB role can `INSERT` and `SELECT` on `audit_logs`, receives PostgreSQL permission error on `UPDATE` or `DELETE`, and `DELETE FROM users` succeeds without FK constraint blockage (`BR-GLOBAL-010`).
  - **Depends-on:** `L1-T02`
  - **Notes / Open decisions:** `ADR-003`, `02-domain-and-data.md` §5; uses `AUDIT_HMAC_SECRET` env var name (never hardcoded).

## 3. Layer Exit Evidence (`DEV_COMPLETE`)

Record only observed results before marking `status: done` here and `[x]` in
`docs/backlog/README.md`:

- **Lane & Trigger:** `Full (T1 >250 lines/>8 files, T2 13-table PostgreSQL 16 DDL + role permissions migration, T3 users/auth_sessions/HMAC & REVOKE UPDATE/DELETE on audit_logs, T4 core ERD & @greenspace/contracts)`
- **Verification Executed:** `pnpm lint` (`PASS`), `pnpm typecheck` (`PASS`), `pnpm test:unit` (`PASS`, `7/7` tests), `pnpm test:contract` (`PASS`, `7/7` tests), `pnpm test:integration` (`PASS`, `4/4` PostgreSQL integration suites verifying 13 tables, `0..10000` checks, uniqueness, `ON DELETE RESTRICT`/`CASCADE`, and `greenspace_app` `SQLSTATE 42501` on `audit_logs` `UPDATE`/`DELETE`/`TRUNCATE`).
- **Review / Self-Check:** `Gate 3 code-reviewer Round 1/3 APPROVE — 0 Critical, 0 High, 0 Medium findings (.specify/features/l1-data-core/implementation/review-report.md)`
- **Artifacts / Touched Paths:** `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `vitest.config.ts`, `eslint.config.mjs`, `.gitignore`, `CONTEXT.md`, `adr/ADR-ARCH-001-architecture-blueprint.md`, `packages/contracts/**`, `packages/sim-engine/**`, `apps/api/**`, `docs/features/{README.md,l1-data-core/README.md}`, `.specify/features/l1-data-core/**`
