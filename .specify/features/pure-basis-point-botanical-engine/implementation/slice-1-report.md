### Slice result: SLICE-SIM-01

- **Files changed:** `packages/sim-engine/src/basis-points.ts`, `packages/sim-engine/src/prng.ts`, `packages/sim-engine/src/soil.ts`, `packages/sim-engine/src/types.ts`, `packages/sim-engine/test/primitives-prng-soil.unit.test.ts`
- **REQ/BR implemented:** `REQ-SIM-001`, `REQ-SIM-002`, `REQ-SIM-003`, `BR-SIM-001..003`
- **Deviations from spec:** `soil.ts` imports `SimValidationError` from `./types.js` while `types.ts` uses type-only `import type { SoilType } from './soil.js'` (zero runtime cycle). `src/index.ts` deferred to `SLICE-SIM-02`.
- **Tests added:** 16 unit tests (`TC-SIM-01..03`, constants, error contracts).
- **Verification:** `pnpm test:unit` (9 files / 85 tests PASS), `pnpm typecheck` PASS, `pnpm lint` PASS.
