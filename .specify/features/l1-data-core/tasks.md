# Tasks: L1 — Data Core (`l1-data-core`)

**Status:** APPROVED (`Project Owner, 2026-12-31`).
**Inputs:** `SIGNED-OFF v1.0` [baseline.md](baseline.md), [spec.md](spec.md), [plan.md](plan.md), [test-plan.md](test-plan.md)
**Location:** `.specify/features/l1-data-core/tasks.md`

## Ordered work

- [x] **T001** [`REQ-L1-001` / `US-L1-001`] **Step 3.5 Greenfield Blueprint & Root Workspace Scaffold** (`L1-T01` root)
  - **Files**: `adr/ADR-ARCH-001-architecture-blueprint.md`, `CONTEXT.md` (`## Module Map`), `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `vitest.config.ts`, `.gitignore`, `packages/contracts/{package.json,tsconfig.json}`, `packages/sim-engine/{package.json,tsconfig.json}`, `apps/api/{package.json,tsconfig.json}`
  - **Dependencies**: Gate 2 approval
  - **Verification**: `pnpm install` exits `0` and workspace graph resolves `@greenspace/contracts`, `@greenspace/sim-engine`, and `@greenspace/api`.

- [x] **T002** [`REQ-L1-001`, `REQ-L1-002`, `REQ-L1-003` / `US-L1-001`] **Slice A — Shared Contracts & Pure `sim-engine` Boundary (TDD)** (`L1-T01`)
  - **Files**: `packages/contracts/test/envelopes-and-errors.contract.test.ts`, `packages/contracts/src/{errors.ts,envelopes.ts,primitives.ts,index.ts}`, `packages/sim-engine/test/boundary.unit.test.ts`, `packages/sim-engine/src/{types.ts,index.ts}`
  - **Dependencies**: `T001`
  - **Verification**: Red → Green on `TC-L1-01` & `TC-L1-02`; `pnpm test:unit && pnpm test:contract && pnpm typecheck` exits `0`.

- [x] **T003** [`REQ-L1-008` / `US-L1-003`] **Slice B1 — Write-Time Audit HMAC Pseudonym Helper (TDD)** (`L1-T03` pure unit)
  - **Files**: `apps/api/test/unit/audit-hmac.unit.test.ts`, `apps/api/src/infrastructure/audit/{hmac.ts,index.ts}`
  - **Dependencies**: `T002`
  - **Verification**: Red → Green on `TC-L1-07`; `pnpm test:unit && pnpm typecheck` exits `0`.

- [x] **T004** [`REQ-L1-004`..`REQ-L1-007` / `US-L1-002`, `US-L1-003`] **Slice B2 — Drizzle PostgreSQL 16 13-Table Schema, `audit_logs` Role Revoke & Integration Suite (TDD)** (`L1-T02`, `L1-T03`)
  - **Files**: `apps/api/drizzle.config.ts`, `apps/api/src/infrastructure/db/{client.ts,migrate.ts,schema/{enums.ts,core.ts,audit-logs.ts,index.ts}}`, `apps/api/drizzle/**`, `apps/api/test/integration/l1-schema-and-audit.integration.test.ts`
  - **Dependencies**: `T002`, `T003`
  - **Verification**: Red → Green on `TC-L1-03`..`TC-L1-06` against PostgreSQL 16 container; `pnpm test:integration && pnpm lint && pnpm typecheck` exits `0`.

- [x] **T005** [`REQ-L1-001`..`REQ-L1-008`] **Gate 3 — Dual-Pass Code Review (`code-reviewer`)**
  - **Files**: Review findings recorded in `.specify/features/l1-data-core/review-report.md` (and any fixes applied to `packages/*` or `apps/api/*`)
  - **Dependencies**: `T004`
  - **Verification**: Pass A (standards & security), Pass B (spec fidelity), and Pass C (lean check if diff > 300 lines) report `0` unresolved `Critical` findings.

- [x] **T006** [`REQ-L1-001`..`REQ-L1-008`] **Gate 4 — Feature Documentation & Layer Close (`technical-documentation`)**
  - **Files**: `docs/features/l1-data-core/README.md`, `docs/architecture/README.md`, `docs/backlog/00-platform-layers/L1-data-core.md`, `docs/backlog/README.md`
  - **Dependencies**: `T005`
  - **Verification**: Full suite `pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:contract && pnpm test:integration` passes; feature README indexed; `L1` marked `[x]` / `status: done`; `node .agents/scripts/metrics.mjs end` recorded.

## Dependencies and parallel boundaries

- `T001 -> T002 -> { T003, T004 } -> T005 -> T006`.
- Note: `T003` (`apps/api/src/infrastructure/audit/*`) and `T004` (`apps/api/src/infrastructure/db/*`) own disjoint source directories inside `apps/api`, and `T004`'s integration test (`TC-L1-06`) consumes `createAuditPseudonym` from `T003`, so `T003` runs immediately before `T004` within Slice B.

## Coverage and completion

| Requirement / AC | Tasks | Verification evidence |
| --- | --- | --- |
| `REQ-L1-001` (`AC-1.1`) | `T001`, `T002`, `T004` | `pnpm typecheck` & `pnpm lint` exit `0` |
| `REQ-L1-002` (`AC-1.2`) | `T002` | `pnpm test:contract` (`TC-L1-01`) |
| `REQ-L1-003` (`AC-1.3`) | `T002` | `pnpm test:unit` (`TC-L1-02`) |
| `REQ-L1-004` (`AC-2.1`) | `T004` | `pnpm test:integration` (`TC-L1-03`) |
| `REQ-L1-005` (`AC-2.2`) | `T004` | `pnpm test:integration` (`TC-L1-04`) |
| `REQ-L1-006` (`AC-2.3`, `AC-3.2`) | `T004` | `pnpm test:integration` (`TC-L1-05`, `TC-L1-06`) |
| `REQ-L1-007` (`AC-3.1`, `AC-3.2`) | `T004` | `pnpm test:integration` (`TC-L1-06`) |
| `REQ-L1-008` (`AC-3.3`) | `T003` | `pnpm test:unit` (`TC-L1-07`) |
