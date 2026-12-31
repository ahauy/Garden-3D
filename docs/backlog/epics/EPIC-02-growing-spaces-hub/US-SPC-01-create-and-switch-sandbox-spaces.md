---
id: "US-SPC-01"
epic: "EPIC-02"
slug: "create-and-switch-sandbox-spaces"
status: "todo"
effort: "M"
context_budget: "single-session"
priority: "P0"
depends_on:
  - "US-AUTH-01"
blocks:
  - "US-SPC-02"
  - "US-SIM-02"
traces_to:
  - "OBJ-002"
  - "BR-GLOBAL-002"
  - "BR-GLOBAL-003"
  - "BR-GLOBAL-008"
  - "SCR-002"
  - "ERR_AUTH_003"
  - "ERR_SPACE_001"
  - "ERR_SPACE_002"
layers:
  - "L1-data"
  - "L2-domain"
  - "L3-api"
  - "L4-ui"
  - "L5-verification"
---

# `US-SPC-01`: `Create and Switch Personal Sandbox Growing Spaces Across Four Environment Types`

> Target path: `docs/backlog/epics/EPIC-02-growing-spaces-hub/US-SPC-01-create-and-switch-sandbox-spaces.md`.

## 1. Business Value & Acceptance Criteria

- **Actor & Value:** As an `Active` `Player`, I need to create up to `8` active personal sandbox `GrowingSpace`s across `Mini Rooftop`, `Balcony`, `Open Plot`, and `Greenhouse` templates and switch between them so that I can compare how distinct microclimates affect plant care.
- **Foundation Pointers:** `docs/foundation/01-product-foundation.md` §2 & §6, `02-domain-and-data.md` §2 & §6 (`BR-GLOBAL-002`, `003`, `008`), `03-architecture-and-contracts.md` §3, `04-ux-and-screens.md` (`SCR-002`), `DESIGN.md`.
- **Open Decisions / Blockers:** `none` (uses synthetic `SpaceTemplate` fixtures until `US-SIM-03` seeds finalized production templates).

### Acceptance Criteria (`AC-1..4`)

- [ ] **AC-1:** Given an `Active` `Player` with `< 8` active sandbox spaces, when submitting `POST /api/v1/spaces` (`Idempotency-Key`, `space_template_id` of a `Published` template, sanitized `custom_name`), then a new `GrowingSpace` (`mode = 'sandbox'`, `status = 'active'`, `sim_clock_minutes = 0`, seeded deterministic `rng_state`, `version = 1`) is persisted and appears on `SCR-002`.
- [ ] **AC-2:** Given a `Player` already owning `8` active `mode = 'sandbox'` spaces (excluding isolated `mode = 'scenario'` spaces), when attempting to create a 9th active sandbox space, then the API rejects with `422 ERR_SPACE_002` and `SCR-002` guides the learner to archive or reset an existing space.
- [ ] **AC-3:** Given `Player A` requesting or mutating `Player B`'s `GrowingSpace` ID, when calling `GET /api/v1/spaces/:id`, then the API returns `403 ERR_AUTH_003` or `404 ERR_SPACE_001` without leaking space data (`BR-GLOBAL-002`).
- [ ] **AC-4:** Given an existing `GrowingSpace` whose `SpaceTemplate` was later soft-archived by an `Admin`, when the owning `Player` loads `/spaces` or `/spaces/:spaceId`, then the space still loads cleanly (`BR-GLOBAL-008`), while the archived template is hidden from the "Create New Space" picker.

## 2. Tasks by Dependency Layer

### Layer 1 — Data & Schema

- [ ] Implement Drizzle `GrowingSpaceRepository` and `SpaceTemplateRepository` scoped by `user_id` and `mode = 'sandbox'`, with active-count query (`status = 'active'`) and cursor pagination.

### Layer 2 — Domain Logic & Business Rules

- [ ] Enforce `8`-space active sandbox quota (`BR-GLOBAL-003`), deterministic initial `rng_state` seeding, non-PII `custom_name` sanitization, and `Published`-only template check on creation (`BR-GLOBAL-008`).

### Layer 3 — API & Integration Contracts

- [ ] Expose `GET /api/v1/space-templates` (`Published` only), `GET /api/v1/spaces` (`mode = 'sandbox'`), `POST /api/v1/spaces` (`Idempotency-Key`), and `GET /api/v1/spaces/:id`.

### Layer 4 — UI & 4 UX States

- [ ] Build `SCR-002` (`/spaces`) inside `SHELL-02` displaying the 4 `SpaceEnvironmentType` microclimate traits (`temperature`, `humidity`, `weather_exposure`), quota counter (`X / 8`), quick switcher, and `Empty`/`Loading`/`Error`/`Success` UX states using `DESIGN.md` tokens and stable outer hover anchors.

### Layer 5 — Verification

- [ ] Unit & integration tests covering `8`-space quota enforcement, scenario-space exclusion from sandbox quota, BOLA isolation (`AC-3`), and archived-template read preservation (`AC-4`).
- [ ] Playwright E2E + `axe-core` test creating and switching spaces across `vi-VN` and `en-US`.

## 3. `DEV_COMPLETE` Evidence

- **Lane Executed:** `<Fast | Full (T# escalation trigger)>`
- **Verification Commands & Results:** `<Exact command(s) and observed pass summary>`
- **Review / Self-Check:** `<Self-check or dual-pass code-reviewer result; zero unresolved Critical>`
- **Touched Files / Artifacts:** `<Changed paths; .specify/features/<slug>/ path for Full lane only>`
- **Completed Date:** `<YYYY-MM-DD>`
