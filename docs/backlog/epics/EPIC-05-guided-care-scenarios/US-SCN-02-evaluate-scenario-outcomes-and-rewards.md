---
id: "US-SCN-02"
epic: "EPIC-05"
slug: "evaluate-scenario-outcomes-and-rewards"
status: "todo"
effort: "M"
context_budget: "single-session"
priority: "P1"
depends_on:
  - "US-SCN-01"
  - "US-EDU-02"
blocks:
  - "US-ADM-02"
traces_to:
  - "OBJ-001"
  - "OBJ-003"
  - "BR-GLOBAL-005"
  - "BR-GLOBAL-007"
  - "SCR-005"
  - "SCR-003"
layers:
  - "L1-data"
  - "L2-domain"
  - "L3-api"
  - "L4-ui"
  - "L5-verification"
---

# `US-SCN-02`: `Evaluate Guided Care Scenario Win/Fail Conditions and Award Scenario Mastery Badges`

> Target path: `docs/backlog/epics/EPIC-05-guided-care-scenarios/US-SCN-02-evaluate-scenario-outcomes-and-rewards.md`.

## 1. Business Value & Acceptance Criteria

- **Actor & Value:** As an `Active` `Player` playing a `CareScenario`, I need deterministic evaluation of `win_conditions` (target growth stage, recovery from stress within a sim-clock budget, or thriving microclimate match) so that I receive immediate outcome feedback and earn scenario `MasteryBadge`s.
- **Foundation Pointers:** `docs/foundation/01-product-foundation.md` (`OBJ-003`), `02-domain-and-data.md` §2 & §6 (`BR-GLOBAL-005`, `007`), `04-ux-and-screens.md` (`SCR-003`, `SCR-005`), `DESIGN.md`.
- **Open Decisions / Blockers:** `none`.

### Acceptance Criteria (`AC-1..3`)

- [ ] **AC-1:** Given an `in_progress` `ScenarioAttempt`, when a server-replayed Command-Batch satisfies `CareScenario.win_conditions` within the allowed `sim_clock_minutes` window, then `ScenarioAttempt.status` transitions to `completed` (`completed_at` set), its scenario `GrowingSpace` archives cleanly, and the corresponding `MasteryBadge` unlocks idempotently (`BR-GLOBAL-007`).
- [ ] **AC-2:** Given an `in_progress` `ScenarioAttempt`, when all target plants enter `Dead` or `sim_clock_minutes` exceeds the scenario deadline without meeting `win_conditions`, then `ScenarioAttempt.status` transitions to `failed` with a localized botanical debrief and one-click `Retry Scenario` CTA.
- [ ] **AC-3:** Given a `Player` replaying an already completed `CareScenario`, when completing it a second time, then a new `ScenarioAttempt` record logs `completed` without throwing duplicate key errors on `MasteryBadge` (`BR-GLOBAL-007`).

## 2. Tasks by Dependency Layer

### Layer 1 — Data & Schema

- [ ] Add Drizzle queries updating `ScenarioAttempt` (`status`, `completed_at`), archiving finished scenario `GrowingSpace` rows, and recording completion metrics for `OBJ-003`.

### Layer 2 — Domain Logic & Business Rules

- [ ] Implement pure `evaluateScenarioOutcome(space, plants, winConditions)` inside `packages/sim-engine` invoked identically on client preview and server Command-Batch commit.

### Layer 3 — API & Integration Contracts

- [ ] Include evaluated `scenario_attempt` transition + newly earned `MasteryBadge` codes in `POST /api/v1/spaces/:id/sync` response envelope and `POST /api/v1/scenarios/attempts/:attemptId/abandon`.

### Layer 4 — UI & 4 UX States

- [ ] Render live scenario goal progress checklist & remaining sim-time counter (`tabular-nums`) on `SCR-003` and accessible Completion / Failure debrief modal with Return-to-Scenarios or Retry actions.

### Layer 5 — Verification

- [ ] Unit & integration tests covering deterministic `win_conditions` pass, deadline/death `failed` transition, and idempotent badge award on replay (`AC-3`).
- [ ] Playwright E2E + `axe-core` test completing a rescue scenario from `SCR-005` -> `SCR-003` -> `SCR-006` badge check.

## 3. `DEV_COMPLETE` Evidence

- **Lane Executed:** `<Fast | Full (T# escalation trigger)>`
- **Verification Commands & Results:** `<Exact command(s) and observed pass summary>`
- **Review / Self-Check:** `<Self-check or dual-pass code-reviewer result; zero unresolved Critical>`
- **Touched Files / Artifacts:** `<Changed paths; .specify/features/<slug>/ path for Full lane only>`
- **Completed Date:** `<YYYY-MM-DD>`
