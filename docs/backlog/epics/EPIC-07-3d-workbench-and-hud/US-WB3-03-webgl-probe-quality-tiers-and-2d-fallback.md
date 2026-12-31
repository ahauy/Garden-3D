---
id: "US-WB3-03"
epic: "EPIC-07"
slug: "webgl-probe-quality-tiers-and-2d-fallback"
status: "todo"
effort: "M"
context_budget: "single-session"
priority: "P0"
depends_on:
  - "US-WB3-02"
  - "L4"
blocks: []
traces_to:
  - "OBJ-004"
  - "BR-GLOBAL-003"
  - "BR-GLOBAL-004"
  - "BR-GLOBAL-005"
  - "SCR-003"
  - "SCR-007"
layers:
  - "L4-ui"
  - "L5-verification"
---

# `US-WB3-03`: `Implement WebGL Capability Probe, Device-Local Graphics Quality Tiers, and Interactive 2D Fallback Mode`

> Target path: `docs/backlog/epics/EPIC-07-3d-workbench-and-hud/US-WB3-03-webgl-probe-quality-tiers-and-2d-fallback.md`.

## 1. Business Value & Acceptance Criteria

- **Actor & Value:** As an `Active` `Player` on a mid-range laptop, tablet, or weak-GPU browser, I need automatic WebGL capability detection, device-local (`localStorage`) quality tiers (`High` / `Balanced` / `Low`), and a full-featured `2D Fallback Mode` so that I can learn plant care smoothly within `< 4s` cold load and `>= 30–60 FPS` without crashing weaker devices.
- **Foundation Pointers:** `docs/foundation/01-product-foundation.md` (`OBJ-004`, `RISK-PROJ-001`), `02-domain-and-data.md` §4 (`localStorage` note), `03-architecture-and-contracts.md` §5, `04-ux-and-screens.md` (`SCR-003`, `SCR-007`), `DESIGN.md` §3.
- **Open Decisions / Blockers:** `none`.

### Acceptance Criteria (`AC-1..4`)

- [ ] **AC-1:** Given `SCR-003` opening on a device where WebGL2/WebGL is unavailable, context-lost, or sustained frame rate drops below threshold, when probed, then the client switches gracefully to `2D Fallback Mode` (stored in browser `localStorage` on that device only) with a localized non-alarming notice and zero unhandled exceptions.
- [ ] **AC-2:** Given `2D Fallback Mode` active on `SCR-003`, when the learner interacts with the space, then clean botanical slot elevation cards expose 100% feature parity with 3D mode (all `<= 16` slots, 5 basis-point gauges, static soil `pH`, care actions, Fast-Forward, `SCR-004` Diagnosis drawer, and scenario goals) with zero WebGL canvas overhead.
- [ ] **AC-3:** Given a player selecting `High`, `Balanced`, `Low`, or `2D Fallback` in `SCR-003` or `SCR-007`, when signing into the same account on a second device, then each device retains its own independent `localStorage` graphics tier (zero cross-device GPU freeze).
- [ ] **AC-4:** Given a cold load of `SCR-003` with `16` populated plant slots, when measured by Playwright performance budget checks, then interactive workspace readiness completes in `< 4s` and 3D `Balanced` tier maintains `>= 30–60 FPS` asset/draw-call budgets.

## 2. Tasks by Dependency Layer

### Layer 4 — UI & 4 UX States

- [ ] Implement WebGL capability & `webglcontextlost` probe + FPS watchdog in `apps/web/src/lib/webgl-probe.ts` wired to device-local `localStorage` quality tiers (`High` shadows/PBR, `Balanced` instanced LOD, `Low` unlit/baked).
- [ ] Build `Garden2DFallbackBoard` (`apps/web/src/components/garden-2d/**`) sharing the exact HUD, command-batch dispatcher, and keyboard slot semantics as `SCR-003` 3D mode.

### Layer 5 — Verification

- [ ] Playwright E2E + `axe-core` suite forcing WebGL disabled / context-loss to verify seamless `2D Fallback Mode` parity (`AC-1..2`), `localStorage` isolation (`AC-3`), and `< 4s` cold load budget (`AC-4`).

## 3. `DEV_COMPLETE` Evidence

- **Lane Executed:** `<Fast | Full (T# escalation trigger)>`
- **Verification Commands & Results:** `<Exact command(s) and observed pass summary>`
- **Review / Self-Check:** `<Self-check or dual-pass code-reviewer result; zero unresolved Critical>`
- **Touched Files / Artifacts:** `<Changed paths; .specify/features/<slug>/ path for Full lane only>`
- **Completed Date:** `<YYYY-MM-DD>`
