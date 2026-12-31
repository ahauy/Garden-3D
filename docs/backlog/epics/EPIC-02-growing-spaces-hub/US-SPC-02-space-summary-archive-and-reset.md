---
id: "US-SPC-02"
epic: "EPIC-02"
slug: "space-summary-archive-and-reset"
status: "todo"
effort: "S"
context_budget: "single-session"
priority: "P0"
depends_on:
  - "US-SPC-01"
blocks: []
traces_to:
  - "OBJ-002"
  - "BR-GLOBAL-002"
  - "BR-GLOBAL-003"
  - "BR-GLOBAL-007"
  - "SCR-002"
  - "ERR_SIM_002"
layers:
  - "L1-data"
  - "L2-domain"
  - "L3-api"
  - "L4-ui"
  - "L5-verification"
---

# `US-SPC-02`: `Inspect Space Health Summaries, Soft-Archive, and Reset Sandbox Spaces`

> Target path: `docs/backlog/epics/EPIC-02-growing-spaces-hub/US-SPC-02-space-summary-archive-and-reset.md`.

## 1. Business Value & Acceptance Criteria

- **Actor & Value:** As an `Active` `Player`, I need to view plant health and paused simulation clock summaries per space, soft-archive finished spaces to free my `8`-space quota, or reset a space cleanly without losing already earned `AlmanacProgress` or `MasteryBadge` milestones.
- **Foundation Pointers:** `docs/foundation/02-domain-and-data.md` §1–4 & §6 (`BR-GLOBAL-002`, `003`, `007`), `03-architecture-and-contracts.md` §3, `04-ux-and-screens.md` (`SCR-002`), `DESIGN.md`.
- **Open Decisions / Blockers:** `none`.

### Acceptance Criteria (`AC-1..3`)

- [ ] **AC-1:** Given a `Player` viewing `SCR-002` (`/spaces`), when sandbox spaces load, then each space card renders `tabular-nums` plant count (`0..16`), worst/aggregate plant health badge (`Healthy`/`Stressed`/`Wilting`/`Dead` with icon + label, never color-only), and paused `sim_clock_minutes` formatted for `vi-VN`/`en-US`.
- [ ] **AC-2:** Given an active sandbox `GrowingSpace`, when the owning `Player` triggers `soft-archive` (`PATCH /api/v1/spaces/:id` with `expected_version`), then `GrowingSpace.status` transitions to `archived`, freeing one active sandbox quota slot while rejecting stale versions with `409 ERR_SIM_002`.
- [ ] **AC-3:** Given an active sandbox `GrowingSpace` with plants and open diagnoses, when the owning `Player` confirms `Reset Space`, then plant slots clear, `sim_clock_minutes` resets to `0` with a fresh `rng_state` and incremented `version`, open `DiagnosisReport` episodes close as `replanted`, and previously unlocked `AlmanacProgress` and `MasteryBadge` rows remain intact (`BR-GLOBAL-007`).

## 2. Tasks by Dependency Layer

### Layer 1 — Data & Schema

- [ ] Add aggregated plant-count/health projection query for `SCR-002` cards and transactional reset/archive mutations on `growing_spaces`, `plant_instances`, and open `diagnosis_reports`.

### Layer 2 — Domain Logic & Business Rules

- [ ] Implement optimistic-locked (`expected_version`) `archiveSpace` and `resetSpace` domain use cases preserving `AlmanacProgress` / `MasteryBadge` (`BR-GLOBAL-007`).

### Layer 3 — API & Integration Contracts

- [ ] Expose `PATCH /api/v1/spaces/:id` (rename / soft-archive) and `POST /api/v1/spaces/:id/reset` (`Idempotency-Key`, `409 ERR_SIM_002` on stale version).

### Layer 4 — UI & 4 UX States

- [ ] Enhance `SCR-002` cards with `tabular-nums` clock/slot readouts, non-color-only health indicators, and accessible confirmation dialogs for Archive and Reset.

### Layer 5 — Verification

- [ ] Integration tests confirming quota slot release on archive, badge/almanac retention on reset (`AC-3`), and `409 ERR_SIM_002` optimistic lock rejection.

## 3. `DEV_COMPLETE` Evidence

- **Lane Executed:** `<Fast | Full (T# escalation trigger)>`
- **Verification Commands & Results:** `<Exact command(s) and observed pass summary>`
- **Review / Self-Check:** `<Self-check or dual-pass code-reviewer result; zero unresolved Critical>`
- **Touched Files / Artifacts:** `<Changed paths; .specify/features/<slug>/ path for Full lane only>`
- **Completed Date:** `<YYYY-MM-DD>`
