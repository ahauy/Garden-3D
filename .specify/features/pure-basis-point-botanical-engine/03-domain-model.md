# Domain Model — Pure Basis-Point Botanical Simulation Engine (`US-SIM-01`)

- **Feature Slug:** `pure-basis-point-botanical-engine`
- **Inherited Macro Model:** `docs/foundation/02-domain-and-data.md` §2–3 & §6 (`SIGNED-OFF v1.1`).

## 1. AS-IS / TO-BE / GAP

| Aspect | AS-IS (`L1`) | TO-BE (`US-SIM-01`) | GAP / Compatibility |
| --- | --- | --- | --- |
| `packages/sim-engine` | Exports `BP_MIN`, `BP_MAX`, `BasisPoints`, `isBasisPoints`, `assertBasisPoints` only | Full pure deterministic simulation core: basis-point math, 64-bit BigInt seeded PRNG, 5-soil static pH table, 5-factor + microclimate tick reducer, dual Health/Growth lifecycles, 7 typed care commands, `StressEpisode` deduplicated event emitter, and `stepSimulationBatch` | Additive exports only; preserves all existing `L1` exports and zero-dependency boundary (`TC-L1-02`, `TC-L4-03`) |

## 2. Canonical Soil Metadata (`ASM-SIM-001`)

| `soilType` | `phTenths` (int) | Display `pH` | Moisture Retention Multiplier (bp, `10000` = 1.0x) | Drainage Rate Bonus (bp/tick) |
| --- | --- | --- | --- | --- |
| `loamy` | `65` | `6.5` | `10000` | `0` |
| `sandy` | `60` | `6.0` | `12500` (faster evaporation) | `+25` |
| `clay` | `72` | `7.2` | `7500` (slower evaporation, retains water) | `-15` |
| `peat` | `52` | `5.2` | `8500` | `-10` |
| `chalky` | `78` | `7.8` | `11500` | `+15` |

## 3. Entity State Machines

### Health & Stress-Episode Lifecycle (`BR-GLOBAL-006`, `ASM-SIM-002`)

```mermaid
stateDiagram-v2
  [*] --> healthy : plant [valid slot, known soilType, allowed species]
  healthy --> healthy : tick [zero out-of-band factors]
  healthy --> stressed : tick [>=1 factor out-of-band -> open episode(primaryCause, severity=stressed)]
  stressed --> stressed : tick [open cause still active & stressTicks <= species.wiltingStressTicks]
  stressed --> wilting : tick [stressTicks > species.wiltingStressTicks & vitalityBp > 0 -> upgrade episode severity=wilting]
  stressed --> healthy : tick [zero out-of-band factors -> close episode outcome=recovered, reset stressTicks=0]
  wilting --> stressed : tick [zero out-of-band factors & vitalityBp > 0 -> recover step]
  wilting --> dead : tick [vitalityBp == 0 -> close episode outcome=died, severity=dead]
  healthy --> [*] : harvest_or_clear
  stressed --> [*] : harvest_or_clear [close open episode outcome=replanted]
  wilting --> [*] : harvest_or_clear [close open episode outcome=replanted]
  dead --> [*] : harvest_or_clear
```

*(If a plant is `stressed`/`wilting` under `causeA`, and `causeA` returns in-band while `causeB` is out-of-band, the engine closes `causeA` as `recovered` and opens a new `StressEpisode` for `causeB` at current severity without emitting duplicate `open` events for the same cause.)*

### Growth-Stage Lifecycle (`BR-GLOBAL-007`)

```mermaid
stateDiagram-v2
  [*] --> seed : plant [stageTicks=0, matureUnlocked=false]
  seed --> sprout : tick [healthState==healthy & stageTicks >= thresholds.sproutTicks]
  sprout --> vegetative : tick [healthState==healthy & stageTicks >= thresholds.vegetativeTicks]
  vegetative --> flowering_fruiting : tick [healthState==healthy & stageTicks >= thresholds.floweringFruitingTicks]
  flowering_fruiting --> mature : tick [healthState==healthy & stageTicks >= thresholds.matureTicks -> matureUnlocked=true]
  mature --> mature : tick [remains living until harvest_or_clear or dead; matureUnlocked stays true]
```

## 4. Feature Business Rules (`BR-SIM-###`)

| ID | Rule | Traces To |
| --- | --- | --- |
| `BR-SIM-001` | All simulation numeric state (`vitalityBp`, `moistureBp`, `lightBp`, `nutrientBp`, `pestBp`, microclimate fields) MUST be integers in `0..10000`; `simClockMinutes` is a non-negative `bigint`; `rngState` is a signed 64-bit `bigint` compatible with PostgreSQL `bigint`. Arithmetic uses integer math (`Math.trunc` / `BigInt`) only — zero floating-point state accumulation and zero `Math.random()`. | `BR-GLOBAL-004`, `BR-GLOBAL-005`, `ADR-002` |
| `BR-SIM-002` | Deterministic PRNG advances `rngState` via pure SplitMix64 (`BigInt.asUintN(64, ...)` -> `BigInt.asIntN(64, ...)`) so identical `(initialState, commands)` produce bit-identical `(nextState, events)` across browsers and Node.js servers. | `BR-GLOBAL-005`, `ADR-002` |
| `BR-SIM-003` | Canonical `soilType` enum is strictly `loamy | sandy | clay | peat | chalky`, mapping to static integer `phTenths` (`65 | 60 | 72 | 52 | 78`) and derived read-only `pH` string (`'6.5'`, `'6.0'`, `'7.2'`, `'5.2'`, `'7.8'`). Planting with an unknown `soilType` throws `SimValidationError('ERR_SPACE_002')`; planting with a valid but species-suboptimal `soilType` succeeds and triggers `poor_soil` stress on ticks. | `BR-GLOBAL-004`, `ASM-SIM-001` |
| `BR-SIM-004` | Tick cadence is `TICK_MINUTES = 10` sim minutes (`1,008` ticks = `10,080` sim min = `7` sim days). `stepSimulationBatch` enforces `commands.length <= 100`, `minutes > 0 && minutes % 10 === 0`, and cumulative `advance_minutes <= 10_080` (`ERR_SIM_001`). | `BR-GLOBAL-005`, `ASM-SIM-002` |
| `BR-SIM-005` | Each 10-minute tick applies Microclimate (`temperatureBp`, `humidityBp`, `weatherExposureBp`, `ambientLightBp`) + soil drainage + bounded PRNG micro-variance to living plants (`healthState !== 'dead'`), then evaluates all 9 `primary_cause` conditions (`overwater`, `underwater`, `low_light`, `sunburn`, `poor_soil`, `nutrient_deficit`, `nutrient_burn`, `pest_infestation`, `thermal_stress`). | `BR-GLOBAL-004`, `BR-GLOBAL-006` |
| `BR-SIM-006` | When `>= 1` cause is out-of-band, `primary_cause` is chosen by largest integer severity deviation (`bp`), breaking ties by fixed precedence: `overwater > underwater > thermal_stress > sunburn > low_light > nutrient_burn > nutrient_deficit > pest_infestation > poor_soil`. At most `1` open `StressEpisode` exists per plant: while its `primary_cause` remains active, escalation `stressed -> wilting -> dead` emits `stress_episode_escalated` / `stress_episode_closed(died)` without duplicating `stress_episode_opened`. | `BR-GLOBAL-006`, `ASM-SIM-002` |
| `BR-SIM-007` | While `healthState === 'healthy'`, each tick increments `stageTicks` by `1`, recovers `vitalityBp` toward `10000`, and promotes `seed -> sprout -> vegetative -> flowering_fruiting -> mature` at species thresholds (setting `matureUnlocked = true` permanently and emitting `plant_matured` once). While `stressed` or `wilting`, `stageTicks` pauses, `stressTicks` increments, and `vitalityBp` decays deterministically; at `vitalityBp === 0`, plant transitions to `dead` permanently. | `BR-GLOBAL-007` |
| `BR-SIM-008` | Care commands validate inputs and return immutable copies: `plant` checks slot bounds (`0 <= slotIndex < maxPlantSlots <= 16`), unoccupied slot, unique `plantId`, known `speciesId`, optional `allowedSpeciesIds`, and known `soilType`; `water`, `fertilize`, `treat_pests` apply bounded `amountBp` (`0..10000`) to living plants; `adjust_light` sets `lightBp = targetLightBp` (`0..10000`); `harvest_or_clear` removes plant and closes any open `StressEpisode` as `replanted`. | `BR-GLOBAL-003`, `BR-GLOBAL-004`, `BR-GLOBAL-006`, `ASM-SIM-003` |

## 5. Logical Data Model (In-Memory Pure Types)

- `SimulationSpaceState`: `{ spaceId, environmentType, maxPlantSlots, allowedSpeciesIds?, simClockMinutes: bigint, rngState: bigint, microclimate: MicroclimateState, plants: readonly PlantInstanceState[] }`
- `PlantInstanceState`: `{ id, speciesId, slotIndex, soilType, growthStage, healthState, vitalityBp, moistureBp, lightBp, nutrientBp, pestBp, stressTicks, stageTicks, matureUnlocked, activeStressEpisode: ActiveStressEpisode | null }`
- `SpeciesSimConfig`: `{ id, optimalSoilTypes: readonly SoilType[], moistureMinBp, moistureMaxBp, lightMinBp, lightMaxBp, nutrientMinBp, nutrientMaxBp, pestMaxBp, temperatureMinBp, temperatureMaxBp, moistureDecayPerTickBp, nutrientDecayPerTickBp, pestGrowthPerTickBp, wiltingStressTicks, vitalityDecayPerTickBp, vitalityRecoveryPerTickBp, stageThresholds: { sproutTicks, vegetativeTicks, floweringFruitingTicks, matureTicks } }`
- `SimulationEvent` union: `stress_episode_opened`, `stress_episode_escalated`, `stress_episode_closed`, `plant_stage_changed`, `plant_matured`, `plant_harvested_or_cleared`.

## 6. NFR Constraints

- **Determinism:** Bit-identical output across repeated runs on any JS engine.
- **Immutability:** Zero in-place mutation of caller input state, plants, commands, or configs.
- **Performance:** `10,080` simulated minutes (`1,008` ticks) with up to `16` plants executes in `< 100ms` (`ADR-002`, `US-SIM-01` AC-1).
- **Zero External Dependencies:** Pure ESM TypeScript only (`TC-L1-02`, `TC-L4-03`).
- **Coverage:** `100%` branch coverage on `packages/sim-engine/src/**/*.ts` (`05-quality-and-gate0.md` §1).
