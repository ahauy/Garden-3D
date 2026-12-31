---
id: "US-ADM-02"
epic: "EPIC-06"
slug: "bilingual-catalog-studio-and-kpi-panel"
status: "todo"
effort: "L"
context_budget: "single-session"
priority: "P1"
depends_on:
  - "US-ADM-01"
  - "US-EDU-01"
  - "US-SCN-02"
blocks: []
traces_to:
  - "OBJ-001"
  - "OBJ-002"
  - "OBJ-003"
  - "OBJ-004"
  - "BR-GLOBAL-008"
  - "BR-GLOBAL-010"
  - "SCR-008"
  - "ERR_CATALOG_001"
  - "ERR_CATALOG_002"
layers:
  - "L1-data"
  - "L2-domain"
  - "L3-api"
  - "L4-ui"
  - "L5-verification"
---

# `US-ADM-02`: `Author Bilingual Botanical Catalog Content with Soft-Archive Guards and View Anonymized Learning KPIs`

> Target path: `docs/backlog/epics/EPIC-06-admin-content-studio/US-ADM-02-bilingual-catalog-studio-and-kpi-panel.md`.

## 1. Business Value & Acceptance Criteria

- **Actor & Value:** As a Botanical `Admin`, I need to create, validate, publish, and soft-archive `PlantSpecies`, `SpaceTemplate`, `AlmanacEntry`, and `CareScenario` records with mandatory `vi-VN`/`en-US` parity and inspect anonymized KPI rates (`OBJ-001..003`) on `SCR-008` so that content grows safely without code deploys or broken player saves.
- **Foundation Pointers:** `docs/foundation/01-product-foundation.md` §2 & §6, `02-domain-and-data.md` §1–3 & §5–6 (`BR-GLOBAL-008`, `010`), `03-architecture-and-contracts.md` (`ERR_CATALOG_001`, `ERR_CATALOG_002`), `04-ux-and-screens.md` (`SCR-008`), `DESIGN.md`.
- **Open Decisions / Blockers:** `none`.

### Acceptance Criteria (`AC-1..4`)

- [ ] **AC-1:** Given an `Admin` publishing any `PlantSpecies`, `SpaceTemplate`, `AlmanacEntry`, or `CareScenario` on `SCR-008`, when either `vi-VN` or `en-US` copy is missing or basis-point care thresholds (`0..10000`) are invalid, then the API rejects with `422 ERR_CATALOG_001` showing field-level errors.
- [ ] **AC-2:** Given a `Published` catalog entity already referenced by `>= 1` `PlantInstance`, `GrowingSpace`, or `CareScenario`, when an `Admin` attempts `Published -> Draft` unpublish, then the API rejects with `409 ERR_CATALOG_002` and instructs the Admin to use `Archive` (which hides from new pickers while keeping existing saves readable; `BR-GLOBAL-008`).
- [ ] **AC-3:** Given every Admin create, update, publish, unpublish, or archive mutation, when committed, then an immutable `CatalogEntityMutated` `AuditLog` entry is written in the same DB transaction (`BR-GLOBAL-010`).
- [ ] **AC-4:** Given an `Admin` opening `SCR-008` (`/admin/catalog`), when `GET /api/v1/admin/metrics` loads, then the KPI strip displays aggregated anonymized rates for `OBJ-001` (`mature` completion & `StressEpisode` recovery `%`), `OBJ-002` (`>= 2` environment adoption `%`), and `OBJ-003` (scenario completion & `>= 2` almanac/badge unlock `%`) with zero individual player PII.

## 2. Tasks by Dependency Layer

### Layer 1 — Data & Schema

- [ ] Implement Admin CRUD + reference-count check queries across `plant_species`, `space_templates` (multiple slugs per `environment_type`), `almanac_entries`, and `care_scenarios`, plus aggregated non-PII KPI SQL projections.

### Layer 2 — Domain Logic & Business Rules

- [ ] Enforce bilingual completeness + basis-point band invariants (`ERR_CATALOG_001`), reference-guarded catalog state machine (`ERR_CATALOG_002`), and transactional `AuditLog` writes (`BR-GLOBAL-008`, `BR-GLOBAL-010`).

### Layer 3 — API & Integration Contracts

- [ ] Expose `GET /api/v1/admin/metrics` and `GET/POST/PATCH /api/v1/admin/catalog/{species|space-templates|almanac|scenarios}` (`Admin` RBAC guard).

### Layer 4 — UI & 4 UX States

- [ ] Build `SCR-008` (`/admin/catalog`) in `SHELL-03` featuring the top anonymized KPI summary strip (`tabular-nums` vs `60%`/`50%`/`40%` Beta targets), 4 catalog tabs, side-by-side `vi-VN`/`en-US` editor, threshold validator hints, and 4 UX states.

### Layer 5 — Verification

- [ ] Integration & contract tests covering `ERR_CATALOG_001`, `ERR_CATALOG_002`, archived-entity player save readability, transactional `AuditLog` creation, and zero PII in `/api/v1/admin/metrics`.
- [ ] Playwright E2E + `axe-core` test creating, publishing, and archiving a species on `SCR-008`.

## 3. `DEV_COMPLETE` Evidence

- **Lane Executed:** `<Fast | Full (T# escalation trigger)>`
- **Verification Commands & Results:** `<Exact command(s) and observed pass summary>`
- **Review / Self-Check:** `<Self-check or dual-pass code-reviewer result; zero unresolved Critical>`
- **Touched Files / Artifacts:** `<Changed paths; .specify/features/<slug>/ path for Full lane only>`
- **Completed Date:** `<YYYY-MM-DD>`
