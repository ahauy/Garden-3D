# `US-SIM-01` — Pure Integer Basis-Point Botanical Simulation Engine

> **Status:** `DEV_COMPLETE` (`2027-01-01`, `Full` lane — Gate 1..4 passed). `DEV_COMPLETE` denotes verified engineering completion against confirmed acceptance criteria, not a production deployment claim.
> **Package:** `packages/sim-engine` (`@greenspace/sim-engine`)
> **Baseline & Spec:** [baseline.md](../../../.specify/features/pure-basis-point-botanical-engine/baseline.md) · [spec.md](../../../.specify/features/pure-basis-point-botanical-engine/spec.md) · [review-report.md](../../../.specify/features/pure-basis-point-botanical-engine/implementation/review-report.md)

## 1. Purpose & Business Value

`@greenspace/sim-engine` provides the shared, zero-dependency, pure TypeScript botanical simulation engine executed identically by the browser Web Worker (`apps/web`) and backend Command-Batch Replay validator (`apps/api`, [ADR-002](../../../adr/ADR-002-deterministic-shared-simulation-engine.md)).

- **Bit-exact determinism:** All plant metrics use integer basis points (`0..10000`) and signed 64-bit SplitMix64 `BigInt` PRNG (`rngState`) with zero `Math.random()` and zero floating-point drift (`BR-GLOBAL-004`, `BR-GLOBAL-005`).
- **Dual plant lifecycles:** Evaluates all five care factors (`moistureBp`, `lightBp`, `nutrientBp`, `pestBp`, `soilType` -> static `pH`) modulated by `Microclimate`, driving Health (`healthy -> stressed -> wilting -> dead` with recovery) and Growth (`seed -> sprout -> vegetative -> flowering_fruiting -> mature` with permanent `matureUnlocked`, `BR-GLOBAL-007`).
- **Deduplicated `StressEpisode` events:** Emits at most one open episode per plant, upgrading `severityPeak` (`stressed -> wilting -> dead`) and closing (`recovered | died | replanted`) without duplicate `open` spam (`BR-GLOBAL-006`).

## 2. Acyclic Module Architecture

```text
packages/sim-engine/src/
  basis-points.ts  (BP_MIN/BP_MAX, safe-integer clamp/add/BigInt-scale)
        ↑
     types.ts      (SOIL_TYPES, enums, constants, DTOs, commands, events, SimValidationError)
        ↑
      soil.ts      (5-soil static phTenths/phDisplay & evaporation/drainage profiles)
      prng.ts      (SplitMix64 signed 64-bit BigInt PRNG)
        ↑
   evaluation.ts   (10-min tick dynamics, 9 causes + precedence, Health/Growth/Episode reducer)
        ↑
     engine.ts     (input validation, 7 care commands, immutable stepSimulationBatch)
        ↑
      index.ts     (public barrel re-exports)
```

- **Zero external dependencies:** Verified by `TC-L1-02` (`packages/sim-engine/test/boundary.unit.test.ts`) and `TC-L4-03` (`packages/sim-engine/test/boundary-lint.unit.test.ts`).

## 3. Public Contracts & Domain Rules

### Entrypoint

- `stepSimulationBatch(state: SimulationSpaceState, commands: readonly SimulationCommand[], catalog: SpeciesCatalog): SimulationBatchResult`
  - Returns `{ state: nextState, events }` without mutating any caller input.
  - Enforces `commands.length <= 100`, `advance_minutes` positive multiples of `TICK_MINUTES` (`10`), cumulative batch `advance_minutes <= 10_080` (`7` sim days), and `1 <= maxPlantSlots <= 16`.
  - Throws `SimValidationError` with code `'ERR_SPACE_002'` (slot bounds/occupancy, quota, unknown `soilType`) or `'ERR_SIM_001'` (batch cap, unknown/disallowed species, invalid state/payload, missing or dead care target).

### Commands (`SimulationCommand`)

`plant`, `water` (`amountBp`), `adjust_light` (`targetLightBp`), `fertilize` (`amountBp`), `treat_pests` (`amountBp`), `harvest_or_clear`, `advance_minutes` (`minutes`).

### Canonical Soil Types & Static Read-Only `pH` (`SOIL_PROFILES`)

| `soilType` | `phTenths` | `phDisplay` | `evaporationMultiplierBp` | `drainageDeltaBp` |
| --- | :---: | :---: | :---: | :---: |
| `loamy` | `65` | `6.5` | `10000` | `0` |
| `sandy` | `60` | `6.0` | `12500` | `+25` |
| `clay` | `72` | `7.2` | `7500` | `-15` |
| `peat` | `52` | `5.2` | `8500` | `-10` |
| `chalky` | `78` | `7.8` | `11500` | `+15` |

Planting a species in a valid but suboptimal `soilType` succeeds and triggers `poor_soil` stress (`POOR_SOIL_DEVIATION_BP = 1500`) on ticks.

### Deterministic PRNG Exports (`REQ-SIM-002` Refinement)

Per `CHANGELOG.md` `v1.1` and `spec.md` §1, the PRNG surface is exported as:
- `normalizeRngState(state: bigint): bigint` (signed 64-bit PostgreSQL `bigint` normalization)
- `nextRngValue(state: bigint): RngUint64Result` (SplitMix64 step)
- `nextRngInt(state: bigint, minInclusive: number, maxInclusive: number): RngIntResult`

### Nine `DiagnosisCause` Rules & Tie-Break Precedence

Largest integer basis-point deviation wins; exact ties follow `DIAGNOSIS_CAUSE_PRECEDENCE`:
`overwater > underwater > thermal_stress > sunburn > low_light > nutrient_burn > nutrient_deficit > pest_infestation > poor_soil`.

## 4. Verification & Traceability

- `pnpm test:unit` — runs `boundary.unit.test.ts`, `boundary-lint.unit.test.ts`, `primitives-prng-soil.unit.test.ts`, and `simulation-engine.unit.test.ts` (`TC-SIM-01..12`).
- `pnpm lint && pnpm typecheck` — zero lint/type errors across workspace.
- **Branch Coverage:** `100.00%` V8 precise block/branch coverage across `packages/sim-engine/src/**/*.ts`.
- **Fast-Forward Perf Budget:** `10,080` simulated minutes (`1,008` ticks) × `16` plants replays bit-identically in `< 100ms` (observed `~26ms` for two full replays + deep freeze).
