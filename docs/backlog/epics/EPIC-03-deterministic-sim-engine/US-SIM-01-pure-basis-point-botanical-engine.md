---
id: "US-SIM-01"
epic: "EPIC-03"
slug: "pure-basis-point-botanical-engine"
status: "done"
effort: "L"
context_budget: "single-session"
priority: "P0"
depends_on:
  - "L1"
blocks:
  - "US-SIM-02"
  - "US-SIM-03"
traces_to:
  - "OBJ-001"
  - "OBJ-002"
  - "BR-GLOBAL-004"
  - "BR-GLOBAL-005"
  - "BR-GLOBAL-006"
  - "BR-GLOBAL-007"
  - "ADR-002"
layers:
  - "L2-domain"
  - "L5-verification"
---

# `US-SIM-01`: `Implement Pure Integer Basis-Point Botanical Simulation Engine and Dual Plant Lifecycles`

> Target path: `docs/backlog/epics/EPIC-03-deterministic-sim-engine/US-SIM-01-pure-basis-point-botanical-engine.md`.

## 1. Business Value & Acceptance Criteria

- **Actor & Value:** As a learner (and backend replay validator), I need a pure TypeScript botanical engine evaluating all 5 care factors in integer basis points (`0..10000`) modulated by `GrowingSpace` `Microclimate` and seeded PRNG so that identical command sequences produce bit-identical plant growth and diagnosis outcomes on browser and server.
- **Foundation Pointers:** `docs/foundation/02-domain-and-data.md` §2–3 & §6 (`BR-GLOBAL-004..007`), `03-architecture-and-contracts.md` §2, `CONTEXT.md`, `adr/ADR-002-deterministic-shared-simulation-engine.md`.
- **Open Decisions / Blockers:** `none` (engine takes parameterized `PlantSpecies` & `SpaceTemplate` threshold configs; real 6–8 species catalog values arrive in `US-SIM-03`).

### Acceptance Criteria (`AC-1..4`)

- [x] **AC-1:** Given identical initial `GrowingSpace` (`rng_state`, `sim_clock_minutes`, `Microclimate`), `PlantInstance` basis-point state (`vitality_bp`, `moisture_bp`, `light_bp`, `nutrient_bp`, `pest_bp`, `stress_ticks`, `stage_ticks`), and ordered command batch, when `stepSimulationBatch` runs across `10,080` simulated minutes (`7` sim days), then repeated executions produce bit-identical output with zero `Math.random()`, zero floating-point state drift, and `< 100ms` execution time.
- [x] **AC-2:** Given suboptimal agronomic `soil_type` (with derived static read-only `pH`) or out-of-band care factors (`overwater`, `underwater`, `low_light`, `sunburn`, `poor_soil`, `nutrient_deficit`, `nutrient_burn`, `pest_infestation`, `thermal_stress`), when ticks advance, then `PlantInstance` transitions deterministically `Healthy -> Stressed -> Wilting -> Dead` while pausing `stage_ticks` during stress/wilting.
- [x] **AC-3:** Given a `PlantInstance` entering `Stressed` and escalating `Stressed -> Wilting -> Dead` under the same `primary_cause` during a multi-hour step, when `StressEpisode` transitions emit events, then a single episode upgrades `severity_peak` (and closes as `died` on `Dead` or `recovered` on return to `Healthy`) without emitting duplicate `open` episode events (`BR-GLOBAL-006`).
- [x] **AC-4:** Given a `Healthy` plant advancing `Seed -> Sprout -> Vegetative -> FloweringFruiting -> Mature`, when `Mature` threshold is reached, then `mature_unlocked` becomes `true` permanently while the plant remains alive in the space until harvested/replanted or dead (`BR-GLOBAL-007`).

## 2. Tasks by Dependency Layer

### Layer 2 — Domain Logic & Business Rules

- [x] Implement pure immutable integer basis-point (`0..10000`) math, deterministic seeded PRNG (`rng_state`), and static soil `pH` lookup inside `packages/sim-engine`.
- [x] Implement the 5-factor + `Microclimate` tick reducer, dual Health (`Healthy..Dead`) and Growth (`Seed..Mature`) state machines, care commands (`plant`, `water`, `adjust_light`, `fertilize`, `treat_pests`, `harvest_or_clear`, `advance_minutes`), and `StressEpisode` event emitter (`BR-GLOBAL-004..007`).

### Layer 5 — Verification

- [x] Achieve `100%` branch coverage in `packages/sim-engine` (`pnpm test:unit`) covering all 9 `primary_cause` triggers, episode deduplication, `Mature` lifecycle, immutability checks, and `< 100ms` 7-day Fast-Forward benchmark.

## 3. `DEV_COMPLETE` Evidence

- **Lane Executed:** `Full (T1 >250 lines & >8 files; T4 new core shared simulation engine contract)`
- **Verification Commands & Results:** `pnpm lint` PASS (0 errors); `pnpm typecheck` PASS; `pnpm test:unit` PASS (10 files / 102 tests, 26ms for two 7-day 16-plant replays `<100ms`); `pnpm test:contract` PASS (2 files / 11 tests); `pnpm test:web` PASS (7 files / 52 tests); V8 precise branch coverage on `packages/sim-engine/src/**/*.ts`: `100.00%` (193/193 blocks/branches, 0 missed).
- **Review / Self-Check:** Dual-pass adversarial `code-reviewer` (Pass A Standards/Security, Pass B Spec Fidelity, Pass C Lean) — Round 1 `CONDITIONAL APPROVE` (0 Critical, 0 High, 3 Medium, 2 Lean) -> 1 scoped fix pass -> Round 2 `APPROVE` (0 Critical, 0 High, 0 Medium, 0 Lean open).
- **Touched Files / Artifacts:** `packages/sim-engine/src/{basis-points,prng,soil,types,evaluation,engine,index}.ts`, `packages/sim-engine/test/{primitives-prng-soil,simulation-engine}.unit.test.ts`, `docs/features/pure-basis-point-botanical-engine/README.md`, `docs/features/README.md`, `CONTEXT.md`, `.specify/features/pure-basis-point-botanical-engine/`.
- **Completed Date:** `2027-01-01`
