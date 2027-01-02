# Domain Baseline — Pure Basis-Point Botanical Simulation Engine (`US-SIM-01`)

- **Feature Slug:** `pure-basis-point-botanical-engine`
- **Status:** `SIGNED-OFF v1.0`
- **Signed off by:** `Automated Gate 1 Validation (2027-01-01)`
- **Inherited Macro Baseline:** `docs/foundation/01..05` (`SIGNED-OFF v1.1`), `adr/ADR-002-deterministic-shared-simulation-engine.md`

## Gate 1 Checklist

- [x] Business value & inherited Gate 0 evidence confirmed (`01-elicitation.md`)
- [x] AS-IS / TO-BE / GAP, canonical soil table, Mermaid state machines, `BR-SIM-001..008`, NFRs (`03-domain-model.md`)
- [x] Contradiction scan clean, risks mitigated, MoSCoW Won't-Have explicit (`04-risk-register.md`)
- [x] Zero unconfirmed `ASM-` unknowns (`ASM-SIM-001..003` confirmed by user)
- [x] IEEE 29148 8-criterion validation passed (`validation-report.md`) with complete traceability (`traceability-matrix.md`)

## Dev Handover Brief

- **What is being built:** Complete pure TypeScript deterministic botanical simulation engine inside `packages/sim-engine` (`BP` math, SplitMix64 `BigInt` PRNG, 5 canonical soil types with static `phTenths`, 5-factor + Microclimate tick reducer, dual Health & Growth state machines, 7 typed care commands, deduplicated `StressEpisode` event emitter, and `stepSimulationBatch`).
- **Explicit Won't-Have:** DB persistence, Fastify sync routes, Web Worker wrapper (`US-SIM-02`), 6–8 real species seed pack (`US-SIM-03`), 3D/UI rendering (`US-WB3-01`).
- **Accepted Risks & Mitigations:** Float drift (integer basis-point scaling + `BigInt` PRNG), 64-bit signed `bigint` overflow (`BigInt.asIntN(64, ...)`), 7-day perf budget (avoid redundant inner-loop clones + benchmark `< 100ms` for 16 plants × 1,008 ticks), branch coverage gaps (clean minimal code + Vitest v8 branch coverage check).
- **Pointers:** `.specify/features/pure-basis-point-botanical-engine/requirements.md`, `.specify/features/pure-basis-point-botanical-engine/traceability-matrix.md`.
- **Next Step:** `technical-planning` (Gate 2).

## Implementation Closeout Note

- `v1.1` — `2027-01-01` — Implementation complete via `implementation-orchestrator`. Slices: `2` (`SLICE-SIM-01`, `SLICE-SIM-02`). Review: `APPROVE` after `1` scoped fix pass (`2` review rounds, `0` open findings). Docs indexed at `docs/features/pure-basis-point-botanical-engine/README.md`.
