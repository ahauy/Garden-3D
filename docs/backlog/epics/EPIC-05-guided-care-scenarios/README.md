---
epic_id: "EPIC-05"
slug: "guided-care-scenarios"
status: "todo"
moscow: "Must"
priority: "P1"
traces_to:
  goals:
    - "OBJ-001"
    - "OBJ-003"
  business_rules:
    - "BR-GLOBAL-002"
    - "BR-GLOBAL-003"
    - "BR-GLOBAL-004"
    - "BR-GLOBAL-005"
    - "BR-GLOBAL-006"
    - "BR-GLOBAL-007"
  personas:
    - "Everyday Beginner Learner (Youth / Adult)"
    - "Young Learner / Family Player (Child < 16 with Parent/Guardian Consent)"
---

# `EPIC-05` — `Guided Care Scenarios & Microclimate Challenges`

> Target path: `docs/backlog/epics/EPIC-05-guided-care-scenarios/README.md`.

## 1. Epic Outcome & Traceability

- **Confirmed User / Business Outcome:** Learners can browse and launch short, goal-oriented `CareScenario` challenges (both single-plant rescue missions and multi-species `allowed_species_ids[]` microclimate selection challenges) staged inside dedicated `mode = 'scenario'` `GrowingSpace` instances without consuming their `8`-space sandbox quota.
- **Target KPI:** `OBJ-003` (`>= 40%` of active players completing `>= 1` `CareScenario`), `OBJ-001` (applied horticultural rescue skill).
- **Traced Goals:** `OBJ-001`, `OBJ-003`
- **Traced Global Rules:** `BR-GLOBAL-002`, `BR-GLOBAL-003`, `BR-GLOBAL-004`, `BR-GLOBAL-005`, `BR-GLOBAL-006`, `BR-GLOBAL-007`
- **Target Personas:** Everyday Beginner Learner, Young Learner / Family Player
- **Foundation References:** `docs/foundation/01-product-foundation.md` §4 & §6, `02-domain-and-data.md` §2 & §6, `04-ux-and-screens.md` (`SCR-005`, `SCR-003`), `DESIGN.md`

## 2. Scope Fences

| Category | Confirmed Boundary | Evidence / ASM |
| --- | --- | --- |
| In-Scope | `SCR-005` scenario catalog, launching/resuming `ScenarioAttempt` linked via `growing_space_id` (`mode = 'scenario'`), `allowed_species_ids[]` enforcement (`ERR_SIM_001`), deterministic `win_conditions` evaluation, and scenario `MasteryBadge` rewards | Gate 0 `SIGNED-OFF v1.1` |
| Out-of-Scope | Competitive timed leaderboards, multiplayer co-op challenges (`Won't-Have`), or Admin scenario editor (`EPIC-06`) | `01-product-foundation.md` §4 |

## 3. Story Table

| Story ID | Title | Status | Effort | Priority | Depends-On | Shard |
| --- | --- | --- | --- | --- | --- | --- |
| `US-SCN-01` | Browse & launch Guided Care Scenarios in isolated scenario spaces | `[ ]` | `M` | `P1` | `US-SIM-02, US-EDU-01` | `US-SCN-01-browse-and-launch-care-scenarios.md` |
| `US-SCN-02` | Evaluate scenario win/fail outcomes & award scenario badges | `[ ]` | `M` | `P1` | `US-SCN-01, US-EDU-02` | `US-SCN-02-evaluate-scenario-outcomes-and-rewards.md` |
