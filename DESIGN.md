---
project: "GreenSpace 3D"
status: "SIGNED-OFF v1.1"
updated: "2026-12-31"
paired_with: "docs/foundation/04-ux-and-screens.md"
---

# DESIGN.md — Visual System & Anti-Slop Contract

> Target path: root `DESIGN.md`.
> Aligned with `GEMINI.md` §5 and the `design-taste` skill. Read before touching
> `.tsx`, `.jsx`, `.css`, Three.js shaders, or UI mockups.

## 1. Surface Classification

- **Surface Type:** `product-app` (Interactive 3D Botanical Simulation Workbench + Data-Rich Telemetry Dashboard)
- **Design Read:** `Reading this as: a semi-realistic botanical product-app for learners of all ages (Desktop-first), combining field-guide scientific clarity with a data-rich horticultural telemetry HUD and calm natural surfaces.`
- **Active Token / UI Stack:** Tailwind CSS with CSS custom properties (`:root` semantic tokens) paired with React Three Fiber PBR lighting/materials (`apps/web`).

Landing (`SCR-001`) shares the same warm botanical parchment palette and typography — zero flashy arcade/neon marketing drama bleeding into the learning workbench.

## 2. The Three Dials

| Dial | Scale | Reference Baseline | Confirmed Value | Rationale |
| --- | --- | --- | --- | --- |
| `DESIGN_VARIANCE` | `1` (symmetric) -> `10` (editorial/asymmetric) | Product `2-4` | `3` | Consistent, predictable workbench layout lets learners of all ages build instant spatial memory for the 5 care factors, microclimate panel, and time controls. |
| `MOTION_INTENSITY` | `1` (static) -> `10` (orchestrated) | Product `2-3` | `3` | Calm, purposeful UI transitions and smooth 3D camera framing; keeps attention on real botanical changes (leaf turgor, soil moisture darkening, pest emergence) rather than distracting UI bounce. |
| `VISUAL_DENSITY` | `1` (airy gallery) -> `10` (packed cockpit) | Product `5-7` | `7` | Confirmed data-rich dashboard HUD displaying the 5 care factors (moisture, light, `soil_type` with static derived `pH` badge, nutrients, pest pressure), vitality, microclimate, and pause/fast-forward controls simultaneously with clear grouping and `1px` hairlines. |

## 3. Palette & Surface Tokens

Warm botanical herbarium / field-guide canvas with crisp `1px` hairline dividers. HUD panels sit on solid high-contrast anchored surfaces (not heavy translucent glass over 3D foliage) so telemetry remains WCAG AA legible regardless of camera angle.

| Token Role | CSS Variable / Token | Value | Usage & Contrast Rule |
| --- | --- | --- | --- |
| Canvas Background | `--bg-canvas` | `#F7F6F2` | Primary warm stone/parchment app canvas |
| Elevated Surface | `--bg-surface` | `#FFFFFF` | Docked HUD panels, almanac cards, modals, drawers |
| Subtle Surface | `--bg-subtle` | `#EFECE4` | Recessed telemetry wells, table headers, inactive tabs |
| Hairline Border | `--border-hairline` | `1px solid #D8D4C8` | Primary structural divider between canvas, HUD rail, and cards |
| Primary Text | `--text-primary` | `#1A261F` | Deep botanical ink (`>= 12:1` against `#F7F6F2` and `#FFFFFF`) |
| Muted Text | `--text-muted` | `#4E5E54` | Secondary labels, botanical Latin names, units (`>= 6.1:1` against `#FFFFFF`) |
| Primary Accent | `--accent-primary` | `#245B43` | Primary CTA, active tool, selected space (`>= 7.5:1` with white label) |
| Accent Soft Fill | `--accent-subtle` | `#E6F1EC` | Active nav pill, optimal-band highlight on telemetry bars |
| Feedback: Healthy / Success | `--status-success` | `#236B42` | Optimal care band, healthy growth milestone, badge earned |
| Feedback: Caution / Stressed | `--status-warning` | `#9A5B00` | Mild stress threshold, approaching dry/overwatered band (`>= 4.8:1`) |
| Feedback: Critical / Wilting / Error | `--status-error` | `#B42318` | Critical plant stress, pest outbreak, API/validation errors (`>= 5.8:1`) |
| Feedback: Moisture / Info | `--status-info` | `#1D5B8C` | Watering telemetry, microclimate rain/humidity notices (`>= 6.8:1`) |

### 3D Semi-Realistic Botanical Visual Direction

- **Naturalistic Cues First:** Leaf droop, yellowing chlorosis, crispy leaf margins, darkened wet vs cracked dry soil, and visible aphid/pest indicators MUST visually mirror the `sim-engine` state so learners recognize real-world plant symptoms before even reading numbers.
- **Environment Lighting Accuracy:** Each `SpaceEnvironmentType` (`Mini Rooftop`, `Balcony`, `Open Plot`, `Greenhouse`) uses distinct physically grounded lighting & shadow rigs reflecting directional sunlight, balcony overhang shade, open-sky rain, or diffused greenhouse glass.
- **Asset & Shader Discipline:** Draco-compressed glTF meshes, KTX2 textures, instanced foliage, and discrete LOD tiers to stay within `>= 30–60 FPS` and `< 4s` load budgets.

## 4. Typography Hierarchy

Full Vietnamese diacritic fidelity is mandatory across every font family.

| Role | Font Family | Size / Line-Height | Weight | Usage |
| --- | --- | --- | --- | --- |
| `Display` | `Newsreader`, Georgia, serif | `28px/1.2` (H1), `20px/1.25` (H2) | `600` | Page titles, Botanical Almanac species headings, Diagnosis headers |
| `Body` | `Plus Jakarta Sans`, system-ui, sans-serif | `14px/1.5` (UI body), `13px/1.4` (HUD labels) | `400` / `500` / `600` | Care instructions, diagnosis explanations, buttons, tables, forms |
| `Mono` | `JetBrains Mono`, ui-monospace, monospace | `13px/1.35` (telemetry), `12px/1.3` (metadata) | `500` | Moisture %, light %, nutrient %, pest %, static soil pH badge, °C, simulation clock, `ERR_` / audit IDs |

- **Tabular Numerals:** Apply `font-variant-numeric: tabular-nums` to all telemetry gauges, microclimate readouts, timers, badge counters, and Admin catalog tables so numbers never jitter during Fast-Forward ticks.

## 5. Motion & Hover Physics

- **Reduced Motion (`prefers-reduced-motion`):** Mandatory by default. When active, disable camera drift, foliage idle sway, and panel slide translations; retain instant opacity/state switches and functional data updates.
- **Stable Outer Anchor:** Never attach `:hover` handlers or transitions directly to an element translating on the Y axis. Keep hover listeners on a stationary outer wrapper and animate only an inner visual indicator (or subtle border/background color shift) to eliminate hover-boundary jitter.
- **Timing & Easing:** Fast, crisp micro-interactions (`120ms cubic-bezier(0.2, 0, 0, 1)` for HUD button/tab states; `200ms cubic-bezier(0.2, 0, 0, 1)` for diagnosis drawer open/close; damped spring interpolation strictly inside 3D camera orbit). Avoid blanket `300ms ease-in-out`.

## 6. Anti-Slop Exclusions

Forbidden unless explicitly requested by the user:

- Unrequested multi-color neon or purple gradients, dark mesh hero defaults, or floating blurred neon orbs.
- Heavy dark-mode glassmorphism (`backdrop-blur` cards floating loosely over noisy 3D foliage).
- Cartoon/arcade floating coin popups, fake store/pricing banners, or unverified marketing metrics.
- Uniform `scale(1.05)` hover transforms on cards or color-only health indicators without icons/text labels.
