# Risk Register, Contradiction Scan & MoSCoW — `US-SIM-01`

## 1. Contradiction Scan

- **BR-SIM-001..008 vs BR-GLOBAL-003..007:** Zero conflicts. Suboptimal `soilType` is permitted (`poor_soil` stress), unknown `soilType` throws `ERR_SPACE_002`, `<= 16` slots enforced, `<= 10,080` sim min & `<= 100` commands enforced (`ERR_SIM_001`), episode deduplication strictly follows `BR-GLOBAL-006`, `matureUnlocked` retention strictly follows `BR-GLOBAL-007`.
- **State Machine Deadlock / Unreachable Check:**
  - `healthy <-> stressed <-> wilting -> dead`: all transitions reachable; `dead` is absorbing except `harvest_or_clear`.
  - `seed -> sprout -> vegetative -> flowering_fruiting -> mature`: strictly monotonic; `mature` stays living until `harvest_or_clear` or `dead`.
  - No unreachable or deadlocked states.
- **Backward Compatibility (`L1` exports):** Existing `BP_MIN`, `BP_MAX`, `BasisPoints`, `isBasisPoints`, `assertBasisPoints` remain unchanged and re-exported from `packages/sim-engine/src/index.ts`.

## 2. Risk Register

| ID | Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- | --- |
| `RISK-SIM-001` | Accidental floating-point arithmetic (`/` without `Math.trunc` or fractional multiplier) introducing cross-CPU drift | Medium | High | Use integer basis-point scaling (`Math.trunc((a * b) / 10_000)`), `BigInt` PRNG, and integer `phTenths`; assert integer invariants in unit tests |
| `RISK-SIM-002` | `BigInt` `rngState` overflow outside PostgreSQL signed 64-bit `bigint` range | Low | High | Normalize every PRNG output with `BigInt.asIntN(64, unsigned64)` so `rngState` always stays in `[-2^63, 2^63 - 1]` |
| `RISK-SIM-003` | `10,080`-minute (`1,008`-tick) loop across 16 plants exceeding `100ms` budget due to excessive object cloning inside inner loop | Medium | Medium | Perform pure working copy once per `stepSimulationBatch` invocation and freeze/return new immutable snapshot without mutating caller inputs; benchmark 16 plants × 1,008 ticks in Vitest |
| `RISK-SIM-004` | Subtle branch gaps preventing `100%` branch coverage in `packages/sim-engine` | Medium | Medium | Keep branching minimal and clean (ponytail principle), run Vitest with v8 coverage report on `packages/sim-engine/src`, and cover every guard & edge path explicitly |

## 3. Confirmed Assumptions (`ASM-SIM-###`)

| ID | Statement | Status | Evidence |
| --- | --- | --- | --- |
| `ASM-SIM-001` | Canonical `soilType` enum is `loamy (6.5)`, `sandy (6.0)`, `clay (7.2)`, `peat (5.2)`, `chalky (7.8)` stored as integer `phTenths` | `confirmed` | User confirmation (2027-01-01) |
| `ASM-SIM-002` | Tick cadence is `10` sim minutes; largest bp deviation + fixed precedence chooses `primary_cause`; at most 1 open `StressEpisode` per plant at a time | `confirmed` | User confirmation (2027-01-01) |
| `ASM-SIM-003` | Care commands use parameterized integer basis-point payloads (`amountBp` / `targetLightBp` in `0..10000`) | `confirmed` | User confirmation (2027-01-01) |

Zero open/unconfirmed assumptions remain.

## 4. MoSCoW Scope Boundary

- **Must:** Pure TS integer basis-point math, 64-bit BigInt PRNG, 5-soil static pH lookup, 5-factor + Microclimate tick reducer, dual Health & Growth state machines, 7 care commands, deduplicated `StressEpisode` event emitter, `stepSimulationBatch`, 100% branch coverage unit suite + `< 100ms` 7-day benchmark.
- **Should:** Helper constructors/validators for `SpeciesSimConfig` and `MicroclimateState` so `US-SIM-02` and `US-SIM-03` integrate cleanly without duplicating guards.
- **Could:** None (YAGNI).
- **Won't-Have:** Database persistence, Fastify HTTP routes, Web Worker wrapper (`US-SIM-02`), real 6–8 species catalog seed pack (`US-SIM-03`), 3D Three.js rendering (`US-WB3-01`), or localized Diagnosis UI strings (`US-EDU-01`).
