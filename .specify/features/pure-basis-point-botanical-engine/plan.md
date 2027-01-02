# Implementation Plan — Pure Basis-Point Botanical Simulation Engine (`US-SIM-01`)

- **Feature Slug:** `pure-basis-point-botanical-engine`
- **Status:** `APPROVED (Automated Gate 2 Consistency Check, 2027-01-01)`
- **Spec:** `.specify/features/pure-basis-point-botanical-engine/spec.md`

## 1. Vertical Slice Architecture

Two cohesive sequential slices inside `packages/sim-engine` (Slice 2 consumes Slice 1 primitives):

| Slice | Owns (Disjoint Files) | Covers |
| --- | --- | --- |
| **Slice 1 — Primitives, PRNG, Soil Table & Domain Types** | `packages/sim-engine/src/basis-points.ts`, `packages/sim-engine/src/prng.ts`, `packages/sim-engine/src/soil.ts`, `packages/sim-engine/src/types.ts`, `packages/sim-engine/test/primitives-prng-soil.unit.test.ts` | `REQ-SIM-001`, `REQ-SIM-002`, `REQ-SIM-003` |
| **Slice 2 — Tick Evaluation, Dual Lifecycles, Care Commands, Batch Replay & Benchmark** | `packages/sim-engine/src/evaluation.ts`, `packages/sim-engine/src/engine.ts`, `packages/sim-engine/src/index.ts`, `packages/sim-engine/test/simulation-engine.unit.test.ts` | `REQ-SIM-004`..`REQ-SIM-012` |

## 2. Dependencies & Sequencing

1. Slice 1 executes first (TDD Red -> Green -> Verify) establishing integer basis-point helpers, SplitMix64 `BigInt` PRNG, canonical 5-soil `pH` lookup, and typed errors/DTOs.
2. Slice 2 executes next (TDD Red -> Green -> Verify) implementing the tick evaluator, 9-cause diagnosis, dual lifecycles, care command handlers, `stepSimulationBatch`, barrel exports, 100% branch coverage tests, and the `< 100ms` 7-day Fast-Forward benchmark.
3. Zero new npm dependencies added (honors `TC-L1-02` zero-dependency guard). Reuses existing `packages/sim-engine/src/basis-points.ts` and root Vitest/ESLint/TypeScript tooling.

## 3. Risks & Mitigations

- **Float drift:** All division uses `Math.trunc` on integer operands; PRNG uses `BigInt` bitwise ops.
- **Immutability breach:** `stepSimulationBatch` constructs new `plants` array and clones modified/ticked plants; tests deep-freeze input objects (`Object.freeze`) to fail fast on any accidental mutation.
- **Branch coverage:** Measure V8 branch coverage over `packages/sim-engine/src/**/*.ts` and add targeted tests for every branch.

## 4. Verification Strategy

- `pnpm test:unit` (includes existing `boundary.unit.test.ts`, `boundary-lint.unit.test.ts`, plus new Slice 1 & 2 tests)
- V8 branch coverage verification (`100%` branches across `packages/sim-engine/src/**/*.ts`)
- `pnpm lint && pnpm typecheck`
- Full workspace regression check (`pnpm test:unit && pnpm test:contract && pnpm test:web`) at Gate 4 close.
