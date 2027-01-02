# Intake: Pure Integer Basis-Point Botanical Simulation Engine (`US-SIM-01`)

- **Date**: 2027-01-01
- **Requested by**: Product Backlog (`docs/backlog/epics/EPIC-03-deterministic-sim-engine/US-SIM-01-pure-basis-point-botanical-engine.md`)
- **Lane**: Full
- **Escalation trigger**: T1 (expected diff > 250 lines and > 8 files), T4 (new core shared simulation engine service & public internal contract consumed by `apps/web` Web Worker and `apps/api` Command-Batch Replay)
- **Override**: none

## One-line problem statement

Implement the pure, zero-dependency TypeScript integer basis-point (`0..10000`) botanical simulation engine (`packages/sim-engine`) evaluating all five care factors, `GrowingSpace` `Microclimate`, seeded PRNG (`rng_state`), dual Health/Growth lifecycles, care commands, and deduplicated `StressEpisode` events identically on browser and server (`BR-GLOBAL-004..007`, `ADR-002`).
