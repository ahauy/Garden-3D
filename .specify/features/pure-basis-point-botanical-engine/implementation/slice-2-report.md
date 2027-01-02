### Slice result: SLICE-SIM-02

- **Files changed:** `packages/sim-engine/src/evaluation.ts`, `packages/sim-engine/src/engine.ts`, `packages/sim-engine/src/index.ts`, `packages/sim-engine/test/simulation-engine.unit.test.ts`
- **REQ/BR implemented:** `REQ-SIM-004..012`, `BR-SIM-004..008`, `BR-GLOBAL-003..007`, `US-SIM-01` AC-1..4
- **Deviations from spec:** None. Exact V8 precise branch coverage verified directly via Node `node:inspector` (zero added dependencies).
- **Tests added:** 17 unit tests (`TC-SIM-04..12`, deep `Object.freeze` immutability, bit-identical 7-day 16-plant replay `<100ms`, all 9 causes & tie-breaks, episode dedup & cause switching, growth pause & permanent `matureUnlocked`).
- **Verification:** `pnpm test:unit` (10 files / 102 tests PASS, 46ms for simulation suite), `pnpm lint` PASS, `pnpm typecheck` PASS, V8 precise branch coverage **100.00%** (290/290 ranges across 7 source files).
