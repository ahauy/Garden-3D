---
id: "US-SCN-01"
epic: "EPIC-05"
slug: "browse-and-launch-care-scenarios"
status: "todo"
effort: "M"
context_budget: "single-session"
priority: "P1"
depends_on:
  - "US-SIM-02"
  - "US-EDU-01"
blocks:
  - "US-SCN-02"
traces_to:
  - "OBJ-001"
  - "OBJ-003"
  - "BR-GLOBAL-002"
  - "BR-GLOBAL-003"
  - "BR-GLOBAL-008"
  - "SCR-005"
  - "SCR-003"
  - "ERR_SIM_001"
layers:
  - "L1-data"
  - "L2-domain"
  - "L3-api"
  - "L4-ui"
  - "L5-verification"
---

# `US-SCN-01`: `Browse and Launch Guided Care Scenarios in Isolated Scenario Growing Spaces`

> Target path: `docs/backlog/epics/EPIC-05-guided-care-scenarios/US-SCN-01-browse-and-launch-care-scenarios.md`.

## 1. Business Value & Acceptance Criteria

- **Actor & Value:** As an `Active` `Player`, I need to browse `Published` `CareScenario` challenges (including multi-species selection and plant-rescue briefs) and launch or resume an isolated scenario `GrowingSpace` without consuming my `8`-space sandbox quota.
- **Foundation Pointers:** `docs/foundation/01-product-foundation.md` §4 & §6, `02-domain-and-data.md` §2 (`CARE_SCENARIO.allowed_species_ids`, `SCENARIO_ATTEMPT.growing_space_id`) & §6 (`BR-GLOBAL-002`, `003`, `008`), `04-ux-and-screens.md` (`SCR-005`, `SCR-003`), `DESIGN.md`.
- **Open Decisions / Blockers:** `none`.

### Acceptance Criteria (`AC-1..4`)

- [ ] **AC-1:** Given an `Active` `Player` owning `8` active sandbox spaces, when launching a `Published` `CareScenario` via `POST /api/v1/scenarios/:id/attempts` (`Idempotency-Key`), then a dedicated `GrowingSpace` (`mode = 'scenario'`) initialized from `CareScenario.initial_state` and linked via `ScenarioAttempt.growing_space_id` (`status = 'in_progress'`) is created without triggering `ERR_SPACE_002` sandbox quota rejection (`BR-GLOBAL-003`).
- [ ] **AC-2:** Given an active `ScenarioAttempt`, when the player opens `/spaces` (`SCR-002`), then `mode = 'scenario'` spaces do not clutter the personal sandbox list and are accessed/resumed cleanly from `SCR-005` (`/scenarios`).
- [ ] **AC-3:** Given a `CareScenario` restricting `allowed_species_ids`, when a Command-Batch sync attempts to plant a species outside `allowed_species_ids`, then the server rejects with `422 ERR_SIM_001`.
- [ ] **AC-4:** Given `SCR-005` (`/scenarios`), when rendered in `vi-VN` or `en-US`, then scenario cards show target `SpaceEnvironmentType`, allowed species count, personal attempt status (`Not Started` / `In Progress` / `Completed`), and all 4 UX states.

## 2. Tasks by Dependency Layer

### Layer 1 — Data & Schema

- [ ] Implement `CareScenarioRepository` (`Published` list) and `ScenarioAttemptRepository` transactionally provisioning a `mode = 'scenario'` `GrowingSpace` from `initial_state`.

### Layer 2 — Domain Logic & Business Rules

- [ ] Enforce `allowed_species_ids[]` command guard during scenario Command-Batch Replay (`ERR_SIM_001`) and allow abandoning/restarting an `in_progress` attempt (`status = 'abandoned'`).

### Layer 3 — API & Integration Contracts

- [ ] Expose `GET /api/v1/scenarios` and `POST /api/v1/scenarios/:id/attempts` (`Idempotency-Key`).

### Layer 4 — UI & 4 UX States

- [ ] Build `SCR-005` (`/scenarios`) in `SHELL-02` with bilingual challenge briefs, Resume/Start/Retry controls, scenario objective banner inside `SCR-003`, and 4 UX states.

### Layer 5 — Verification

- [ ] Integration tests verifying sandbox `8`-space quota isolation (`AC-1`), `SCR-002` sandbox filtering (`AC-2`), and `allowed_species_ids` enforcement (`AC-3`).

## 3. `DEV_COMPLETE` Evidence

- **Lane Executed:** `<Fast | Full (T# escalation trigger)>`
- **Verification Commands & Results:** `<Exact command(s) and observed pass summary>`
- **Review / Self-Check:** `<Self-check or dual-pass code-reviewer result; zero unresolved Critical>`
- **Touched Files / Artifacts:** `<Changed paths; .specify/features/<slug>/ path for Full lane only>`
- **Completed Date:** `<YYYY-MM-DD>`
