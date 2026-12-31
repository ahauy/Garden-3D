---
epic_id: "EPIC-07"
slug: "3d-workbench-and-hud"
status: "todo"
moscow: "Must"
priority: "P0"
traces_to:
  goals:
    - "OBJ-001"
    - "OBJ-004"
  business_rules:
    - "BR-GLOBAL-003"
    - "BR-GLOBAL-004"
    - "BR-GLOBAL-005"
    - "BR-GLOBAL-006"
  personas:
    - "Everyday Beginner Learner (Youth / Adult)"
    - "Young Learner / Family Player (Child < 16 with Parent/Guardian Consent)"
---

# `EPIC-07` — `Semi-Realistic 3D Botanical Workbench, Telemetry HUD & 2D Fallback`

> Target path: `docs/backlog/epics/EPIC-07-3d-workbench-and-hud/README.md`.

## 1. Epic Outcome & Traceability

- **Confirmed User / Business Outcome:** Learners inspect semi-realistic 3D plants (`<= 16` slots) across all 4 environment lighting rigs with naturalistic botanical symptom cues, full WCAG AA keyboard/`axe-core` operability via synchronized DOM slot proxies, a data-rich 3-band responsive telemetry HUD (`VISUAL_DENSITY: 7`), and a device-local (`localStorage`) `2D Fallback Mode` holding `< 4s` cold load and `>= 30–60 FPS`.
- **Target KPI:** `OBJ-004` (`>= 30–60 FPS` on mid-range desktop, `< 4s` cold garden load, zero Critical/Serious WCAG AA `axe-core` violations), `OBJ-001` (visual symptom recognition).
- **Traced Goals:** `OBJ-001`, `OBJ-004`
- **Traced Global Rules:** `BR-GLOBAL-003`, `BR-GLOBAL-004`, `BR-GLOBAL-005`, `BR-GLOBAL-006`
- **Target Personas:** Everyday Beginner Learner, Young Learner / Family Player
- **Foundation References:** `docs/foundation/01-product-foundation.md` §4 & §6, `03-architecture-and-contracts.md` §5, `04-ux-and-screens.md` (`SCR-003`, `SCR-007`), `DESIGN.md`

## 2. Scope Fences

| Category | Confirmed Boundary | Evidence / ASM |
| --- | --- | --- |
| In-Scope | R3F/Three.js 4-environment lighting/props, naturalistic plant state shaders/cues, synchronized DOM slot keyboard proxy (`US-WB3-01`), 3-band responsive telemetry HUD + care tools (`US-WB3-02`), and WebGL probe + `localStorage` quality tiers / `2D Fallback Mode` (`US-WB3-03`) | Gate 0 `SIGNED-OFF v1.1`, `DESIGN.md` |
| Out-of-Scope | Heavy dark-mode glassmorphism, neon gradients, arcade coin popups (`DESIGN.md` §6 `Anti-Slop`), or native iOS/Android apps (`Won't-Have`) | `DESIGN.md` §6, `01-product-foundation.md` §4 |

## 3. Story Table

| Story ID | Title | Status | Effort | Priority | Depends-On | Shard |
| --- | --- | --- | --- | --- | --- | --- |
| `US-WB3-01` | R3F 3D environments, botanical plant cues & DOM slot keyboard/a11y proxy | `[ ]` | `L` | `P0` | `L3, US-SIM-02` | `US-WB3-01-r3f-3d-environments-plant-cues-and-dom-a11y.md` |
| `US-WB3-02` | Data-rich telemetry HUD & responsive 3-band care controls | `[ ]` | `M` | `P0` | `US-WB3-01` | `US-WB3-02-telemetry-hud-and-responsive-care-controls.md` |
| `US-WB3-03` | WebGL capability probe, device-local quality tiers & `2D Fallback Mode` | `[ ]` | `M` | `P0` | `US-WB3-02, L4` | `US-WB3-03-webgl-probe-quality-tiers-and-2d-fallback.md` |
