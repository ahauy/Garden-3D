# ADR-002: Run Deterministic Shared Botanical Simulation Engine (`sim-engine`)

- **Status:** Accepted
- **Date:** 2026-12-31 (Gate 0 v1.1)
- **Deciders:** Project Owner
- **Technical context:** `GreenSpace 3D` uses compressed time with instant `Fast-Forward` so learners can experiment and observe how the Five Care Factors and Microclimate affect plant health in real time at 60 FPS.

## Context

Running every care click or fast-forward tick over HTTP round-trips would introduce latency spikes and degrade interactive learning. Conversely, trusting unvalidated client JSON blobs blindly risks save corruption or invalid botanical states reaching the database.

## Decision

Implement `packages/sim-engine` as a **pure TypeScript Hexagonal domain package** with zero framework, DOM, Three.js, or database dependencies:
- **Integer Basis-Point Arithmetic (`0..10000`):** Represents `vitality_bp`, `moisture_bp`, `light_bp`, `nutrient_bp`, and `pest_bp` (`0.00%..100.00%`) plus integer `stress_ticks` and `stage_ticks`, eliminating IEEE-754 floating-point drift across client and server CPUs. Static soil `pH` is derived read-only from `soil_type` metadata.
- **Session-Active Clock & Web Worker Stepping:** `sim_clock_minutes` advances **only** while that `GrowingSpace` is open and unpaused (`1 real second = 10 sim minutes`) or via `Fast-Forward` (`+6h` / `+24h`, capped at `<= 10,080 sim minutes` = `7 sim days` per batch); inactive/offline spaces remain paused. Multi-tick `Fast-Forward` batches execute inside a browser Web Worker to stay `< 100ms` without dropping R3F `30–60 FPS`.
- **Command-Batch Replay Validation:** `POST /api/v1/spaces/:id/sync` submits `{ expected_version, commands[] }`. `apps/api` loads the authoritative `GrowingSpace` (`rng_state`, `sim_clock_minutes`, `PlantInstance` state), replays `commands[]` deterministically through `packages/sim-engine`, evaluates episode-scoped `DiagnosisReport` transitions (`BR-GLOBAL-006`) and idempotent `AlmanacProgress`/`MasteryBadge` unlocks (`BR-GLOBAL-007`), and commits with optimistic locking (`409 ERR_SIM_002` on stale version, `422 ERR_SIM_001` on invalid command/invariant).

## Consequences

- **Positive:** Bit-exact client/server determinism, zero cheating vector for badges/almanac, 100% pure unit-testable botanical rules (`Vitest`), and non-blocking 60 FPS UI during Fast-Forward bursts.
- **Negative:** All care and clock actions must be serialized as typed command DTOs in `packages/contracts`; multi-tab edits require optimistic conflict resolution (`409 ERR_SIM_002`).

### Alternatives considered

1. **Pure Server-Authoritative Simulation** — Eliminates client sync conflicts, but adds network latency to every watering/fast-forward interaction and raises backend compute cost.
2. **Client-Only Simulation with Blind JSON Save** — Simplest API, but vulnerable to corrupted saves, version drift, and untrusted badge/almanac unlocks.

## Related

- `CONTEXT.md` entries: `Sim Engine`, `Command-Batch Replay`, `Five Care Factors`, `Fast-Forward`, `Microclimate`, `Stress Episode`
- Foundation docs: `docs/foundation/02-domain-and-data.md`, `docs/foundation/03-architecture-and-contracts.md`
