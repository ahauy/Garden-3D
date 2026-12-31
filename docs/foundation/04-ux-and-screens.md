---
project: "GreenSpace 3D"
status: "SIGNED-OFF v1.1"
updated: "2026-12-31"
design_system: "DESIGN.md"
evidence_sources:
  - "docs/foundation/01-product-foundation.md"
  - "docs/foundation/02-domain-and-data.md"
  - "docs/foundation/03-architecture-and-contracts.md"
  - "Phase 0 Stakeholder Elicitation (2026-12-31, Batch 5)"
  - "Gate 0 v1.1 Adversarial Audit & Hardening Elicitation (2026-12-31, Batches 1-3)"
---

# 04 — UX Specification & Screen Inventory

> Target path: `docs/foundation/04-ux-and-screens.md`.
> Paired with root `DESIGN.md` for semi-realistic botanical visual tokens,
> Three Dials, typography, and motion physics. Desktop-first workbench covering
> all three responsive viewport bands (`>=1280px`, `1024–1279px`, `<1024px`),
> synchronized DOM 3D accessibility, and device-local `2D Fallback Mode`.

## 1. Information Architecture & Sitemap

```mermaid
flowchart TD
  Root["SCR-001: Landing, Auth & Parental Consent Gate (/)"] --> Legal["SCR-011: Public Privacy Policy & Terms (/privacy, /terms)"]
  Root --> Recovery["SCR-010: Account Erasure Grace Recovery (/account/recovery)"]
  Root --> AppShell["SHELL-02: Botanical Workbench Shell (Active Player / Admin)"]
  Root --> AdminShell["SHELL-03: Admin Studio Shell (Admin only)"]
  AppShell --> Hub["SCR-002: Personal Sandbox Spaces Hub (/spaces)"]
  Hub --> Space3D["SCR-003: 3D Garden Workspace & Telemetry HUD (/spaces/:spaceId)"]
  Space3D --> Diag["SCR-004: Episode Diagnosis & Rescue Drawer (/spaces/:spaceId/diagnosis/:plantId)"]
  AppShell --> Scenarios["SCR-005: Guided Care Scenarios & Attempts (/scenarios)"]
  Scenarios --> Space3D
  AppShell --> Almanac["SCR-006: Botanical Almanac & Mastery Badges (/almanac)"]
  AppShell --> Settings["SCR-007: Profile, Device Graphics & Privacy (/settings)"]
  AdminShell --> Catalog["SCR-008: Botanical Catalog Studio & Anonymized KPIs (/admin/catalog)"]
  AdminShell --> Audit["SCR-009: Immutable Audit Log Viewer (/admin/audit)"]
```

### Layout Shells

| Shell ID | Layout Pattern | Navigation Regions | Allowed Roles |
| --- | --- | --- | --- |
| `SHELL-01` | Public Minimal Entry Header + Focused Auth / Legal / Recovery Card | Brand mark, locale switcher (`vi-VN`/`en-US`), Sign-In / `< 16` Parental Consent card (`SCR-001`), public links to `/privacy` & `/terms` (`SCR-011`), or `PendingErasure` recovery card (`SCR-010`) | `Guest`, `Player` (`PendingErasure` on `SCR-010` only) |
| `SHELL-02` | Desktop-First Botanical Workbench Shell (Top Utility Bar + Collapsible Left Nav Rail + Main Canvas / Docked Telemetry Panel; adapts across `1024–1279px` and `< 1024px`) | Sandbox Spaces switcher (`<= 8`), Scenarios, Almanac, Settings, locale toggle, simulation clock (`Pause` / `1s=10m` / `+6h` / `+24h`), device graphics indicator | `Player` (`Active`), `Admin` |
| `SHELL-03` | Admin Governance Shell (Top Bar + Left Studio Nav + Anonymized KPI Strip + Dense Table/Editor Split) | Anonymized KPI summary, Catalog tabs (`PlantSpecies`, `SpaceTemplate`, `AlmanacEntry`, `CareScenario`), Audit Log (`SCR-009`), return to Player workbench | `Admin` |

## 2. Screen & Route Inventory

| Screen ID | Route / View | Allowed Roles | Primary User Goal | Connected APIs / Entities |
| --- | --- | --- | --- | --- |
| `SCR-001` | `/` | `Guest` | Understand educational purpose, attest age (`>= 16` self or `< 16` Parent/Guardian email + explicit guardian consent), and sign in via Email or Google OAuth | Auth.js `/api/auth/*`, `User`, `AuthSession` |
| `SCR-002` | `/spaces` | `Player` (`Active`), `Admin` | Create (up to `8` active sandbox spaces), view health/clock summary of, soft-archive/reset, and switch across `Mini Rooftop`, `Balcony`, `Open Plot`, and `Greenhouse` spaces (isolated from scenario attempts) | `GET/POST /api/v1/spaces`, `PATCH /api/v1/spaces/:id`, `GrowingSpace`, `SpaceTemplate` |
| `SCR-003` | `/spaces/:spaceId` | `Player` (`Active`), `Admin` | Inspect semi-realistic 3D plants (`<= 16` slots) or `2D Fallback Mode`, read 5-factor basis-point gauges + static derived soil `pH` badge + microclimate HUD, apply care actions, harvest/keep `Mature` plants, and pause or `Fast-Forward` (`+6h`/`+24h`) | `GET /api/v1/spaces/:id`, `POST /api/v1/spaces/:id/sync` (Command-Batch Replay), `GrowingSpace`, `PlantInstance`, `PlantSpecies`, `ScenarioAttempt` |
| `SCR-004` | `/spaces/:spaceId/diagnosis/:plantId` (drawer + deep link) | `Player` (`Active`), `Admin` | Read localized (`vi-VN`/`en-US`) episode-scoped `DiagnosisReport` (`severity_peak`, `outcome`) when a plant is `Stressed`/`Wilting`/`Dead` and execute guided rescue or replant | `GET /api/v1/plants/:id/diagnoses`, `DiagnosisReport`, `PlantInstance` |
| `SCR-005` | `/scenarios` | `Player` (`Active`), `Admin` | Browse `CareScenario` challenges (single-plant rescue or `allowed_species_ids[]` microclimate selection), launch or resume dedicated scenario `GrowingSpace` attempts, and track outcomes | `GET /api/v1/scenarios`, `POST /api/v1/scenarios/:id/attempts`, `CareScenario`, `ScenarioAttempt`, `GrowingSpace` |
| `SCR-006` | `/almanac` | `Player` (`Active`), `Admin` | Read unlocked `AlmanacEntry` botanical guides and inspect idempotently earned `MasteryBadge` milestones | `GET /api/v1/almanac`, `GET /api/v1/badges`, `AlmanacEntry`, `AlmanacProgress`, `MasteryBadge` |
| `SCR-007` | `/settings` | `Player` (`Active`), `Admin` | Switch locale (`vi-VN`/`en-US`), update `display_name`, set device-local 3D Graphics Quality / `2D Fallback Mode` (`localStorage`), or initiate 14-day grace / 30-day hard-delete account erasure | `GET/PATCH /api/v1/me`, `POST /api/v1/me/erasure-request` (+ browser `localStorage` graphics key), `User` |
| `SCR-008` | `/admin/catalog` | `Admin` | Inspect anonymized learning KPIs (`OBJ-001..003`) and create, validate, publish, or soft-archive bilingual `PlantSpecies`, `SpaceTemplate`, `AlmanacEntry`, and `CareScenario` records (`Published -> Draft` blocked once referenced) | `GET /api/v1/admin/metrics`, `GET/POST/PATCH /api/v1/admin/catalog/*`, `PlantSpecies`, `SpaceTemplate`, `AlmanacEntry`, `CareScenario` |
| `SCR-009` | `/admin/audit` | `Admin` | Inspect immutable, HMAC-pseudonymized `AuditLog` entries (including `pnpm admin:*` CLI role/erasure operations) filtered by entity type, role, action, and date range | `GET /api/v1/admin/audit-logs`, `AuditLog` |
| `SCR-010` | `/account/recovery` | `Player` (`PendingErasure`) | Inform user of scheduled `purge_after_at` deadline during the 14-day grace window and allow one-click **Cancel Erasure & Restore Account** or Sign Out | `GET /api/v1/me`, `POST /api/v1/me/erasure-cancel`, `User`, `AuditLog` |
| `SCR-011` | `/privacy` & `/terms` | `Guest`, `Player`, `Admin` | Read public bilingual (`vi-VN`/`en-US`) Privacy Policy (covering Vietnam Decree `13/2023/NĐ-CP` Art. 20, COPPA, minimal PII, 30-day erasure) and Terms of Use; satisfies Google OAuth 2.0 Consent Screen verification | Static SSG public pages (zero auth required; `BR-GLOBAL-001`) |

> **Operator Governance Note:** Initial `Admin` bootstrap, `User.role` promotion/revocation, and support-triggered erasure run exclusively via audited server CLI (`pnpm admin:grant-role`, `pnpm admin:revoke-role`, `pnpm admin:request-erasure`), avoiding unnecessary Web CRM screens in MVP.

## 3. Core Wireflows & State Transitions

```mermaid
flowchart LR
  S1["SCR-002: Sandbox Spaces Hub (<=8)"] -- "Open space (clock resumes 1s=10m)" --> S2["SCR-003: 3D Garden & HUD (<=16 plants)"]
  S2 -- "Care command / Fast-Forward (+6h/+24h in Web Worker)" --> Sim{"Command-Batch Replay"}
  Sim -- "Mature / Scenario win" --> SyncOk["Idempotent Almanac/Badge toast + keep or harvest"]
  Sim -- "Stressed / Wilting / Dead" --> S4["SCR-004: StressEpisode Diagnosis Drawer"]
  S4 -- "Rescue (-> recovered) or Replant (-> replanted)" --> S2
  S2 -- "Weak WebGL / manual toggle" --> Fallback["Device localStorage: 2D Fallback Mode"]
  Sim -- "409 ERR_SIM_002 stale version" --> Reload["Conflict banner + reload authoritative snapshot"]
  S2 -- "403 ERR_AUTH_004 pending erasure" --> S10["SCR-010: 14-Day Grace Recovery / Sign Out"]
```

## 4. Global 4-State UX, WCAG AA Accessibility & i18n Rules

Paired with root `DESIGN.md` for visual tokens, spacing, typography, and motion.

### Global 4-State UX Contract

Every async or data-driven view (including 3D scene hydration, Command-Batch sync, and HUD telemetry panels) MUST implement all four states:

| UX State | Required Behavior | Visual / Interaction Rule |
| --- | --- | --- |
| `Empty` | Explain why no space, plant, badge, or scenario attempt exists yet and highlight the single primary action (e.g., "Create your first Growing Space" or "Plant a seed") | Respect role & quota limits (`8` spaces / `16` plants); zero dead buttons |
| `Loading` | Preserve dashboard panel geometry with crisp skeletons and show staged progress for glTF/KTX2 asset loading (`< 4s` cold budget) | Zero layout shift (CLS); announce loading via `aria-busy` / `aria-live="polite"` |
| `Error` | Map `ERR_<DOMAIN>_###` to localized (`vi-VN`/`en-US`) recovery guidance + explicit Retry / Reload / Switch-to-2D / Cancel-Erasure action | Retain unsynced command batch in memory on `503`; never expose raw stack traces or shader dumps |
| `Success` | Update 3D botanical visual cues, HUD telemetry readouts (`tabular-nums`), static soil `pH` badge, and non-blocking sync/milestone indicators | Reflect server-replayed truth; clearly display clock & sync status (`Running` / `Paused` / `Saved` / `Syncing` / `Conflict`) |

### Responsive & Device-Local Graphics Rules (Zero Viewport Dead-Zone)

- **Desktop Workbench (`>= 1280px`):** Full split botanical workbench — expanded left nav rail (`220px`), primary 3D canvas, and docked right-hand telemetry/care dashboard (`360px`) so HUD data never obscures foliage.
- **Compact Laptop & Tablet Landscape (`1024px–1279px`):** Icon-collapsed left nav rail (`64px`), primary 3D canvas, and compact collapsible right telemetry panel (`300px`), guaranteeing zero horizontal overflow on 13" laptops and 125%–150% scaled 1080p displays.
- **Tablet Portrait & Mobile Web (`< 1024px`):** Full-bleed 3D/2D canvas with bottom navigation bar and swipe/tap collapsible bottom-sheet telemetry & care drawer; all interactive targets `>= 44x44px`.
- **Device-Local Graphics Quality & `2D Fallback Mode`:** Automatic WebGL capability probe on `SCR-003` entry plus manual selector (`High` / `Balanced` / `Low` / `2D Fallback`) stored in **browser `localStorage`** per device (never synced to `User` DB row, preventing a desktop `High` setting from freezing a mobile browser). `2D Fallback Mode` renders crisp botanical slot cards with identical 5-factor gauges, static `pH`, Fast-Forward, and Diagnosis Reports.

### WCAG AA Accessibility Baseline (Including 3D `<canvas>` DOM Proxy)

- **Contrast:** `>= 4.5:1` for normal text, `>= 3:1` for large text, HUD gauges, and controls; never rely on color alone for plant stress (always pair hues with distinct icons and status text).
- **Synchronized 3D `<canvas>` Keyboard & Screen-Reader Proxy:** Because raw WebGL `<canvas>` lacks internal DOM focus nodes, `SCR-003` MUST render a synchronized semantic DOM slot list / projected `<button>` overlay (`role="region"`, `aria-label` naming slot index, species, `growth_stage`, and `health_state`). Pressing `Tab` / arrow keys cycles slots, frames the 3D camera onto the focused plant, and opens care/diagnosis actions via `Enter`/`Space` (`Esc` closes drawers with focus restoration), guaranteeing deterministic Playwright `axe-core` compliance.
- **Semantics & Motion:** Semantic landmarks (`header`, `nav`, `main`, `aside`), labelled inputs, `aria-live="polite"` announcements on `StressEpisode` and `Mature` transitions, and strict `prefers-reduced-motion` support (disables camera drift, foliage idle sway, and drawer slide animations).

### Internationalization (i18n) & Localization

- **Supported Locales:** `vi-VN` (Vietnamese — primary) and `en-US` (English) across all UI chrome, `/privacy` & `/terms`, and database catalog content (`PlantSpecies`, `SpaceTemplate`, `AlmanacEntry`, `DiagnosisReport`, `CareScenario`).
- **Formatting:** Locale-aware dates, integers/percentages (`0–100%` formatted from `0..10000` basis points), static `pH`, and temperatures (`°C`) via native platform `Intl` APIs.
- **Copy Externalization:** Typed locale dictionaries (`next-intl` or App Router equivalent) for UI copy + Zod-validated bilingual JSONB (`vi-VN`, `en-US`) in catalog tables (`ERR_CATALOG_001` blocks incomplete translations).
