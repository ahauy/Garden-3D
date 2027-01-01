# Technical Specification — Pure Basis-Point Botanical Simulation Engine (`US-SIM-01`)

- **Feature Slug:** `pure-basis-point-botanical-engine`
- **Baseline:** `.specify/features/pure-basis-point-botanical-engine/baseline.md` (`SIGNED-OFF v1.0`)
- **Inherited Architecture:** `docs/foundation/03-architecture-and-contracts.md` §2–3, `adr/ADR-002-deterministic-shared-simulation-engine.md`, `adr/ADR-ARCH-001-architecture-blueprint.md`.

## 1. Module Seams & Boundary Contract

All code lives inside `packages/sim-engine/src/` with **zero runtime dependencies**, **zero DOM/framework/DB/Node imports**, and **zero `Math.random()`** (enforced by `TC-L1-02` & `TC-L4-03` ESLint rules):

| Module | Responsibility | Exports |
| --- | --- | --- |
| `src/basis-points.ts` | Integer basis-point (`0..10000`) guards & arithmetic (`REQ-SIM-001`) | `BP_MIN`, `BP_MAX`, `BasisPoints`, `isBasisPoints`, `assertBasisPoints`, `clampBasisPoints`, `addBasisPoints`, `scaleBasisPoints` |
| `src/prng.ts` | SplitMix64 64-bit signed `BigInt` deterministic PRNG (`REQ-SIM-002`) | `normalizeRngState`, `nextRngValue`, `nextRngInt` |
| `src/soil.ts` | 5 canonical soils, static `phTenths`, formatted `pH`, evaporation/drainage modifiers (`REQ-SIM-003`) | `SOIL_TYPES`, `SoilType`, `SoilProfile`, `SOIL_PROFILES`, `isSoilType`, `getSoilProfile`, `formatPhTenths` |
| `src/types.ts` | Domain enums, state DTOs, config DTOs, command union, event union, `SimValidationError`, constants (`REQ-SIM-004..010`) | `TICK_MINUTES`, `MAX_BATCH_COMMANDS`, `MAX_BATCH_MINUTES`, `MAX_PLANT_SLOTS`, `DIAGNOSIS_CAUSE_PRECEDENCE`, `SimErrorCode`, `SimValidationError`, state/config/command/event types |
| `src/evaluation.ts` | Pure single-tick microclimate dynamics, 9-cause diagnosis & precedence, Health + `StressEpisode` transition reducer, Growth stage progression (`REQ-SIM-007..010`) | `buildFactorSnapshot`, `evaluateActiveCauses`, `selectDominantCause`, `stepLivingPlantTick` |
| `src/engine.ts` | Input validation, 7 care command handlers, `stepSimulationBatch` immutable orchestrator (`REQ-SIM-004..006`, `REQ-SIM-011`) | `stepSimulationBatch` |
| `src/index.ts` | Package barrel exporting all public runtime symbols and types | Re-exports from all modules above |

Dependency DAG (strictly acyclic):
`types.ts` -> (`basis-points.ts`, `soil.ts`)
`evaluation.ts` -> (`basis-points.ts`, `prng.ts`, `soil.ts`, `types.ts`)
`engine.ts` -> (`basis-points.ts`, `soil.ts`, `types.ts`, `evaluation.ts`)
`index.ts` -> all modules.

## 2. Public Interfaces & Error Semantics

### Error Contract

`SimValidationError` extends `Error` with `readonly code: 'ERR_SIM_001' | 'ERR_SPACE_002'`:
- `ERR_SPACE_002`: invalid `maxPlantSlots` (outside integer `1..16`), unknown `soilType` enum, out-of-range `slotIndex`, or planting into an occupied slot.
- `ERR_SIM_001`: `commands.length > 100`, invalid `advance_minutes` (`<= 0`, non-integer, or `% 10 !== 0`), cumulative batch `advance_minutes > 10_080`, negative `simClockMinutes`, duplicate/empty `plantId`, unknown `speciesId`, species blocked by `allowedSpeciesIds`, invalid basis-point payload/state outside `0..10000`, invalid `SpeciesSimConfig` thresholds, missing target `plantId`, or care command targeting a `dead` plant.

### Deterministic Tick Math (Zero Floating-Point Drift)

- `scaleBasisPoints(value, multiplierBp) = Math.trunc((value * multiplierBp) / 10_000)` (integer inputs required).
- For each `10`-minute tick, living plants (`healthState !== 'dead'`) are processed in deterministic `slotIndex` ascending order (normalized at batch start or preserved deterministically in array order — using array order on cloned `plants` preserves exact replay order):
  1. Draw `microJitter` in `[-10, +10]` bp from `nextRngInt(rngState, -10, 10)` (advances `rngState` once per living plant per tick).
  2. Moisture drain:
     - `humidityFactorBp = 15_000 - microclimate.humidityBp`
     - `exposureFactorBp = 7_500 + Math.trunc(microclimate.weatherExposureBp / 2)`
     - `evapStep = scaleBasisPoints(scaleBasisPoints(species.moistureDecayPerTickBp, soil.evaporationMultiplierBp), humidityFactorBp)`
     - `moistureDrain = Math.max(0, scaleBasisPoints(evapStep, exposureFactorBp) + soil.drainageDeltaBp + microJitter)`
     - `moistureBp = clampBasisPoints(plant.moistureBp - moistureDrain)`
  3. Nutrient drain: `nutrientBp = clampBasisPoints(plant.nutrientBp - species.nutrientDecayPerTickBp)`
  4. Pest growth:
     - `pestFactorBp = 8_000 + Math.trunc(microclimate.humidityBp / 4) + Math.trunc(microclimate.weatherExposureBp / 4)`
     - `pestIncrease = Math.max(0, scaleBasisPoints(species.pestGrowthPerTickBp, pestFactorBp) + Math.trunc(microJitter / 2))`
     - `pestBp = clampBasisPoints(plant.pestBp + pestIncrease)`
  5. Evaluate all 9 `DiagnosisCause` rules against species thresholds (`moistureMinBp..MaxBp`, `lightMinBp..MaxBp`, `nutrientMinBp..MaxBp`, `pestMaxBp`, `temperatureMinBp..MaxBp`, `optimalSoilTypes` with fixed `1_500` bp deviation for `poor_soil`).
  6. Update `healthState`, `vitalityBp`, `stressTicks`, `activeStressEpisode`, and emit deduplicated `StressEpisode` events (`opened`, `escalated`, `closed`).
  7. If `healthState === 'healthy'`, increment `stageTicks`, promote `growthStage` at `stageThresholds`, set `matureUnlocked = true` permanently at `mature`, and emit `plant_stage_changed` / `plant_matured`.

## 3. Data & Persistence Impact

- Zero database schema changes (`L1` PostgreSQL 16 schema already has matching columns and enum values in `apps/api/src/infrastructure/db/schema/{enums,core}.ts`).
- `rngState: bigint` stays within signed 64-bit integer bounds `[-9223372036854775808n, 9223372036854775807n]` matching PostgreSQL `bigint`.

## 4. Performance & Verification Budgets

- `10,080` simulated minutes (`1,008` ticks) with `16` living plants: `< 100ms` wall-clock time (`REQ-SIM-011`).
- Static: `pnpm lint && pnpm typecheck` zero errors.
- Unit: `pnpm test:unit` green with `100%` branch coverage on `packages/sim-engine/src/**/*.ts` (`REQ-SIM-012`).
