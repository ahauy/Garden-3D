# Implementation plan: L1 — Data Core (`l1-data-core`)

**Status:** APPROVED (`Project Owner, 2026-12-31`).
**Baseline:** `SIGNED-OFF v1.0` ([baseline.md](baseline.md)) | **Spec:** [spec.md](spec.md)
**Requirements:** [requirements.md](requirements.md) | **Date:** `2026-12-31`

## Approach and existing evidence

Follow the simplicity ladder (`AGENTS.md` §0.5):
1. Use native `pnpm` workspaces, strict `tsc --noEmit`, and `node:crypto` (`createHmac`) for `HMAC-SHA256` — zero external crypto wrapper dependencies.
2. Reuse the settled Gate 0 v1.1 blueprint (`ADR-001`, `ADR-002`, `ADR-003`): `@greenspace/contracts` (Zod 3.x), `@greenspace/sim-engine` (zero deps), and `@greenspace/api` (Drizzle ORM + `pg`).
3. Verify `audit_logs` immutability against a real PostgreSQL 16 container (Docker ephemeral Postgres 16 on dynamic/non-conflicting port) switching to non-superuser role `greenspace_app` (`RISK-L1-001`).

## Scope and file ownership

| Slice | Requirement IDs | Owned Files (Disjoint) |
| --- | --- | --- |
| **Step 3.5 Blueprint Scaffold** | `REQ-L1-001` | `adr/ADR-ARCH-001-architecture-blueprint.md`, `CONTEXT.md` (`## Module Map` append), `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `vitest.config.ts`, `.gitignore` (Node/dist/coverage entries if missing) |
| **Slice A — Shared Contracts & Pure `sim-engine`** (`L1-T01`) | `REQ-L1-001`, `REQ-L1-002`, `REQ-L1-003` | `packages/contracts/**`, `packages/sim-engine/**` |
| **Slice B — Drizzle Schema, Audit Permissions & HMAC** (`L1-T02`, `L1-T03`) | `REQ-L1-004`..`REQ-L1-008` | `apps/api/package.json`, `apps/api/tsconfig.json`, `apps/api/drizzle.config.ts`, `apps/api/src/infrastructure/db/**`, `apps/api/src/infrastructure/audit/**`, `apps/api/drizzle/**`, `apps/api/test/**` |
| **Gate 3 & Gate 4 — Review & Docs** | All `REQ-L1-001..008` | `docs/features/l1-data-core/README.md`, `docs/architecture/README.md` (feature index), `docs/backlog/00-platform-layers/L1-data-core.md`, `docs/backlog/README.md` |

## Dependencies and execution order

1. **Step 3.5 Scaffold (`T001`)**: Record `ADR-ARCH-001`, update `CONTEXT.md` Module Map, initialize root workspace manifests, and run `pnpm install` (approved by Project Owner).
2. **Slice A (`T002`)** → `@greenspace/contracts` & `@greenspace/sim-engine` (TDD: failing unit/contract tests first → implementation → `pnpm test:unit && pnpm test:contract && pnpm typecheck`).
3. **Slice B (`T003` → `T004`)** → `apps/api` Drizzle 12 core tables + FK-free `audit_logs` + `0001_l1_audit_logs_permissions.sql` + `hmac.ts` (TDD: failing HMAC unit tests & PostgreSQL 16 integration tests first → schema/migrations/helper → `pnpm test:unit && pnpm test:integration && pnpm typecheck`). *(Serialized after Slice A because `apps/api` imports `@greenspace/contracts` via `workspace:*`.)*
4. **Gate 3 Review (`T005`)**: Dual-pass `code-reviewer` (Pass A security/standards + Pass B spec fidelity + Pass C lean check if diff > 300 lines).
5. **Gate 4 Docs & Close (`T006`)**: `docs/features/l1-data-core/README.md` + index, full test suite run, mark `[x]` in shard & `docs/backlog/README.md`, close `metrics.mjs`.

## Risks and compatibility

- **Superuser privilege bypass in tests (`RISK-L1-001`)**: Mitigated by testing `audit_logs` `INSERT`/`SELECT`/`UPDATE`/`DELETE` after `SET LOCAL ROLE greenspace_app` inside transactions (while running `DELETE FROM users` under runtime privileges granted on `users`).
- **Port collision with local Homebrew PostgreSQL (`psql 18.4`)**: Ephemeral Docker PostgreSQL 16 container binds an available high local port (e.g. `55432`) and tears down cleanly after verification.
- **64-bit `bigint` precision (`RISK-L1-004`)**: Use Drizzle `bigint(..., { mode: 'bigint' })` on `sim_clock_minutes`, `rng_state`, `opened_sim_minute`, and `resolved_sim_minute`.

## Verification

- `pnpm typecheck` (`tsc -b` / `--noEmit` strict across all workspace packages)
- `pnpm lint` (boundary & syntax static check)
- `pnpm test:unit` (Vitest unit tests: `packages/sim-engine` boundary & `audit/hmac.ts`)
- `pnpm test:contract` (Vitest contract tests: `packages/contracts` envelopes, `BasisPointsSchema`, 13 error codes & HTTP statuses)
- `pnpm test:integration` (Vitest + PostgreSQL 16 container: 13 tables, `CHECK` constraints, `UNIQUE` constraints, `ON DELETE RESTRICT`, `ON DELETE CASCADE` user purge, and `greenspace_app` `REVOKE UPDATE, DELETE` enforcement)

## Decisions and optional supporting artifacts

- Inherits `ADR-001`, `ADR-002`, `ADR-003`; Step 3.5 records `adr/ADR-ARCH-001-architecture-blueprint.md`.
- Supporting artifacts: [test-plan.md](test-plan.md), [context-pack.md](context-pack.md).

## Approval and handoff

- Gate 2 requires Project Owner approval of `plan.md` + `tasks.md`.
- Downstream slices read [context-pack.md](context-pack.md) (`<= 150` lines).
