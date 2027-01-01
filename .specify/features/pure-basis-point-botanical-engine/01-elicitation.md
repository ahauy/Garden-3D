# Elicitation Log — Pure Basis-Point Botanical Simulation Engine (`US-SIM-01`)

- **Feature Slug:** `pure-basis-point-botanical-engine`
- **Story:** `US-SIM-01` (`EPIC-03`)
- **Date:** 2027-01-01
- **Inherited Gate 0 Baseline:** `docs/foundation/01-product-foundation.md`..`05-quality-and-gate0.md` (`SIGNED-OFF v1.1`), `adr/ADR-002-deterministic-shared-simulation-engine.md`, `CONTEXT.md`.

## 1. Inherited Confirmed Evidence (Not Re-Interviewed)

- **Pillar 1 (Business Value):** Learners and backend replay validators need bit-identical deterministic botanical simulation (`OBJ-001`, `OBJ-002`, `ADR-002`).
- **Pillar 2 (RBAC & Access):** `packages/sim-engine` is a pure zero-dependency domain core with no auth/DB/network I/O; callers (`apps/api`, `apps/web` Web Worker) enforce RBAC/BOLA (`BR-GLOBAL-001`, `BR-GLOBAL-002`). Engine enforces optional `allowedSpeciesIds` guard for scenario spaces (`ERR_SIM_001`) and `maxPlantSlots` (`<= 16`, `BR-GLOBAL-003`).
- **Pillar 3 (State Machines):** Dual lifecycles locked in `02-domain-and-data.md` §3:
  - Health: `healthy -> stressed -> wilting -> dead` (and recovery `wilting -> stressed -> healthy`).
  - Growth: `seed -> sprout -> vegetative -> flowering_fruiting -> mature` (pauses during `stressed`/`wilting`, ceases on `dead`; `mature_unlocked` persists permanently).
- **Pillar 4 (Core Rules):** `BR-GLOBAL-004` (5 care factors in integer basis points `0..10000` + `soil_type` deriving static read-only `pH` + `Microclimate`; suboptimal soil allowed for `poor_soil`), `BR-GLOBAL-005` (session-active clock, max `10,080` sim min / `100` commands per batch, seeded `rng_state`), `BR-GLOBAL-006` (episode-scoped `StressEpisode` deduplication across 9 `primary_cause` enums), `BR-GLOBAL-007` (`mature_unlocked` persistence).
- **Pillar 5 (Workflows & Edge Cases):** Pure command-batch replay (`plant`, `water`, `adjust_light`, `fertilize`, `treat_pests`, `harvest_or_clear`, `advance_minutes`) returning immutable next state and typed domain events.
- **Pillar 6 (Data, Privacy & NFR):** Zero PII, zero floating-point state drift, zero `Math.random()`, zero runtime deps, `< 100ms` execution for `10,080` sim-minute Fast-Forward batch, `100%` branch coverage (`05-quality-and-gate0.md` §1).

## 2. Delta Elicitation — Batch 1 (Confirmed 2027-01-01)

| ID | Question | Confirmed Answer |
| --- | --- | --- |
| `ASM-SIM-001` | Canonical `soil_type` enum values & static read-only `pH` | **Confirmed:** 5 canonical soils stored with integer `phTenths`: `loamy` (`65` = pH 6.5), `sandy` (`60` = pH 6.0), `clay` (`72` = pH 7.2), `peat` (`52` = pH 5.2), `chalky` (`78` = pH 7.8). Unknown `soil_type` rejected; suboptimal agronomic soil allowed to trigger `poor_soil`. |
| `ASM-SIM-002` | Tick cadence & multi-cause `StressEpisode` resolution | **Confirmed:** `10` sim minutes per tick (`7` sim days = `1,008` ticks). `advance_minutes` rejects non-positive or non-multiple-of-10 values. Largest basis-point deviation selects `primary_cause` with fixed deterministic tie-breaker order. At most `1` open `StressEpisode` per plant at a time: keep the active episode open while its `primary_cause` remains out-of-band; switch to another cause only once the old cause recovers (closing old as `recovered`, opening new). |
| `ASM-SIM-003` | Care command payload magnitudes | **Confirmed:** Parameterized integer basis-point payloads validated in `0..10000`: `water(amountBp)`, `fertilize(amountBp)`, `treat_pests(amountBp)`, `adjust_light(targetLightBp)` clamped onto state (`0..10000`). |
