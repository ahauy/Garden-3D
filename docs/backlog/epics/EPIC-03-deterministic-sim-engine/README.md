---
epic_id: "EPIC-03"
slug: "deterministic-sim-engine"
status: "todo"
moscow: "Must"
priority: "P0"
traces_to:
  goals:
    - "OBJ-001"
    - "OBJ-002"
  business_rules:
    - "BR-GLOBAL-003"
    - "BR-GLOBAL-004"
    - "BR-GLOBAL-005"
    - "BR-GLOBAL-006"
    - "BR-GLOBAL-007"
  personas:
    - "Everyday Beginner Learner (Youth / Adult)"
    - "Young Learner / Family Player (Child < 16 with Parent/Guardian Consent)"
---

# `EPIC-03` — `Deterministic Shared Botanical Simulation Engine & Sync`

> Target path: `docs/backlog/epics/EPIC-03-deterministic-sim-engine/README.md`.

## 1. Epic Outcome & Traceability

- **Confirmed User / Business Outcome:** Pure TypeScript Hexagonal `packages/sim-engine` evaluating the 5 care factors in integer basis points (`0..10000`), static soil `pH`, microclimate modifiers, seeded `rng_state`, session-active clock (`1s = 10 sim min` + Pause, paused when inactive/offline), Web Worker `Fast-Forward` (`+6h`/`+24h`, `<= 7 sim days`/batch), and server Command-Batch Replay verification.
- **Target KPI:** `OBJ-001` (`>= 50%` mature completion & `>= 60%` diagnosis recovery), `OBJ-002` (`>= 50%` multi-environment adoption), `< 100ms` local Fast-Forward batch, `< 300ms` p95 sync latency.
- **Traced Goals:** `OBJ-001`, `OBJ-002`
- **Traced Global Rules:** `BR-GLOBAL-003`, `BR-GLOBAL-004`, `BR-GLOBAL-005`, `BR-GLOBAL-006`, `BR-GLOBAL-007`
- **Target Personas:** Everyday Beginner Learner, Young Learner / Family Player
- **Foundation References:** `docs/foundation/01-product-foundation.md`, `02-domain-and-data.md` §2–3 & §6, `03-architecture-and-contracts.md` §2–3 & §5, `adr/ADR-002-deterministic-shared-simulation-engine.md`

## 2. Scope Fences

| Category | Confirmed Boundary | Evidence / ASM |
| --- | --- | --- |
| In-Scope | Pure TS basis-point tick engine (`US-SIM-01`), Web Worker Fast-Forward + `POST /api/v1/spaces/:id/sync` Command-Batch Replay (`US-SIM-02`), and 6–8 MVP species & 4 space template seed pack (`US-SIM-03`) | Gate 0 `SIGNED-OFF v1.1`, `ADR-002` |
| Out-of-Scope | Background offline real-time decay (`Non-Goal`), mutable floating-point `pH` simulation, or blind client snapshot saves | `01-product-foundation.md` §4, `ADR-002` |

## 3. Story Table

| Story ID | Title | Status | Effort | Priority | Depends-On | Shard |
| --- | --- | --- | --- | --- | --- | --- |
| `US-SIM-01` | Pure basis-point botanical `sim-engine` core & dual lifecycles | `[ ]` | `L` | `P0` | `L1` | `US-SIM-01-pure-basis-point-botanical-engine.md` |
| `US-SIM-02` | Session-active clock, Web Worker Fast-Forward & Command-Batch Replay sync | `[ ]` | `L` | `P0` | `L2, US-SIM-01, US-SPC-01` | `US-SIM-02-session-clock-fast-forward-and-replay-sync.md` |
| `US-SIM-03` | Author & seed verified 6–8 MVP plant species & space templates | `[!]` | `M` | `P0` | `US-SIM-01` (`ASM-BACKLOG-01`) | `US-SIM-03-seed-mvp-species-and-space-templates.md` |
