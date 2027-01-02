# Test & Fix Log — `US-SIM-01`

## Pass 1 (Round 1 Findings Remediation)

- **Triggered by:** Round 1 review (`[REL-001]`, `[ARCH-001]`, `[SPEC-001]`, `[LEAN-001]`, `[LEAN-002]`).
- **Changes:**
  - `packages/sim-engine/src/basis-points.ts`: `assertInteger` switched to `Number.isSafeInteger`; `scaleBasisPoints` switched to exact `BigInt` scaling with safe-integer validation (`[REL-001]`).
  - `packages/sim-engine/src/types.ts`, `soil.ts`: moved `SOIL_TYPES` & `SoilType` to `types.ts` and re-exported from `soil.ts` eliminating static import cycle (`[ARCH-001]`).
  - `packages/sim-engine/src/evaluation.ts`, `engine.ts`: replaced duplicated rank maps with `.indexOf(...)` (`[LEAN-001]`) and simplified `events.push(...result.events)` (`[LEAN-002]`).
  - `.specify/features/pure-basis-point-botanical-engine/CHANGELOG.md`: documented intentional `REQ-SIM-002` symbol refinement `nextRngState` -> `normalizeRngState` + `nextRngValue` + `nextRngInt` (`[SPEC-001]`).
  - `packages/sim-engine/test/primitives-prng-soil.unit.test.ts`: added unsafe-integer & BigInt scaling tests + `SOIL_TYPES` identity assertion.
- **Verification:** `pnpm test:unit` (10 files / 102 tests PASS), `pnpm lint` PASS, `pnpm typecheck` PASS, V8 branch coverage 100.00% (193/193), 7-day 16-plant benchmark 26ms (< 100ms).
