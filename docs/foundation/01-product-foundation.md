---
project: "GreenSpace 3D"
status: "SIGNED-OFF v1.1"
updated: "2026-12-31"
evidence_sources:
  - "Phase 0 Stakeholder Elicitation (2026-12-31, Batches 1-5)"
  - "Gate 0 v1.1 Adversarial Audit & Hardening Elicitation (2026-12-31, Batches 1-3)"
  - "Workspace Onboarding Inspection (greenfield repository)"
---

# 01 — Product Foundation (BRD + PRD + Project Charter)

> Target path: `docs/foundation/01-product-foundation.md`.
> Single source of truth for project-level business intent, scope fences,
> personas, and epic outcomes. Working project title: **GreenSpace 3D**
> (renameable before launch).

## 1. Executive Summary & Business Problem

- **Product / Initiative:** **GreenSpace 3D** — a free, web-based 3D educational plant-care simulation game for all ages where each player manages personal 3D growing spaces and learns practical plant care through guided cause-and-effect simulation.
- **Current Problem (AS-IS):** Conventional browser farming games prioritize arcade loops, timers, and monetization rather than real horticultural cause-and-effect, while static gardening guides fail to let beginners of all ages safely experiment and see how watering, light, soil, nutrients, pests, and microclimate affect plant health.
- **Target Outcome (TO-BE):** Players of all ages can sign in, manage multiple realistic personal 3D growing spaces (`Mini Rooftop`, `Balcony`, `Open Plot`, `Greenhouse`), care for 6–8 representative plant species in compressed time with fast-forward, receive clear diagnostic explanations when plants struggle, complete guided care scenarios, and unlock a bilingual botanical almanac.
- **Why Now / Constraints:** Free educational/community initiative; MVP prioritizes desktop web browsers first with semi-realistic botanical 3D clarity, responsive tablet/mobile support, weak-WebGL fallback, minimal PII for all-ages safety, and bilingual `vi-VN` / `en-US` content.

## 2. Business Objectives & Measurable KPIs

| Objective ID | Business Objective | Measurable KPI & Target | Measurement Source | Evidence / ASM |
| --- | --- | --- | --- | --- |
| `OBJ-001` | Teach practical, scientifically grounded plant care across all ages through interactive cause-and-effect simulation | Beta target: `>= 50%` `mature` growth-stage completion across planted instances & `>= 60%` post-diagnosis recovery rate across closed `StressEpisode`s (`outcome = 'recovered' / ('recovered' + 'died' + 'replanted')`) | `PlantInstance.mature_unlocked` & `DiagnosisReport` (`outcome`, `resolved_at`) via `GET /api/v1/admin/metrics` | Gate 0 v1.1 interview (`ASM-PROJ-001` confirmed) |
| `OBJ-002` | Teach environment-to-plant matching across distinct personal growing microclimates | Beta target: `>= 50%` of active players creating and running simulations across `>= 2` of the 4 `SpaceEnvironmentType` contexts within 30 days | `GrowingSpace` (`mode = 'sandbox'`) aggregated anonymized metrics | Gate 0 v1.1 interview (`ASM-PROJ-001` confirmed) |
| `OBJ-003` | Sustain learning motivation through diagnosis feedback, botanical almanac unlocks, mastery badges, and guided scenarios | Beta target: `>= 40%` of active players completing `>= 1` `CareScenario` (`status = 'completed'`) and unlocking `>= 2` `AlmanacEntry` / `MasteryBadge` records | `ScenarioAttempt`, `AlmanacProgress`, and `MasteryBadge` anonymized metrics | Gate 0 v1.1 interview (`ASM-PROJ-001` confirmed) |
| `OBJ-004` | Deliver smooth, accessible semi-realistic Web 3D learning while protecting all-ages user privacy | `>= 30–60 FPS` on mid-range desktop (with device-local quality selector / `2D Fallback Mode`), cold garden load `< 4s`, API p95 `< 300ms` at `100 CCU` (`~30 RPS`), zero unmasked PII leaks, 100% hard-delete erasure within `<= 30 days` (after `14-day` grace window) | WebGL telemetry / Lighthouse / Sentry / OTel / Privacy purge audit logs | Stakeholder interview (Batch 3, 5) & Gate 0 v1.1 |

## 3. Stakeholder Matrix

| Stakeholder / Role | Decision Authority | Primary Interest | Sign-Off / Review Cadence |
| --- | --- | --- | --- |
| Project Owner / Creator | Gate 0, scope, KPI baselines, and release sign-off | Educational effectiveness, realistic botanical feel, free community reach | Gate 0 + per epic/milestone |
| Botanical / Horticultural SME (or Admin Content Author) | Plant care parameters, diagnostic copy accuracy, and scenario review | Scientific accuracy of plant care rules and safe guidance for learners | Prior to publishing species/scenarios (`EPIC-03`, `EPIC-06`) |
| Engineering / Delivery Team | Architecture, 3D performance optimization, security/privacy implementation | Maintainable shared simulation engine, smooth WebGL, clean tests | Continuous + Gate 2/3 reviews |

## 4. Scope & Explicit Won't-Have / Non-Goals

| Category | Confirmed Decision | Rationale | Evidence / ASM |
| --- | --- | --- | --- |
| In-Scope | Free web application with mandatory Email or Google OAuth login, public `/privacy` & `/terms` pages, `< 16` Parental Consent Gate (`NĐ 13/2023/NĐ-CP` & COPPA), and server-persisted progress | Preserves personal multi-space progress across devices while passing Google OAuth verification and child-privacy rules | Batch 2 & Gate 0 v1.1 |
| In-Scope | 4 selectable personal 3D growing environments (`Mini Rooftop`, `Balcony`, `Open Plot`, `Greenhouse`), up to `8` active sandbox `GrowingSpace`s per player and `<= 16` `PlantInstance`s per space | Exposes distinct microclimate rules while bounding WebGL draw calls (`>= 30–60 FPS`) and DB growth | Batch 1, 3 & Gate 0 v1.1 |
| In-Scope | 6–8 representative MVP plant species spanning leafy greens, fruiting/root crops, flowers, and succulents/houseplants | Demonstrates diverse watering, light, soil, nutrient, and pest behaviors without content bloat | Batch 2; `ASM-PROJ-003` |
| In-Scope | Deterministic session-active botanical simulation (`1s real = 10 sim min` with Pause, paused when offline/inactive; `+6h`/`+24h` Fast-Forward up to `7 sim days`/batch; integer basis points `0..10000` + Command-Batch Replay; static soil `pH` derived from `soil_type`) | Enables rapid, cheat-resistant trial-and-error learning without punishing learners when offline | Batch 1, 4 & Gate 0 v1.1 |
| In-Scope | 4 educational loops: Episode-scoped Diagnosis Reports on plant stress/death, unlockable Botanical Almanac + Mastery Badges, Guided Care Scenarios (`allowed_species_ids[]`), and Free Sandbox Mode | Combines structured single/multi-species challenges, non-spammy corrective feedback, and open experimentation | Batch 3 & Gate 0 v1.1 |
| In-Scope | Admin Content Studio (`SCR-008`) for catalog CRUD/publish/archive + anonymized KPI summary panel, paired with audited CLI commands (`pnpm admin:*`) for Admin bootstrap, role changes, and support erasure | Allows safe botanical content expansion and lean operator governance without building bloatware user-CRM screens | Batch 2, 3 & Gate 0 v1.1 |
| In-Scope | Semi-realistic botanical 3D visual style, data-rich telemetry HUD, Desktop-first UX (`>=1280px`, `1024–1279px`, `<1024px`), device-local (`localStorage`) Graphics Quality + 2D fallback, synchronized DOM slot a11y, bilingual `vi-VN` & `en-US` | Highlights visual botanical signs clearly across common laptops/tablets while meeting WCAG AA and weak-GPU budgets | Batch 5 & Gate 0 v1.1 |
| Won't-Have | Multiplayer features: visiting other players' gardens, seed trading, chat, or leaderboards | Keeps MVP focused on single-player learning and avoids child-safety moderation overhead | Batch 1, 5 |
| Won't-Have | Web UI User-Management CRM screen for browsing player accounts or toggling roles in-browser | Operator CLI (`pnpm admin:*`) with immutable `AuditLog` satisfies rare role/support-erasure ops with smaller attack surface | Gate 0 v1.1 (Ponytail) |
| Won't-Have | Monetization: in-app purchases, subscriptions, virtual currency store, or paywalled plants/spaces | Product is free educational/community software for MVP | Stakeholder interview (Batch 2, 5) |
| Won't-Have | Native iOS or Android mobile applications | MVP delivers via web browser (Desktop-first + responsive mobile web) | Stakeholder interview (Batch 5) |
| Won't-Have | Real-world plant camera AI identification or physical IoT soil/moisture sensor integrations | Out of scope for pure web simulation MVP | Stakeholder interview (Batch 5) |
| Non-Goal | Arcade/idle clicker farming mechanics that contradict real botanical principles | Core product identity is teaching authentic plant care | Initial product vision & Batch 1 |

## 5. Personas & Core User Journeys

### Personas

| Persona | Primary Goal | Context & Constraints |
| --- | --- | --- |
| Everyday Beginner Learner (Youth / Adult) | Learn how to keep common vegetables, flowers, and houseplants alive through safe trial-and-error | Uses desktop laptop primarily (occasionally tablet/mobile); needs clear Vietnamese/English explanations and visual cues |
| Young Learner / Family Player (Child `< 16` with Parent/Guardian Consent) | Explore planting in realistic spaces and understand why plants need balanced water, light, and care | Registers via Parent/Guardian email + explicit guardian consent (`NĐ 13/2023/NĐ-CP` & COPPA); requires minimal PII, clear visual cues, and gentle recovery from plant death |
| Botanical Content Admin (`Admin`) | Author, verify, and publish accurate `PlantSpecies`, `AlmanacEntry`, and `CareScenario` records | Uses desktop browser; requires structured validation, preview/publish workflow, and auditable change history |

### Core User Journeys

```mermaid
flowchart TD
  Start["Learner opens GreenSpace 3D (/)"] --> Auth["Attest Age / Guardian Consent & Sign In"]
  Auth --> Mode{"Choose Learning Surface"}
  Mode -- "Sandbox (/spaces)" --> Plant["Select or create GrowingSpace (<=8) & plant species (<=16)"]
  Mode -- "Guided Scenario (/scenarios)" --> Scenario["Launch isolated ScenarioAttempt GrowingSpace"]
  Plant --> Care["Monitor 5-factor HUD + static pH & apply care / Fast-Forward"]
  Scenario --> Care
  Care --> Health{"Command-Batch Replay Outcome"}
  Health -- "Mature / Scenario Win" --> Reward["Unlock Botanical Almanac + Mastery Badge (keep or harvest)"]
  Health -- "Stressed / Wilting / Dead" --> Diag["Inspect StressEpisode Diagnosis Report (cause + rescue tip)"]
  Diag -- "Rescue or Replant" --> Care
  Reward --> Done["Learner applies knowledge across spaces and species"]
```

## 6. Capability / Epic Map

| EPIC-NN | Outcome | Persona | KPI | MoSCoW |
| --- | --- | --- | --- | --- |
| `EPIC-01` | Secure Email/Google authentication (same-origin BFF + DB sessions + CSRF guard), public `/privacy` & `/terms`, `< 16` Parental Consent Gate, RBAC (`Player`/`Admin`), minimal PII, and 14-day grace / 30-day hard-delete erasure | Beginner, Family, Admin | `OBJ-004` | Must |
| `EPIC-02` | Multi-space personal garden hub (`<= 8` active sandbox spaces, `<= 16` plants/space) allowing players to create, persist, archive/reset, and switch across all 4 growing environments | Beginner, Family | `OBJ-002` | Must |
| `EPIC-03` | Shared pure TypeScript deterministic botanical simulation engine (integer basis points `0..10000`, 5 care factors + static soil `pH`, microclimate/weather, session-active clock + Web Worker Fast-Forward) with backend Command-Batch Replay verification | Beginner, Family | `OBJ-001`, `OBJ-002` | Must |
| `EPIC-04` | Localized episode-scoped Diagnosis Reports (`outcome` tracking) on plant stress/death plus unlockable Botanical Almanac and Mastery Badges | Beginner, Family | `OBJ-001`, `OBJ-003` | Must |
| `EPIC-05` | Guided Care Scenarios (`allowed_species_ids[]` rescue & plant-matching challenges in dedicated scenario spaces) alongside Free Sandbox mode | Beginner, Family | `OBJ-001`, `OBJ-003` | Must |
| `EPIC-06` | Admin Botanical Content Studio (CRUD + publish/archive + anonymized KPI metrics) & audited CLI role/erasure tools (`pnpm admin:*`) with FK-free immutable audit trail | Admin | `OBJ-001`, `OBJ-004` | Must |
| `EPIC-07` | Semi-realistic botanical 3D renderer (R3F/Three.js), synchronized DOM slot a11y, data-rich telemetry HUD across all 3 responsive bands, bilingual `vi-VN`/`en-US` UI, WCAG AA, and device-local (`localStorage`) quality / 2D fallback | Beginner, Family | `OBJ-004` | Must |

## 7. Project Assumptions & Risk Register

### Assumptions (`ASM-PROJ-###`)

| ID | Statement | Impact if Wrong | Owner | Status |
| --- | --- | --- | --- | --- |
| `ASM-PROJ-001` | Initial beta KPI targets (`>= 50%` mature completion, `>= 60%` diagnosis recovery, `>= 50%` `>=2`-space adoption, `>= 40%` scenario completion) serve as Gate 0 baseline thresholds and may be recalibrated after first beta cohort | Analytics dashboards use confirmed v1.1 thresholds during MVP beta | Project Owner | `confirmed` (locked in Gate 0 v1.1) |
| `ASM-PROJ-002` | Backend HTTP framework is locked to `Fastify 5` and database ORM to `Drizzle ORM` on PostgreSQL 16+ (`ADR-001`) | Adapter structure and Zod contract bindings follow Fastify + Drizzle | Project Owner | `confirmed` (locked in Gate 0 v1.1) |
| `ASM-PROJ-003` | Exact MVP roster of 6–8 plant species (covering leafy greens, fruiting/root crops, flowers, succulents) and agronomic basis-point parameter curves will be authored with horticultural references during `EPIC-03` / `EPIC-06` baselines | Affects 3D asset production list and simulation balancing | Project Owner / Botanical SME | `open` (non-blocking for Gate 0; lock before asset/catalog seed) |
| `ASM-PROJ-004` | Minimal PII (`email` + `display_name`), public `/privacy` & `/terms`, `< 16` Parental Consent Gate (Vietnam Decree `13/2023/NĐ-CP` Art. 20 & COPPA/GDPR-K), zero social/chat surfaces, and 14-day grace / 30-day hard-delete satisfy MVP all-ages privacy posture; external legal counsel sign-off occurs before public marketing promotion | Regional promotional campaigns targeting minors could require supplementary verifiable guardian checks | Project Owner | `open` (non-blocking for dev; required before public promotion) |
| `ASM-PROJ-005` | Specific cloud hosting vendors for Next.js web/BFF, Fastify container API, and managed PostgreSQL 16+ will be confirmed during `/command-devops` | IaC and deployment workflows wait on final vendor choice | Project Owner | `open` (non-blocking for Gate 0; lock at `/command-devops`) |

### Risk Register (`RISK-PROJ-###`)

| ID | Risk Description | Likelihood / Impact | Mitigation / Contingency | Owner |
| --- | --- | --- | --- | --- |
| `RISK-PROJ-001` | Semi-realistic 3D botanical meshes/textures and shader cues may cause low FPS or slow loads (> 4s) on mid-range laptops or mobile browsers | High / High | Enforce glTF/Draco/KTX2 asset budgets, instanced foliage, LOD levels, user-selectable graphics tiers, and a 2D-fallback workspace (`EPIC-07`) | Engineering |
| `RISK-PROJ-002` | Inaccurate plant care formulas or diagnostic advice could teach incorrect real-world horticulture | Medium / High | Externalize species parameters into Admin-reviewed data tables with botanical source citations; unit-test boundary conditions (`EPIC-03`, `EPIC-06`) | Botanical SME / Owner |
| `RISK-PROJ-003` | Client-side deterministic simulation saves could desync or be tampered with on server persistence | Low / Medium | Share pure TypeScript `sim-engine` using integer basis points (`0..10000`) and persisted `rng_state`; server executes full Command-Batch Replay with optimistic locking (`ERR_SIM_001`/`002`) | Engineering |
| `RISK-PROJ-004` | Mandatory login for an all-ages audience increases child-privacy compliance sensitivity | Low / High | Enforce `< 16` Parental Consent Gate (`NĐ 13/2023/NĐ-CP` Art. 20 & COPPA), public `/privacy` & `/terms`, PII minimization (`BR-GLOBAL-009`), 14d grace / `<= 30d` hard-delete, and pre-launch legal review (`ASM-PROJ-004`) | Project Owner |
| `RISK-PROJ-005` | MVP scope spans 4 distinct 3D environments, 4 learning loops, and bilingual content, risking delivery drag | High / Medium | Build shared modular 3D environment props and simulation core first; sequence delivery strictly via sharded backlog layers and vertical slices | Project Owner / Engineering |

## 8. Conditional Audience Exports

Confirmed by Project Owner (2026-12-31, Batch 5): standalone `docs/exports/BRD.md` and `docs/exports/PRD.md` are **not required** for MVP. `docs/foundation/01-product-foundation.md` serves as the sole authoritative product foundation.
