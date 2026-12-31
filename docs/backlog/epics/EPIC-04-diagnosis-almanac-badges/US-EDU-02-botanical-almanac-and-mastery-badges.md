---
id: "US-EDU-02"
epic: "EPIC-04"
slug: "botanical-almanac-and-mastery-badges"
status: "todo"
effort: "M"
context_budget: "single-session"
priority: "P0"
depends_on:
  - "US-SIM-02"
  - "L3"
blocks:
  - "US-SCN-02"
traces_to:
  - "OBJ-003"
  - "BR-GLOBAL-002"
  - "BR-GLOBAL-007"
  - "BR-GLOBAL-008"
  - "SCR-006"
layers:
  - "L1-data"
  - "L2-domain"
  - "L3-api"
  - "L4-ui"
  - "L5-verification"
---

# `US-EDU-02`: `Unlock Botanical Almanac Entries and Award Idempotent Mastery Badges`

> Target path: `docs/backlog/epics/EPIC-04-diagnosis-almanac-badges/US-EDU-02-botanical-almanac-and-mastery-badges.md`.

## 1. Business Value & Acceptance Criteria

- **Actor & Value:** As an `Active` `Player`, I need healthy plant growth milestones (`mature_unlocked`) to permanently unlock bilingual `Botanical Almanac` care guides and award `MasteryBadge`s so that I retain a structured botanical reference of everything I have learned.
- **Foundation Pointers:** `docs/foundation/01-product-foundation.md` (`OBJ-003`), `02-domain-and-data.md` §2 & §6 (`BR-GLOBAL-002`, `007`, `008`), `04-ux-and-screens.md` (`SCR-006`), `DESIGN.md`.
- **Open Decisions / Blockers:** `none`.

### Acceptance Criteria (`AC-1..3`)

- [ ] **AC-1:** Given a `PlantInstance` reaching `growth_stage = 'mature'` (`mature_unlocked = true`) during verified Command-Batch Replay, when sync commits, then corresponding `Published` `AlmanacEntry` (`AlmanacProgress`) and species/environment `MasteryBadge` records unlock idempotently (`ON CONFLICT DO NOTHING` on `(user_id, almanac_entry_id)` and `(user_id, badge_code)`; `BR-GLOBAL-007`).
- [ ] **AC-2:** Given an already unlocked `AlmanacEntry` or `MasteryBadge`, when the player later harvests, resets, or archives that `GrowingSpace`, then all unlocked almanac entries and badges remain permanently accessible on `SCR-006` (`/almanac`).
- [ ] **AC-3:** Given a `Player` opening `SCR-006` (`/almanac`), when viewing the catalog, then unlocked entries render full `Newsreader` serif headings and bilingual botanical care guides, locked entries show clear non-dead unlock hints, and all 4 UX states (`Empty`, `Loading`, `Error`, `Success`) pass WCAG AA checks.

## 2. Tasks by Dependency Layer

### Layer 1 — Data & Schema

- [ ] Implement `AlmanacRepository` and `MasteryBadgeRepository` using Drizzle idempotent upserts (`onConflictDoNothing`) and player-scoped unlock joins.

### Layer 2 — Domain Logic & Business Rules

- [ ] Wire `MilestoneUnlockEvaluator` into post-replay domain commit evaluating species growth milestones and multi-environment exploration badges (`BR-GLOBAL-007`).

### Layer 3 — API & Integration Contracts

- [ ] Expose `GET /api/v1/almanac` (`Published` entries + unlocked `AlmanacProgress` timestamps; plus `Archived` entries if already unlocked by user) and `GET /api/v1/badges`.

### Layer 4 — UI & 4 UX States

- [ ] Build `SCR-006` (`/almanac`) in `SHELL-02` with category filters (`leafy`, `fruiting_root`, `flower`, `succulent`), `Newsreader` / `Plus Jakarta Sans` herbarium layout, non-blocking unlock toast on `SCR-003`, and 4 UX states.

### Layer 5 — Verification

- [ ] Unit & integration tests proving idempotency under concurrent/repeated syncs (`AC-1`) and retention after space reset (`AC-2`).
- [ ] Playwright E2E + `axe-core` test verifying milestone unlock toast and `SCR-006` reading view in `vi-VN` and `en-US`.

## 3. `DEV_COMPLETE` Evidence

- **Lane Executed:** `<Fast | Full (T# escalation trigger)>`
- **Verification Commands & Results:** `<Exact command(s) and observed pass summary>`
- **Review / Self-Check:** `<Self-check or dual-pass code-reviewer result; zero unresolved Critical>`
- **Touched Files / Artifacts:** `<Changed paths; .specify/features/<slug>/ path for Full lane only>`
- **Completed Date:** `<YYYY-MM-DD>`
