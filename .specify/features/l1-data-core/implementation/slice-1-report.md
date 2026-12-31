# Implementation Report — `T002` / `SLICE-L1-01`

**Slice:** `@greenspace/contracts` & `@greenspace/sim-engine` boundary core  
**Feature:** `l1-data-core` · **Stories / Reqs:** `US-L1-001`, `BR-L1-001`, `BR-L1-002`, `REQ-L1-001`, `REQ-L1-002`, `REQ-L1-003`

## 1. TDD Cycle Summary

1. **RED:** Created `packages/contracts/test/envelopes-and-errors.contract.test.ts` (`TC-L1-01`) and `packages/sim-engine/test/boundary.unit.test.ts` (`TC-L1-02`) against placeholder `src/index.ts` exports. Ran `pnpm exec vitest run packages/contracts/test packages/sim-engine/test` and confirmed expected failure (exit `1`, missing exports).
2. **GREEN:** Implemented immutable Zod 3 contract schemas, basis-point primitive, and 13-code HTTP error map in `packages/contracts/src/{primitives,errors,envelopes,index}.ts`, plus zero-dependency basis-point guards in `packages/sim-engine/src/{basis-points,index}.ts` using NodeNext `.js` relative import specifiers.
3. **VERIFY:** Re-ran slice tests, package typecheck, and package ESLint — all passed with 0 errors.

## 2. Files Changed

- `packages/contracts/src/primitives.ts` (created) — `BP_MIN`, `BP_MAX`, `BasisPointsSchema` (`0..10000` integer), `BasisPoints`.
- `packages/contracts/src/errors.ts` (created) — Frozen 13-code `ERROR_CODES` tuple, `ErrorCodeSchema`, frozen `ERROR_HTTP_STATUS` map, `ErrorCode`, `ErrorHttpStatus`.
- `packages/contracts/src/envelopes.ts` (created) — Strict `ResponseMetaSchema`, `createSuccessEnvelopeSchema(dataSchema)`, `ErrorDetailSchema`, `ErrorPayloadSchema`, `ErrorEnvelopeSchema`, and exported types.
- `packages/contracts/src/index.ts` (updated) — Public barrel re-exporting primitives, error catalog, and envelopes.
- `packages/contracts/test/envelopes-and-errors.contract.test.ts` (created) — `TC-L1-01` contract test suite (7 tests).
- `packages/sim-engine/src/basis-points.ts` (created) — Pure ES2022 `BP_MIN`, `BP_MAX`, `BasisPoints`, `isBasisPoints`, `assertBasisPoints` (`RangeError` on non-integer/out-of-bounds, `-0` normalized to `0`).
- `packages/sim-engine/src/index.ts` (updated) — Public barrel re-exporting `sim-engine` basis-point primitives.
- `packages/sim-engine/test/boundary.unit.test.ts` (created) — `TC-L1-02` zero-dependency, zero-forbidden-import/DOM/`Math.random` AST/text scan, and basis-point boundary unit tests (4 tests).

## 3. Requirements & Business Rules Implemented

- `BR-L1-001` / `REQ-L1-001..002`: Strict TypeScript `NodeNext` exports for `@greenspace/contracts`, `{ data, meta }` and `{ error }` Zod envelopes, `0..10000` integer `BasisPointsSchema`, and all 13 `ERR_<DOMAIN>_###` HTTP status mappings.
- `BR-L1-002` / `REQ-L1-003`: Zero runtime dependencies and zero framework/DB/Node/DOM/`Math.random` references in `@greenspace/sim-engine`, plus pure `0..10000` integer `assertBasisPoints(n)` validation.

## 4. Verification & Exit Status

| Command | Exit Status | Result |
| --- | --- | --- |
| `pnpm exec vitest run packages/contracts/test packages/sim-engine/test` | `0` | `2` test files passed, `11` tests passed (`TC-L1-01`, `TC-L1-02`) |
| `pnpm --filter @greenspace/contracts --filter @greenspace/sim-engine typecheck` | `0` | `0` errors across `contracts` and `sim-engine` (`tsconfig.json` + `tsconfig.test.json`) |
| `pnpm exec eslint packages/contracts packages/sim-engine` | `0` | `0` errors, `0` warnings |
| `pnpm typecheck` (workspace root) | `2` | `packages/contracts` & `packages/sim-engine` pass; fails only in out-of-scope `apps/api` (`TS18003`: no `.ts` files in `apps/api` yet) |
| `pnpm lint` (workspace root) | `2` | Fails only because out-of-scope `apps/` directory has no `.ts`/`.js` files yet |

## 5. Deviations

- None. Left `apps/api` untouched to preserve strict slice isolation (`SLICE-L1-01` owns `packages/contracts` and `packages/sim-engine` only).
