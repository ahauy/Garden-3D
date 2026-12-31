---
id: "US-SIM-03"
epic: "EPIC-03"
slug: "seed-mvp-species-and-space-templates"
status: "blocked"
effort: "M"
context_budget: "single-session"
priority: "P0"
depends_on:
  - "US-SIM-01"
blocks: []
traces_to:
  - "OBJ-001"
  - "OBJ-002"
  - "BR-GLOBAL-003"
  - "BR-GLOBAL-004"
  - "BR-GLOBAL-008"
  - "ASM-PROJ-003"
  - "ERR_CATALOG_001"
layers:
  - "L1-data"
  - "L2-domain"
  - "L5-verification"
---

# `US-SIM-03`: `Author and Seed Verified 6-8 MVP Plant Species, Space Templates, and Base Almanac Content`

> Target path: `docs/backlog/epics/EPIC-03-deterministic-sim-engine/US-SIM-03-seed-mvp-species-and-space-templates.md`.

## 1. Business Value & Acceptance Criteria

- **Actor & Value:** As a learner of any age, I need 6–8 scientifically grounded MVP `PlantSpecies` (spanning `leafy`, `fruiting_root`, `flower`, and `succulent`), 4 calibrated `SpaceTemplate` environments, and bilingual (`vi-VN`/`en-US`) `AlmanacEntry` guides so that simulation outcomes teach authentic real-world horticulture.
- **Foundation Pointers:** `docs/foundation/01-product-foundation.md` §4 & §7 (`ASM-PROJ-003`, `RISK-PROJ-002`), `02-domain-and-data.md` §2 & §6 (`BR-GLOBAL-003`, `004`, `008`), `03-architecture-and-contracts.md` (`ERR_CATALOG_001`).
- **Open Decisions / Blockers:** `ASM-BACKLOG-01` (inherits `ASM-PROJ-003` — **BLOCKED `[!]`** until Project Owner / Botanical SME confirms the exact 6–8 MVP plant species list and cited basis-point agronomic threshold curves; never invent botanical thresholds silently).

### Acceptance Criteria (`AC-1..3`)

- [ ] **AC-1:** Given the confirmed 6–8 MVP species roster and horticultural citations (`ASM-BACKLOG-01` resolved), when the idempotent catalog seed runs, then all 4 categories (`leafy`, `fruiting_root`, `flower`, `succulent`), all 4 `SpaceEnvironmentType` default `SpaceTemplate`s (`mini_rooftop`, `balcony`, `open_plot`, `greenhouse`), and paired `AlmanacEntry` records populate in `Published` status with complete `vi-VN` and `en-US` copy.
- [ ] **AC-2:** Given every seeded `PlantSpecies`, when validated by `packages/contracts` and `packages/sim-engine`, then all basis-point (`0..10000`) optimal bands, stress tolerances, stage tick thresholds, and soil compatibilities pass schema checks (`0` `ERR_CATALOG_001` errors) and reach `Mature` deterministically under optimal care.
- [ ] **AC-3:** Given re-execution of the seed script on an already seeded database, when `Admin` edits exist on catalog items, then idempotent seeding does not overwrite Admin-published revisions silently.

## 2. Tasks by Dependency Layer

### Layer 1 — Data & Schema

- [ ] Author idempotent Drizzle catalog seed module (`apps/api/src/infrastructure/db/seeds/mvp-catalog.ts`) with horticultural reference metadata and bilingual `vi-VN`/`en-US` JSONB payloads.

### Layer 2 — Domain Logic & Business Rules

- [ ] Validate every seeded species and space template against `packages/contracts` `ERR_CATALOG_001` validator and `packages/sim-engine` reachability invariants (`Seed -> Mature` achievable; each stress cause reachable).

### Layer 5 — Verification

- [ ] Parametric Vitest simulation suite verifying all 6–8 confirmed MVP species reach `Mature` under optimal care across matching `SpaceTemplate` microclimates and trigger accurate `primary_cause` diagnoses under intentional neglect.

## 3. `DEV_COMPLETE` Evidence

- **Lane Executed:** `<Fast | Full (T# escalation trigger)>`
- **Verification Commands & Results:** `<Exact command(s) and observed pass summary>`
- **Review / Self-Check:** `<Self-check or dual-pass code-reviewer result; zero unresolved Critical>`
- **Touched Files / Artifacts:** `<Changed paths; .specify/features/<slug>/ path for Full lane only>`
- **Completed Date:** `<YYYY-MM-DD>`
