# Context Pack — `pure-basis-point-botanical-engine`

**Phase written:** `3` · **Updated:** `2027-01-01` · **Lane:** `Full`

---

## 1. Scope

Implement the pure, zero-dependency TypeScript integer basis-point (`0..10000`) botanical simulation engine inside `packages/sim-engine` (`US-SIM-01`): integer BP math, SplitMix64 signed 64-bit `BigInt` PRNG, 5 canonical soil types with static `phTenths`, 5-factor + Microclimate tick dynamics, all 9 `DiagnosisCause` rules with deviation/precedence tie-breaking, dual Health/Growth lifecycles, 7 care commands, deduplicated single-open `StressEpisode` events, `stepSimulationBatch`, and `100%` branch coverage + `< 100ms` 7-day benchmark. Out of scope: DB persistence, Fastify routes, Web Worker plumbing (`US-SIM-02`), real 6–8 species catalog seeds (`US-SIM-03`), 3D/UI rendering.

## 2. Ids in play

| Id | Type | One-line meaning |
| --- | --- | --- |
| `BR-GLOBAL-003..007` | global BR | `<=16` plants/space, 5 factors + soil pH + microclimate, `<=10,080` min / `rng_state`, episode dedup, `mature_unlocked` |
| `BR-SIM-001..008` | feature BR | Integer BP math, SplitMix64 BigInt PRNG, 5 soils, 10-min tick, 9-cause priority, single-open episode, growth pause, 7 commands |
| `REQ-SIM-001..012` | requirement | Pure engine modules, contracts, dual state machines, immutability, `<100ms` perf, `100%` branch coverage |
| `US-SIM-01` | user story | Pure integer basis-point botanical engine (`AC-1..4`) |

## 3. Acceptance criteria

- [ ] `US-SIM-01` AC-1 — Bit-identical `10,080`-min (`7`-day) replay, zero `Math.random()`, zero float drift, `< 100ms` execution
- [ ] `US-SIM-01` AC-2 — Suboptimal `soilType` (with static read-only `pH`) + all 9 `primary_cause` triggers drive `healthy -> stressed -> wilting -> dead` and pause `stageTicks`
- [ ] `US-SIM-01` AC-3 — Single `StressEpisode` upgrades `severityPeak` and closes (`died`/`recovered`/`replanted`) with zero duplicate `opened` events
- [ ] `US-SIM-01` AC-4 — `seed -> sprout -> vegetative -> flowering_fruiting -> mature` sets permanent `matureUnlocked = true` while plant remains alive

## 4. Contracts

| Surface | Shape | Notes |
| --- | --- | --- |
| `stepSimulationBatch(state, commands, catalog)` | `{ state: SimulationSpaceState, events: readonly SimulationEvent[] }` | Pure, deeply immutable; `<= 100` cmds, `<= 10,080` min (multiples of `10`) |
| `SimValidationError` | `code: 'ERR_SIM_001' \| 'ERR_SPACE_002'` | `ERR_SPACE_002` for slot/soil/quota; `ERR_SIM_001` for batch/species/state/target |
| `SOIL_PROFILES` | `loamy(65), sandy(60), clay(72), peat(52), chalky(78)` | Static `phTenths` & `phDisplay` |
| `nextRngValue` / `nextRngInt` | SplitMix64 on signed 64-bit `bigint` | PostgreSQL `bigint` compatible |

## 5. Files to touch

| Path | Why |
| --- | --- |
| `packages/sim-engine/src/basis-points.ts` | Add integer clamp/add/scale helpers (preserve L1 exports) |
| `packages/sim-engine/src/prng.ts` | SplitMix64 signed 64-bit `BigInt` PRNG |
| `packages/sim-engine/src/soil.ts` | 5 canonical soils & static read-only `pH` lookup |
| `packages/sim-engine/src/types.ts` | Enums, DTOs, commands, events, constants, `SimValidationError` |
| `packages/sim-engine/src/evaluation.ts` | Tick dynamics, 9 causes, dual Health/Growth + `StressEpisode` reducer |
| `packages/sim-engine/src/engine.ts` | Input validation, 7 command handlers, `stepSimulationBatch` |
| `packages/sim-engine/src/index.ts` | Public barrel re-exports |
| `packages/sim-engine/test/primitives-prng-soil.unit.test.ts` | Slice 1 TDD tests |
| `packages/sim-engine/test/simulation-engine.unit.test.ts` | Slice 2 TDD tests, 100% branch coverage, `<100ms` 7-day benchmark |

## 6. Open questions / assumptions

| Id | Statement | Status |
| --- | --- | --- |
| `ASM-SIM-001` | 5 soils: `loamy (6.5)`, `sandy (6.0)`, `clay (7.2)`, `peat (5.2)`, `chalky (7.8)` (`phTenths`) | `confirmed` |
| `ASM-SIM-002` | `10` min/tick; largest deviation + fixed tie-break; max `1` open episode/plant | `confirmed` |
| `ASM-SIM-003` | Parameterized integer BP command payloads (`amountBp` / `targetLightBp` in `0..10000`) | `confirmed` |

## 7. Do not re-derive

- Zero runtime dependencies, zero DOM/React/Three/Next/Fastify/Drizzle/Node imports, zero `Math.random()` (`TC-L1-02`, `TC-L4-03`).
- `DIAGNOSIS_CAUSE_PRECEDENCE`: `overwater > underwater > thermal_stress > sunburn > low_light > nutrient_burn > nutrient_deficit > pest_infestation > poor_soil`.
- Keep all existing `L1` exports in `packages/sim-engine/src/basis-points.ts` & `index.ts`.
