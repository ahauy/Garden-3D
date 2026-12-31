---
id: "US-EDU-01"
epic: "EPIC-04"
slug: "episode-diagnosis-and-guided-rescue"
status: "todo"
effort: "M"
context_budget: "single-session"
priority: "P0"
depends_on:
  - "US-SIM-02"
  - "L3"
blocks:
  - "US-SCN-01"
  - "US-ADM-02"
traces_to:
  - "OBJ-001"
  - "OBJ-003"
  - "BR-GLOBAL-002"
  - "BR-GLOBAL-006"
  - "SCR-004"
  - "ERR_AUTH_003"
  - "ERR_SPACE_001"
layers:
  - "L1-data"
  - "L2-domain"
  - "L3-api"
  - "L4-ui"
  - "L5-verification"
---

# `US-EDU-01`: `Generate Episode-Scoped Localized Diagnosis Reports and Execute Guided Rescue or Replant`

> Target path: `docs/backlog/epics/EPIC-04-diagnosis-almanac-badges/US-EDU-01-episode-diagnosis-and-guided-rescue.md`.

## 1. Business Value & Acceptance Criteria

- **Actor & Value:** As an `Active` `Player`, I need a clear bilingual (`vi-VN`/`en-US`) `DiagnosisReport` whenever my plant enters `Stressed`, `Wilting`, or `Dead` explaining why it struggled and how to rescue or replant it so that I learn real horticultural cause-and-effect without duplicate alert spam.
- **Foundation Pointers:** `docs/foundation/01-product-foundation.md` (`OBJ-001`), `02-domain-and-data.md` §2–3 & §6 (`BR-GLOBAL-002`, `006`), `04-ux-and-screens.md` (`SCR-004`), `DESIGN.md`.
- **Open Decisions / Blockers:** `none`.

### Acceptance Criteria (`AC-1..4`)

- [ ] **AC-1:** Given a `Healthy` `PlantInstance` transitioning to `Stressed` during Command-Batch Replay, when sync commits, then one `DiagnosisReport` (`outcome = 'open'`, `severity_peak = 'stressed'`, `factor_snapshot`, `vi-VN`/`en-US` `i18n_guidance`) is persisted for that `primary_cause`, and escalating to `Wilting` or `Dead` updates `severity_peak` (and sets `outcome = 'died'`, `resolved_at` on `Dead`) without creating duplicate rows (`BR-GLOBAL-006`).
- [ ] **AC-2:** Given an open `DiagnosisReport` (`Stressed` or `Wilting`), when the learner applies corrective care actions restoring the plant to `Healthy`, then the episode closes with `outcome = 'recovered'`, `resolved_sim_minute`, and `resolved_at`, feeding the `OBJ-001` recovery KPI.
- [ ] **AC-3:** Given a `Dead` (or cleared) plant with a diagnosis, when the learner triggers `Replant / Clear Slot` from `SCR-004`, then any open report closes as `outcome = 'replanted'` (`resolved_at` set) and the 3D slot resets cleanly for a new planting.
- [ ] **AC-4:** Given `Player A` requesting `GET /api/v1/plants/:id/diagnoses` for `Player B`'s plant, when evaluated, then the API returns `403 ERR_AUTH_003` or `404 ERR_SPACE_001` (`BR-GLOBAL-002`).

## 2. Tasks by Dependency Layer

### Layer 1 — Data & Schema

- [ ] Implement `DiagnosisReportRepository` upserting active `StressEpisode` rows per `(plant_instance_id, primary_cause, outcome = 'open')` and recording `resolved_at` / `resolved_sim_minute`.

### Layer 2 — Domain Logic & Business Rules

- [ ] Map `sim-engine` `StressEpisode` transitions to localized botanical explanation templates (`9` `primary_cause` types) and update episode outcomes (`open -> recovered | died | replanted`; `BR-GLOBAL-006`).

### Layer 3 — API & Integration Contracts

- [ ] Expose `GET /api/v1/plants/:id/diagnoses` (cursor-paginated episode history + active open diagnoses) with BOLA ownership checks.

### Layer 4 — UI & 4 UX States

- [ ] Build `SCR-004` (`/spaces/:spaceId/diagnosis/:plantId` drawer + deep link) in `SHELL-02` with `200ms cubic-bezier(0.2, 0, 0, 1)` motion (`prefers-reduced-motion` instant switch), `aria-live="polite"` announcements, `tabular-nums` factor snapshot comparison against optimal bands, rescue CTA, and 4 UX states.

### Layer 5 — Verification

- [ ] Integration tests verifying zero duplicate rows across Fast-Forward `Stressed -> Wilting -> Dead` bursts, `recovered`/`died`/`replanted` transitions, and BOLA isolation.
- [ ] Playwright E2E + `axe-core` test inspecting `SCR-004`, keyboard focus trap/`Esc` restoration, and rescuing a stressed plant.

## 3. `DEV_COMPLETE` Evidence

- **Lane Executed:** `<Fast | Full (T# escalation trigger)>`
- **Verification Commands & Results:** `<Exact command(s) and observed pass summary>`
- **Review / Self-Check:** `<Self-check or dual-pass code-reviewer result; zero unresolved Critical>`
- **Touched Files / Artifacts:** `<Changed paths; .specify/features/<slug>/ path for Full lane only>`
- **Completed Date:** `<YYYY-MM-DD>`
