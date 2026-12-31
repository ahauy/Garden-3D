---
id: "US-WB3-02"
epic: "EPIC-07"
slug: "telemetry-hud-and-responsive-care-controls"
status: "todo"
effort: "M"
context_budget: "single-session"
priority: "P0"
depends_on:
  - "US-WB3-01"
blocks:
  - "US-WB3-03"
traces_to:
  - "OBJ-001"
  - "OBJ-004"
  - "BR-GLOBAL-004"
  - "BR-GLOBAL-005"
  - "SCR-003"
  - "ERR_SPACE_002"
  - "ERR_SIM_002"
layers:
  - "L4-ui"
  - "L5-verification"
---

# `US-WB3-02`: `Build Data-Rich Horticultural Telemetry HUD and Responsive Three-Band Care Controls`

> Target path: `docs/backlog/epics/EPIC-07-3d-workbench-and-hud/US-WB3-02-telemetry-hud-and-responsive-care-controls.md`.

## 1. Business Value & Acceptance Criteria

- **Actor & Value:** As an `Active` `Player`, I need a high-contrast docked telemetry HUD displaying the 5 care factors, static soil `pH`, vitality, microclimate, simulation clock (`Pause` / `1s=10m` / `+6h` / `+24h`), and care tools across desktop (`>=1280px`), compact laptop (`1024–1279px`), and tablet/mobile (`<1024px`) viewports so that data never obscures foliage or jitters during Fast-Forward.
- **Foundation Pointers:** `docs/foundation/02-domain-and-data.md` (`BR-GLOBAL-004`, `005`), `04-ux-and-screens.md` (`SCR-003`, §4 Responsive Bands), `DESIGN.md` §2–§6 (`VISUAL_DENSITY: 7`, `1px` hairlines, `tabular-nums`, stable outer hover anchor).
- **Open Decisions / Blockers:** `none`.

### Acceptance Criteria (`AC-1..4`)

- [ ] **AC-1:** Given a selected `PlantInstance` (or empty slot) on `SCR-003`, when the HUD renders, then solid `#FFFFFF` / `#EFECE4` anchored panels (`1px solid #D8D4C8`, zero heavy `backdrop-blur` glassmorphism) display `JetBrains Mono` `tabular-nums` gauges (`0–100%` from `0..10000` basis points) for moisture, light, nutrients, pest pressure, vitality, optimal-band highlight (`#E6F1EC`), static derived soil `pH` badge, and non-color-only health icons/labels (`>= 4.5:1` text contrast).
- [ ] **AC-2:** Given the player applying care actions (plant seed + soil picker, water, adjust light/shade, fertilize, treat pests, harvest/clear `Mature` or `Dead` plant) or clicking `Pause` / `+6h` / `+24h` `Fast-Forward`, when dispatched, then commands batch smoothly through `US-SIM-02` with crisp `120ms cubic-bezier(0.2, 0, 0, 1)` stationary-anchor button feedback and zero numeric jitter.
- [ ] **AC-3:** Given viewport resizing across `>= 1280px` (`360px` docked right rail), `1024px–1279px` (`64px` icon rail + `300px` collapsible right drawer), and `< 1024px` (bottom-sheet drawer with `>= 44x44px` tap targets), when inspected, then zero horizontal overflow, dead controls, or obscured 3D slot targets occur.
- [ ] **AC-4:** Given `422 ERR_SPACE_002` (quota full) or `409 ERR_SIM_002` (multi-tab conflict), when returned during HUD actions, then localized actionable banners appear inline with one-click reload/recovery.

## 2. Tasks by Dependency Layer

### Layer 4 — UI & 4 UX States

- [ ] Build `TelemetryHudPanel`, `MicroclimateCard`, `SimClockToolbar` (`Running`/`Paused`/`Syncing`/`Saved`/`Conflict`), and `CareActionToolbar` using `DESIGN.md` tokens, `tabular-nums`, and stationary hover wrappers.
- [ ] Implement responsive HUD layout switching cleanly across `>=1280px`, `1024–1279px`, and `<1024px` (`04-ux-and-screens.md` §4).

### Layer 5 — Verification

- [ ] Component & Playwright E2E + `axe-core` tests across `1440x900`, `1152x800`, and `390x844` verifying zero horizontal scroll, `>= 44x44px` mobile tap targets, contrast ratios, and care/Fast-Forward HUD updates.

## 3. `DEV_COMPLETE` Evidence

- **Lane Executed:** `<Fast | Full (T# escalation trigger)>`
- **Verification Commands & Results:** `<Exact command(s) and observed pass summary>`
- **Review / Self-Check:** `<Self-check or dual-pass code-reviewer result; zero unresolved Critical>`
- **Touched Files / Artifacts:** `<Changed paths; .specify/features/<slug>/ path for Full lane only>`
- **Completed Date:** `<YYYY-MM-DD>`
