---
id: "US-WB3-01"
epic: "EPIC-07"
slug: "r3f-3d-environments-plant-cues-and-dom-a11y"
status: "todo"
effort: "L"
context_budget: "single-session"
priority: "P0"
depends_on:
  - "L3"
  - "US-SIM-02"
blocks:
  - "US-WB3-02"
traces_to:
  - "OBJ-001"
  - "OBJ-004"
  - "BR-GLOBAL-003"
  - "BR-GLOBAL-004"
  - "SCR-003"
  - "ADR-001"
layers:
  - "L4-ui"
  - "L5-verification"
---

# `US-WB3-01`: `Render Semi-Realistic R3F 3D Growing Environments, Botanical Symptom Cues, and Synchronized DOM Slot A11y Proxy`

> Target path: `docs/backlog/epics/EPIC-07-3d-workbench-and-hud/US-WB3-01-r3f-3d-environments-plant-cues-and-dom-a11y.md`.

## 1. Business Value & Acceptance Criteria

- **Actor & Value:** As an `Active` `Player` (including keyboard-only and screen-reader users), I need `SCR-003` to render distinct semi-realistic 3D lighting/microclimate cues across all 4 `SpaceEnvironmentType`s, reflect plant health visually on foliage and soil, and expose every 3D slot to keyboard focus and `axe-core` via a synchronized semantic DOM overlay.
- **Foundation Pointers:** `docs/foundation/03-architecture-and-contracts.md` §5, `04-ux-and-screens.md` (`SCR-003`, §4 WCAG AA DOM Proxy), `DESIGN.md` §3 & §5–6, `adr/ADR-001-web-3d-typescript-stack.md`.
- **Open Decisions / Blockers:** `none` (uses procedural/modular Draco glTF botanical meshes until `US-SIM-03` locks the final 6–8 species asset list).

### Acceptance Criteria (`AC-1..4`)

- [ ] **AC-1:** Given a `GrowingSpace` of type `mini_rooftop`, `balcony`, `open_plot`, or `greenhouse`, when `SCR-003` hydrates, then R3F renders physically grounded lighting/shadow rigs matching that environment's directional sun, overhang shade, open-sky rain, or diffused glass within `<= 16` plant slots and zero `sim-engine` state mutations inside the render loop.
- [ ] **AC-2:** Given `PlantInstance` basis-point changes (`moisture_bp`, `nutrient_bp`, `pest_bp`, `health_state`, `growth_stage`), when rendered in 3D, then naturalistic cues update deterministically (wet darkened vs dry cracked soil, leaf turgor droop, chlorosis yellowing, visible pest markers, and 5 discrete growth-stage geometries).
- [ ] **AC-3:** Given keyboard-only navigation on `SCR-003`, when pressing `Tab` and arrow keys across the synchronized semantic DOM slot proxy (`role="region"`, focusable `<button>` per slot with localized `aria-label` naming slot, species, `growth_stage`, and `health_state`), then 3D camera framing focuses the active slot smoothly (or instantaneously when `prefers-reduced-motion` is active) and `Enter`/`Space` selects the slot for care/diagnosis.
- [ ] **AC-4:** Given `SCR-003` loading glTF/KTX2 assets, when hydrating or encountering an asset error, then staged skeleton progress (`Loading`) and localized fallback (`Error`) preserve layout geometry with zero CLS.

## 2. Tasks by Dependency Layer

### Layer 4 — UI & 4 UX States

- [ ] Build modular R3F scene (`apps/web/src/components/garden-3d/**`) with 4 environment lighting rigs, instanced/LOD botanical meshes, Draco/KTX2 loader, and `prefers-reduced-motion` idle-sway/camera-drift suppression (`DESIGN.md` §3 & §5).
- [ ] Build synchronized semantic DOM slot proxy (`SlotA11yOverlay`) mirroring `<= 16` slot states with visible focus rings and `aria-live="polite"` health transition announcements (`04-ux-and-screens.md` §4).

### Layer 5 — Verification

- [ ] Unit/component tests verifying pure immutable snapshot-to-visual-prop mapping and reduced-motion camera behavior.
- [ ] Playwright E2E + `@axe-core/playwright` keyboard-only traversal across all slots on `SCR-003` with zero Critical/Serious WCAG AA violations.

## 3. `DEV_COMPLETE` Evidence

- **Lane Executed:** `<Fast | Full (T# escalation trigger)>`
- **Verification Commands & Results:** `<Exact command(s) and observed pass summary>`
- **Review / Self-Check:** `<Self-check or dual-pass code-reviewer result; zero unresolved Critical>`
- **Touched Files / Artifacts:** `<Changed paths; .specify/features/<slug>/ path for Full lane only>`
- **Completed Date:** `<YYYY-MM-DD>`
