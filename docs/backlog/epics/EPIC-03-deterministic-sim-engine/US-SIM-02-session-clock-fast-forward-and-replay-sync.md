---
id: "US-SIM-02"
epic: "EPIC-03"
slug: "session-clock-fast-forward-and-replay-sync"
status: "todo"
effort: "L"
context_budget: "single-session"
priority: "P0"
depends_on:
  - "L2"
  - "US-SIM-01"
  - "US-SPC-01"
blocks:
  - "US-WB3-01"
  - "US-EDU-01"
  - "US-EDU-02"
  - "US-SCN-01"
traces_to:
  - "OBJ-001"
  - "OBJ-004"
  - "BR-GLOBAL-003"
  - "BR-GLOBAL-004"
  - "BR-GLOBAL-005"
  - "SCR-003"
  - "ERR_SPACE_002"
  - "ERR_SIM_001"
  - "ERR_SIM_002"
  - "ADR-002"
layers:
  - "L1-data"
  - "L2-domain"
  - "L3-api"
  - "L4-ui"
  - "L5-verification"
---

# `US-SIM-02`: `Run Session-Active Clock, Web Worker Fast-Forward, and Server Command-Batch Replay Sync`

> Target path: `docs/backlog/epics/EPIC-03-deterministic-sim-engine/US-SIM-02-session-clock-fast-forward-and-replay-sync.md`.

## 1. Business Value & Acceptance Criteria

- **Actor & Value:** As an `Active` `Player`, I need my open garden's clock to run at `1s = 10 sim min` (with Pause and `+6h`/`+24h` Fast-Forward), stay paused while offline or viewing other spaces, and sync via server Command-Batch Replay so that I can experiment rapidly without offline penalties or save desyncs.
- **Foundation Pointers:** `docs/foundation/02-domain-and-data.md` §2 & §6 (`BR-GLOBAL-003..005`), `03-architecture-and-contracts.md` §2–5, `04-ux-and-screens.md` (`SCR-003`), `adr/ADR-002-deterministic-shared-simulation-engine.md`.
- **Open Decisions / Blockers:** `none`.

### Acceptance Criteria (`AC-1..4`)

- [ ] **AC-1:** Given a `GrowingSpace` closed or the player offline for hours, when reloading `GET /api/v1/spaces/:id`, then `sim_clock_minutes` and plant states match the exact last synced version (zero background real-time decay; `BR-GLOBAL-005`).
- [ ] **AC-2:** Given an open `GrowingSpace` in the browser, when unpaused (`1 real second = 10 sim minutes`) or when clicking `Fast-Forward` (`+6h` / `+24h`), then multi-tick stepping executes inside a client Web Worker in `< 100ms` without blocking the main UI thread, and submitting `{ expected_version, commands[] }` to `POST /api/v1/spaces/:id/sync` (`Idempotency-Key`) replays identically on Fastify and increments `version`.
- [ ] **AC-3:** Given a command batch exceeding `10,080` sim minutes (`7` sim days), exceeding `16` `PlantInstance`s in the space (`ERR_SPACE_002`), or violating command invariants, when submitted to `POST /api/v1/spaces/:id/sync`, then the server rejects with `422 ERR_SIM_001` (or `422 ERR_SPACE_002`) and the client re-fetches authoritative server state.
- [ ] **AC-4:** Given two browser tabs open on the same `GrowingSpace`, when Tab B submits a stale `expected_version`, then the API returns `409 ERR_SIM_002` and prompts a clean snapshot reload without overwriting Tab A's progress.

## 2. Tasks by Dependency Layer

### Layer 1 — Data & Schema

- [ ] Implement transactional Drizzle persistence updating `growing_spaces` (`sim_clock_minutes`, `rng_state`, `weather_state`, `version + 1` where `version = expected_version`) and `plant_instances` (`<= 16` slot check).

### Layer 2 — Domain Logic & Business Rules

- [ ] Implement `SyncCommandBatchUseCase` replaying `packages/sim-engine` on the backend, enforcing `<= 100` commands and `<= 10,080` sim-minute caps (`BR-GLOBAL-005`) plus `<= 16` plant quota (`BR-GLOBAL-003`), while permitting suboptimal agronomic `soil_type` (`BR-GLOBAL-004`).

### Layer 3 — API & Integration Contracts

- [ ] Expose `POST /api/v1/spaces/:id/sync` (`Idempotency-Key`, `120 req/min`, Zod command-batch DTOs from `packages/contracts`, mapping `ERR_SPACE_002`, `ERR_SIM_001`, `ERR_SIM_002`).

### Layer 4 — UI & 4 UX States

- [ ] Wire browser Web Worker runner (`apps/web/src/workers/sim-worker.ts`), session-active `1s = 10m` ticker (pausing on tab hide / route exit / manual Pause), sync status indicator (`Running`/`Paused`/`Saved`/`Syncing`/`Conflict`), and transient memory retry queue on `503 ERR_SYS_001`.

### Layer 5 — Verification

- [ ] Integration & contract tests proving client-vs-server state parity after replay, zero offline drift (`AC-1`), `16`-plant quota, `10,080`-minute batch cap (`ERR_SIM_001`), and `409 ERR_SIM_002` multi-tab locking.

## 3. `DEV_COMPLETE` Evidence

- **Lane Executed:** `<Fast | Full (T# escalation trigger)>`
- **Verification Commands & Results:** `<Exact command(s) and observed pass summary>`
- **Review / Self-Check:** `<Self-check or dual-pass code-reviewer result; zero unresolved Critical>`
- **Touched Files / Artifacts:** `<Changed paths; .specify/features/<slug>/ path for Full lane only>`
- **Completed Date:** `<YYYY-MM-DD>`
