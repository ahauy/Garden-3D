# Requirements — Pure Basis-Point Botanical Simulation Engine (`US-SIM-01`)

## 1. Business Context

- **Goals:** Deliver the pure deterministic botanical simulation engine (`packages/sim-engine`) supporting `OBJ-001` (learning plant care cause-and-effect) and `OBJ-002` (multi-environment experimentation) identically on browser Web Worker and Fastify server replay (`ADR-002`).
- **Consumers:** `apps/web` Web Worker runner & `apps/api` Command-Batch Replay service (`US-SIM-02`), plus `US-SIM-03` catalog seeds.
- **Out of Scope (Won't-Have):** DB persistence, HTTP endpoints, Web Worker plumbing, real 6–8 species botanical seed pack, UI/3D rendering.

## 2. Product Behavior

- `stepSimulationBatch(state, commands, catalog)` validates the input space state, species catalog configs, and ordered command batch (`<= 100` commands, cumulative `advance_minutes <= 10,080` in multiples of `10`), executes every command deterministically using integer basis-point arithmetic (`0..10000`) and SplitMix64 `BigInt` PRNG (`rngState`), and returns `{ state: nextState, events }` without mutating any input object.
- Living plants evolve along dual state machines: Health (`healthy -> stressed -> wilting -> dead`, with recovery `wilting -> stressed -> healthy`) and Growth (`seed -> sprout -> vegetative -> flowering_fruiting -> mature`).
- `StressEpisode` transitions emit deduplicated domain events (`stress_episode_opened`, `stress_episode_escalated`, `stress_episode_closed`) per active `primary_cause` (`BR-GLOBAL-006`).

## 3. Functional & Non-Functional Requirements

| ID | Requirement | Derived From | Priority |
| --- | --- | --- | --- |
| `REQ-SIM-001` | Provide pure integer basis-point (`0..10000`) helpers (`clampBasisPoints`, `addBasisPoints`, `scaleBasisPoints`) preserving existing `L1` exports (`BP_MIN`, `BP_MAX`, `BasisPoints`, `isBasisPoints`, `assertBasisPoints`) with zero floating-point state drift. | `BR-SIM-001`, `BR-GLOBAL-004` | Must |
| `REQ-SIM-002` | Provide a deterministic SplitMix64 `BigInt` PRNG (`nextRngState`, `nextRngInt`) operating on signed 64-bit `bigint` (`[-2^63, 2^63 - 1]`) with zero `Math.random()` usage. | `BR-SIM-002`, `BR-GLOBAL-005`, `ADR-002` | Must |
| `REQ-SIM-003` | Provide canonical `SoilType` validation (`loamy`, `sandy`, `clay`, `peat`, `chalky`) and static read-only `pH` lookup (`phTenths`: `65`, `60`, `72`, `52`, `78`; formatted `pH`: `'6.5'`, `'6.0'`, `'7.2'`, `'5.2'`, `'7.8'`) plus soil drainage/retention modifiers. | `BR-SIM-003`, `ASM-SIM-001` | Must |
| `REQ-SIM-004` | Enforce batch invariants in `stepSimulationBatch`: `<= 100` commands per batch, `advance_minutes` positive multiple of `10`, cumulative `advance_minutes <= 10,080` (`ERR_SIM_001`), and `1 <= maxPlantSlots <= 16` (`ERR_SPACE_002`). | `BR-SIM-004`, `BR-GLOBAL-003`, `BR-GLOBAL-005`, `ASM-SIM-002` | Must |
| `REQ-SIM-005` | Support `plant` command validating slot range, slot uniqueness, `plantId` uniqueness, known `speciesId`, optional `allowedSpeciesIds` (`ERR_SIM_001`), and known `soilType` (`ERR_SPACE_002`), while permitting suboptimal agronomic `soilType` to plant cleanly as `seed`/`healthy`. | `BR-SIM-003`, `BR-SIM-008`, `BR-GLOBAL-004` | Must |
| `REQ-SIM-006` | Support parameterized care commands (`water`, `fertilize`, `treat_pests`, `adjust_light`) with integer `0..10000` payloads clamped onto living plants and rejecting missing or `dead` targets (`ERR_SIM_001`), plus `harvest_or_clear` removing any existing plant and closing any open `StressEpisode` as `replanted`. | `BR-SIM-008`, `BR-GLOBAL-006`, `ASM-SIM-003` | Must |
| `REQ-SIM-007` | On each `10`-minute tick, update living plants with `Microclimate` (`temperatureBp`, `humidityBp`, `weatherExposureBp`, `ambientLightBp`), soil retention/drainage, species decay/pest rates, and bounded deterministic PRNG micro-variance in integer basis points. | `BR-SIM-005`, `BR-GLOBAL-004` | Must |
| `REQ-SIM-008` | Evaluate all 9 `primary_cause` conditions (`overwater`, `underwater`, `low_light`, `sunburn`, `poor_soil`, `nutrient_deficit`, `nutrient_burn`, `pest_infestation`, `thermal_stress`) and choose the dominant cause by largest basis-point deviation with deterministic tie-breaker precedence. | `BR-SIM-005`, `BR-SIM-006`, `ASM-SIM-002` | Must |
| `REQ-SIM-009` | Enforce Health state transitions (`healthy -> stressed -> wilting -> dead` and recovery `wilting -> stressed -> healthy`) and deduplicated single-open `StressEpisode` events (`opened`, `escalated`, `closed` with `recovered | died | replanted`) without emitting duplicate `opened` events for an ongoing cause. | `BR-SIM-006`, `BR-SIM-007`, `BR-GLOBAL-006`, `ASM-SIM-002` | Must |
| `REQ-SIM-010` | Enforce Growth state transitions (`seed -> sprout -> vegetative -> flowering_fruiting -> mature`) advancing `stageTicks` only when `healthy`, pausing during `stressed`/`wilting`, ceasing on `dead`, and setting `matureUnlocked = true` permanently while keeping `mature` plants alive until `harvest_or_clear` or `dead`. | `BR-SIM-007`, `BR-GLOBAL-007` | Must |
| `REQ-SIM-011` | Guarantee strict immutability (caller inputs deeply unchanged), zero runtime dependencies, zero DOM/framework/DB/Node imports, and `< 100ms` execution time for `10,080` simulated minutes across up to `16` plants. | `BR-SIM-001`, `ADR-002` | Must |
| `REQ-SIM-012` | Achieve `100%` branch coverage on `packages/sim-engine/src/**/*.ts` in `pnpm test:unit` covering all 9 `primary_cause` triggers, episode deduplication, `mature` lifecycle, immutability, and `< 100ms` 7-day benchmark. | `05-quality-and-gate0.md` §1 | Must |

## 4. User Stories

### `US-SIM-01` — Pure Integer Basis-Point Botanical Simulation Engine

- **Traces to:** `REQ-SIM-001`..`REQ-SIM-012`
- **AC-1:** Given identical initial `GrowingSpace` (`rngState`, `simClockMinutes`, `microclimate`), `PlantInstance` basis-point state, and ordered command batch, when `stepSimulationBatch` runs across `10,080` simulated minutes (`7` sim days), then repeated executions produce bit-identical output with zero `Math.random()`, zero floating-point state drift, and `< 100ms` execution time.
- **AC-2:** Given suboptimal agronomic `soilType` (with derived static read-only `pH`) or out-of-band care factors across all 9 `primary_cause` values, when ticks advance, then `PlantInstance` transitions deterministically `healthy -> stressed -> wilting -> dead` while pausing `stageTicks` during stress/wilting.
- **AC-3:** Given a `PlantInstance` entering `stressed` and escalating `stressed -> wilting -> dead` under the same `primary_cause` during a multi-hour step, when `StressEpisode` transitions emit events, then a single episode upgrades `severityPeak` (and closes as `died` on `dead` or `recovered` on return to `healthy`) without emitting duplicate `open` episode events (`BR-GLOBAL-006`).
- **AC-4:** Given a `healthy` plant advancing `seed -> sprout -> vegetative -> flowering_fruiting -> mature`, when `mature` threshold is reached, then `matureUnlocked` becomes `true` permanently while the plant remains alive in the space until `harvest_or_clear` or `dead` (`BR-GLOBAL-007`).
