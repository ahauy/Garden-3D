---
project: "GreenSpace 3D"
status: "SIGNED-OFF v1.1"
updated: "2026-12-31"
evidence_sources:
  - "docs/foundation/01-product-foundation.md"
  - "Phase 0 Stakeholder Elicitation (2026-12-31, Batches 2-3)"
  - "Gate 0 v1.1 Adversarial Audit & Hardening Elicitation (2026-12-31, Batches 1-3)"
  - "CONTEXT.md"
---

# 02 — Domain Model, Data Dictionary & Security/Privacy Baseline

> Target path: `docs/foundation/02-domain-and-data.md`.
> Owns project-wide actors, RBAC, conceptual entities, state lifecycles, data
> sensitivity/retention rules, audit triggers, and global business rules.
> Canonical terms are synchronized inline with root `CONTEXT.md`.

## 1. Global Actors & RBAC Matrix

| Role | Domain / Resource | Create | Read | Update | Delete | Scope / Ownership |
| --- | --- | --- | --- | --- | --- | --- |
| `Guest` (Unauthenticated) | Public Landing (`/`), Legal (`/privacy`, `/terms`), Auth (`/api/auth/*`) & Health (`/api/v1/health`) | No | Public routes only | No | No | Public only; zero gameplay or save access (`BR-GLOBAL-001`) |
| `Player` (`Active`) | `User` (own account & locale) | Via Auth sign-up + Parental Consent Gate | Yes (own profile) | Own `display_name` & `locale` (`Graphics Quality` lives per-device in `localStorage`) | Request erasure (`Active -> PendingErasure`, 14-day grace, `<= 30d` purge) | Own record only |
| `Player` (`PendingErasure`) | Account Recovery Gate (`SCR-010`) | No | Own `PendingErasure` status & deadline only | Cancel erasure (`POST /api/v1/me/erasure-cancel` within 14d grace window) | No (purge job completes automatically) | Gameplay/catalog blocked with `403 ERR_AUTH_004` (`BR-GLOBAL-001`) |
| `Player` (`Active`) | `GrowingSpace` (`<= 8` active sandbox) & `PlantInstance` (`<= 16` per space) | Yes (within quota across all 4 `SpaceEnvironmentType`s) | Yes | Yes (Command-Batch care, pause/clock, Fast-Forward, harvest/replant) | Yes (`soft-archive` or `reset` space; clear/replant slot) | Own records only (`BR-GLOBAL-002`, `BR-GLOBAL-003`) |
| `Player` (`Active`) | `DiagnosisReport`, `AlmanacProgress`, `MasteryBadge`, `ScenarioAttempt` | System-generated via server-verified gameplay | Yes | Transition own `ScenarioAttempt` via scenario commands only | Hard-deleted on account purge | Own records only (`BR-GLOBAL-002`) |
| `Player` (`Active`) | `PlantSpecies`, `SpaceTemplate`, `AlmanacEntry`, `CareScenario` | No | `Published` for browsing/new planting + `Archived` if referenced by player's existing `PlantInstance`/`GrowingSpace` | No | No | Global catalog (`Draft` strictly hidden; `BR-GLOBAL-008`) |
| `Admin` | `PlantSpecies`, `SpaceTemplate`, `AlmanacEntry`, `CareScenario` | Yes | All (`Draft` / `Published` / `Archived`) | Yes (`Published -> Draft` blocked once referenced) | `Archive` only (soft-delete preserves existing saves) | Global catalog (`BR-GLOBAL-008`) |
| `Admin` | Anonymized Learning Metrics (`GET /api/v1/admin/metrics` on `SCR-008`) | No | Aggregated non-PII KPI counts/rates only | No | No | Zero Web UI access to individual player saves or player PII |
| `Admin` | `AuditLog` (`SCR-009`) | System append-only | Yes (masked/pseudonymized) | No (`REVOKE UPDATE`) | No (`REVOKE DELETE`) | Global governance (`BR-GLOBAL-010`) |
| `Operator CLI` (`pnpm admin:*`) | Admin Bootstrap, `User.role` & Support-Triggered Erasure | Initial `Admin` seed | Target account lookup by email (CLI only) | `pnpm admin:grant-role` / `pnpm admin:revoke-role` (writes `AuditLog`) | `pnpm admin:request-erasure` (sets `PendingErasure` + writes `AuditLog`) | Server operator shell only; zero Web CRM surface in MVP |

## 2. Core Conceptual ERD

> `AUDIT_LOG` intentionally holds **zero database foreign key** to `USER`: it records write-time HMAC-SHA256 pseudonyms (`actor_ref`, `entity_ref`) so `REVOKE UPDATE, DELETE ON audit_logs` and hard-delete `DELETE FROM users` never deadlock.

```mermaid
erDiagram
  USER ||--o{ AUTH_SESSION : "authenticates"
  USER ||--o{ GROWING_SPACE : "owns"
  USER ||--o{ ALMANAC_PROGRESS : "unlocks"
  USER ||--o{ MASTERY_BADGE : "earns"
  USER ||--o{ SCENARIO_ATTEMPT : "plays"
  SPACE_TEMPLATE ||--o{ GROWING_SPACE : "configures_microclimate"
  GROWING_SPACE ||--o{ PLANT_INSTANCE : "hosts"
  GROWING_SPACE ||--o| SCENARIO_ATTEMPT : "stages_attempt"
  PLANT_SPECIES ||--o{ PLANT_INSTANCE : "defines_agronomy"
  PLANT_SPECIES ||--o{ ALMANAC_ENTRY : "documents"
  PLANT_SPECIES }o--o{ CARE_SCENARIO : "allowed_in"
  SPACE_TEMPLATE ||--o{ CARE_SCENARIO : "staged_in"
  PLANT_INSTANCE ||--o{ DIAGNOSIS_REPORT : "generates_episode"
  CARE_SCENARIO ||--o{ SCENARIO_ATTEMPT : "instantiates"

  USER {
    uuid id PK
    string email UK "PII"
    string display_name "PII"
    string role "player | admin"
    string locale "vi-VN | en-US"
    string age_gate_mode "self_16_plus | guardian_consented"
    timestamp guardian_consent_at
    string status "active | pending_erasure"
    timestamp deletion_requested_at
    timestamp purge_after_at
    timestamp created_at
  }

  AUTH_SESSION {
    uuid id PK
    uuid user_id FK
    string session_token_hash UK "Secret"
    timestamp expires_at
    timestamp created_at
  }

  SPACE_TEMPLATE {
    uuid id PK
    string slug UK
    string environment_type "mini_rooftop | balcony | open_plot | greenhouse"
    int max_plant_slots "1..16"
    jsonb i18n_content
    jsonb microclimate_defaults
    string status "draft | published | archived"
  }

  GROWING_SPACE {
    uuid id PK
    uuid user_id FK
    uuid space_template_id FK
    string custom_name
    string mode "sandbox | scenario"
    string status "active | archived"
    bigint sim_clock_minutes
    bigint rng_state
    jsonb weather_state
    int version
    timestamp updated_at
  }

  PLANT_SPECIES {
    uuid id PK
    string slug UK
    string category "leafy | fruiting_root | flower | succulent"
    jsonb i18n_content
    jsonb care_thresholds
    string status "draft | published | archived"
  }

  PLANT_INSTANCE {
    uuid id PK
    uuid growing_space_id FK
    uuid plant_species_id FK
    string growth_stage "seed | sprout | vegetative | flowering_fruiting | mature"
    string health_state "healthy | stressed | wilting | dead"
    string soil_type "derives static pH"
    int vitality_bp "0..10000"
    int moisture_bp "0..10000"
    int light_bp "0..10000"
    int nutrient_bp "0..10000"
    int pest_bp "0..10000"
    int stress_ticks
    int stage_ticks
    boolean mature_unlocked
    jsonb position_3d
    timestamp updated_at
  }

  DIAGNOSIS_REPORT {
    uuid id PK
    uuid plant_instance_id FK
    string primary_cause "overwater | underwater | low_light | sunburn | poor_soil | nutrient_deficit | nutrient_burn | pest_infestation | thermal_stress"
    string severity_peak "stressed | wilting | dead"
    string outcome "open | recovered | died | replanted"
    bigint opened_sim_minute
    bigint resolved_sim_minute
    jsonb factor_snapshot
    jsonb i18n_guidance
    timestamp created_at
    timestamp resolved_at
  }

  ALMANAC_ENTRY {
    uuid id PK
    uuid plant_species_id FK
    string unlock_stage
    jsonb i18n_content
    string status "draft | published | archived"
  }

  ALMANAC_PROGRESS {
    uuid id PK
    uuid user_id FK
    uuid almanac_entry_id FK
    timestamp unlocked_at
  }

  MASTERY_BADGE {
    uuid id PK
    uuid user_id FK
    string badge_code
    timestamp earned_at
  }

  CARE_SCENARIO {
    uuid id PK
    string slug UK
    uuid space_template_id FK
    jsonb allowed_species_ids "uuid array (>=1)"
    jsonb initial_state
    jsonb win_conditions
    jsonb i18n_content
    string status "draft | published | archived"
  }

  SCENARIO_ATTEMPT {
    uuid id PK
    uuid user_id FK
    uuid care_scenario_id FK
    uuid growing_space_id FK
    string status "in_progress | completed | failed | abandoned"
    timestamp started_at
    timestamp completed_at
  }

  AUDIT_LOG {
    uuid id PK
    string actor_ref "HMAC-SHA256 pseudonym"
    string actor_role "player | admin | system_cli"
    string entity_type
    string entity_ref "UUID or HMAC pseudonym"
    string action
    jsonb masked_diff
    string correlation_id
    timestamp created_at
  }
```

## 3. Core Entity Lifecycles

### `PlantInstance` Health & Stress-Episode Lifecycle

```mermaid
stateDiagram-v2
  [*] --> Healthy : plant_seeded [valid slot & known soil_type enum]
  Healthy --> Healthy : sim_tick [all 5 factors + microclimate in optimal band]
  Healthy --> Stressed : sim_tick [>= 1 factor outside optimal band; opens StressEpisode]
  Stressed --> Healthy : care_action_applied [factors restored; closes StressEpisode as recovered]
  Stressed --> Wilting : sim_tick [stress_ticks > species tolerance; upgrades severity_peak]
  Wilting --> Stressed : rescue_action_applied [primary cause corrected before vitality_bp == 0]
  Wilting --> Dead : sim_tick [vitality_bp == 0; closes StressEpisode as died]
  Healthy --> [*] : harvest_mature_or_clear [mature_unlocked & badges preserved]
  Dead --> [*] : replant_or_clear [closes open report as replanted]
```

> **Episode Deduplication (`BR-GLOBAL-006`):** Entering `Stressed` opens one `DiagnosisReport` (`outcome = 'open'`) per active `primary_cause`. Escalating `Stressed -> Wilting -> Dead` under the same cause updates `severity_peak` (and sets `outcome = 'died'` on `Dead`) instead of spamming duplicate rows during `Fast-Forward`.

### `PlantInstance` Botanical Growth-Stage Lifecycle

```mermaid
stateDiagram-v2
  [*] --> Seed : plant_seeded [stage_ticks = 0]
  Seed --> Sprout : sim_tick [health_state == healthy & stage_ticks >= sprout_threshold]
  Sprout --> Vegetative : sim_tick [health_state == healthy & stage_ticks >= vegetative_threshold]
  Vegetative --> FloweringFruiting : sim_tick [health_state == healthy & stage_ticks >= flowering_threshold]
  FloweringFruiting --> Mature : sim_tick [health_state == healthy & stage_ticks >= mature_threshold]
  Mature --> Mature : sim_tick [mature_unlocked = true; remains living ornamental plant while cared for]
  Mature --> [*] : harvested_or_replanted [slot freed; AlmanacProgress & MasteryBadge retained]
```

> Growth `stage_ticks` pause while `health_state` is `Stressed` or `Wilting`, and cease permanently if `Dead`. Reaching `Mature` sets `mature_unlocked = true` and triggers idempotent `AlmanacProgress` / `MasteryBadge` evaluation (`BR-GLOBAL-007`).

### `PlantSpecies` / `SpaceTemplate` / `CareScenario` / `AlmanacEntry` Catalog Lifecycle

```mermaid
stateDiagram-v2
  [*] --> Draft : admin_created [actor is Admin]
  Draft --> Published : admin_published [required vi-VN/en-US copy & thresholds valid]
  Published --> Draft : admin_unpublished [zero PlantInstance, GrowingSpace, or CareScenario references]
  Published --> Archived : admin_archived [hidden from new pickers; existing saves stay readable]
  Archived --> Published : admin_restored [bilingual & schema validation passes]
```

### `User` Account & 14-Day Grace / 30-Day Erasure Lifecycle

```mermaid
stateDiagram-v2
  [*] --> Active : auth_verified [age_gate_mode == self_16_plus or guardian_consented]
  Active --> PendingErasure : deletion_requested [sets purge_after_at = now + 14d; revokes other sessions]
  PendingErasure --> Active : erasure_cancelled [within 14-day grace window via SCR-010]
  PendingErasure --> [*] : hard_delete_purged [at >= 14d and <= 30d; physical DELETE of User & cascades]
```

## 4. Core Data Dictionary & Sensitivity Classification

| Entity.Field | Type / Constraint | Classification | Encryption & Log-Masking Rule | Retention & Soft-vs-Hard Delete |
| --- | --- | --- | --- | --- |
| `User.id` | `UUID, PK, immutable` | `Internal` | Never written raw into `AuditLog` (HMAC-hashed into `actor_ref`/`entity_ref`) | Hard-deleted with `User` row within `<= 30 days` of deletion request |
| `User.email` | `string(254), unique, lowercased` (learner `>= 16` or Parent/Guardian email for `< 16`) | `PII` | TLS 1.2+ in transit, encrypted at rest (DB KMS); mask in all logs (`u***@domain`) | Hard-deleted after `14-day` grace window and within `<= 30 calendar days` (`BR-GLOBAL-009`) |
| `User.display_name` | `string(64), sanitized, non-email` | `PII` | TLS in transit, encrypted at rest; omit or mask in error/access logs | Hard-deleted within `<= 30 calendar days` (`BR-GLOBAL-009`) |
| `User.age_gate_mode`, `guardian_consent_at` | `enum('self_16_plus','guardian_consented')`, `timestamptz nullable` (zero DOB collected) | `Internal` | TLS in transit, encrypted at rest | Hard-deleted with `User` row on account purge |
| `AuthSession.session_token_hash` & OAuth tokens | SHA-256 session token hash + encrypted Auth.js OAuth account tokens | `Secret` | Never logged, never returned in JSON payloads; `HttpOnly; Secure; SameSite=Lax` cookie | Deleted immediately on logout, role change, erasure request, or expiry |
| `GrowingSpace.*` & `PlantInstance.*` | Relational columns (`sim_clock_minutes`, `rng_state`, integer `*_bp` `0..10000`, `version`) + bounded `jsonb` | `Internal` | TLS in transit; no PII permitted in `custom_name` | Soft-archivable/resettable by player; hard-deleted (`ON DELETE CASCADE`) on account purge |
| `DiagnosisReport.*`, `AlmanacProgress.*`, `MasteryBadge.*`, `ScenarioAttempt.*` | Relational records linked via `ON DELETE CASCADE` to `User` / `GrowingSpace` / `PlantInstance` | `Internal` | Zero PII fields; aggregated counts/rates feed anonymized `GET /api/v1/admin/metrics` | Hard-deleted (`ON DELETE CASCADE`) on account purge within `<= 30 days` |
| `PlantSpecies.*`, `SpaceTemplate.*`, `AlmanacEntry.*`, `CareScenario.*` | Catalog tables with `slug UK` and validated `vi-VN` & `en-US` `jsonb` | `Public` (`Published`) / `Internal` (`Draft`, `Archived`) | No masking required | Soft-delete (`Archived`) only (`ON DELETE RESTRICT` against active saves; `BR-GLOBAL-008`) |
| `AuditLog.*` | Standalone append-only table (`actor_ref`, `actor_role`, `entity_type`, `entity_ref`, `action`, `masked_diff`, `correlation_id`, `created_at`) | `Internal` | Write-time HMAC-SHA256 (`AUDIT_HMAC_SECRET`) on user IDs; zero PII or secrets in `masked_diff` | Immutable (`REVOKE UPDATE, DELETE`); retained `>= 1 year` without blocking `DELETE FROM users` |

Never store plaintext credentials, session tokens, or unmasked email addresses in application logs, Sentry breadcrumbs, error payloads, or analytics. Device graphics preference (`High` / `Balanced` / `Low` / `2D Fallback`) is stored exclusively in browser `localStorage` per device (zero PII, zero cross-device GPU mismatch).

## 5. Immutable Audit Trail Triggers

| Event / Action | Trigger Condition | Recorded Fields | Storage & Tamper-Resistance Rule |
| --- | --- | --- | --- |
| `CatalogEntityMutated` (`PlantSpecies`, `SpaceTemplate`, `AlmanacEntry`, `CareScenario`) | Admin creates, updates, publishes, unpublishes, or archives catalog record (success or `403`/`409` denial) | `id, actor_ref, actor_role, entity_type, entity_ref (catalog UUID), action, masked_diff, correlation_id, created_at` | Append-only `audit_logs` in same DB transaction; DB app role has `INSERT, SELECT` only (`REVOKE UPDATE, DELETE`) |
| `UserRoleChanged` | Operator CLI (`pnpm admin:grant-role` / `revoke-role`) mutates `User.role` and revokes active sessions | `id, actor_ref ('cli:<operator>'), actor_role='system_cli', entity_type='User', entity_ref (HMAC user ID), action, masked_diff, correlation_id, created_at` | Append-only `audit_logs` in same DB transaction |
| `AccountErasureLifecycle` | Deletion requested (self-service or `pnpm admin:request-erasure`), cancelled within 14-day grace window, or hard-delete purge completed (`<= 30d`) | `id, actor_ref (HMAC), actor_role, entity_type='User', entity_ref (HMAC user ID), action, masked_diff (timestamps only, zero PII), correlation_id, created_at` | Append-only `audit_logs`; write-time HMAC requires zero post-purge `UPDATE` |
| `AuthorizationDenied` | Any `403 Forbidden` attempt against Admin endpoints, `PendingErasure` gameplay lock, CSRF failure, or cross-user resource access | `id, actor_ref (HMAC or 'anon'), actor_role, entity_type, entity_ref, action, masked_diff (route & error code), correlation_id, created_at` | Append-only `audit_logs` + OTel security counter |

## 6. Global Business Rules (`BR-GLOBAL-###`)

| ID | Rule Statement | Enforced At | Evidence / ASM |
| --- | --- | --- | --- |
| `BR-GLOBAL-001` | Every gameplay, space, almanac, scenario, and admin route requires a valid DB-backed session (`Email` or `Google OAuth`); unauthenticated users may access **only** `/`, `/privacy`, `/terms`, `/api/auth/*`, and `/api/v1/health`. Accounts in `pending_erasure` receive `403 ERR_AUTH_004` everywhere except `/account/recovery` (`SCR-010`), `GET /api/v1/me`, `POST /api/v1/me/erasure-cancel`, and sign-out. | Next.js BFF route guards & Fastify session middleware | Batch 2 & Gate 0 v1.1 |
| `BR-GLOBAL-002` | A `Player` may read, update, or delete only resources where `user_id === session.user.id`; cross-user access MUST return `403` (`ERR_AUTH_003`) or `404` (`ERR_SPACE_001`) without leaking resource existence. | Fastify authorization guard & Drizzle scoped queries | Batch 1, 2 |
| `BR-GLOBAL-003` | Every `Player` may own up to **`8` active sandbox `GrowingSpace`s** across the 4 `SpaceEnvironmentType` contexts (`mini_rooftop`, `balcony`, `open_plot`, `greenhouse`), with up to **`16` active `PlantInstance`s per space** (isolated `ScenarioAttempt` spaces do not consume the 8-space sandbox cap). Exceeding space or slot quotas returns `422 ERR_SPACE_002`. | Domain service & DB check/count constraints | Batch 1, 3 & Gate 0 v1.1 |
| `BR-GLOBAL-004` | Every simulation tick for a `PlantInstance` MUST evaluate all 5 care factors in integer basis points (`0..10000`: `moisture_bp`, `light_bp`, `nutrient_bp`, `pest_bp`, plus `soil_type` which derives static read-only `pH`) modulated by its host `GrowingSpace` `Microclimate` (`temperature`, `humidity`, `weather_exposure`). Planting a species into a suboptimal agronomic `soil_type` is **allowed** so learners experience `poor_soil` stress (`ERR_SPACE_002` rejects only unknown `soil_type` enums or invalid slot coordinates). | Shared pure TS `packages/sim-engine` | Batch 1, 3 & Gate 0 v1.1 |
| `BR-GLOBAL-005` | Each `GrowingSpace` runs a **session-active clock** (`sim_clock_minutes` advances **only** while that space is open and unpaused at `1 real second = 10 sim minutes`, or via `Fast-Forward` steps of `+6h` / `+24h` capped at `<= 10,080 sim minutes` = `7 sim days` per sync batch; offline and background spaces remain paused). Client and server MUST execute the identical integer basis-point `sim-engine` reducer via **Command-Batch Replay** (`{ expected_version, commands[] }`) over persisted `rng_state`. | Shared `packages/sim-engine` (Web Worker + Fastify validator) | Batch 1, 4 & Gate 0 v1.1 |
| `BR-GLOBAL-006` | Entering `Stressed` opens one localized (`vi-VN` & `en-US`) episode-scoped `DiagnosisReport` (`outcome = 'open'`) per active `primary_cause`. Escalation into `Wilting` or `Dead` under the same cause updates `severity_peak` (and sets `outcome = 'died'`, `resolved_at` on `Dead`) without creating duplicate rows; restoring `Healthy` sets `outcome = 'recovered'` + `resolved_at`, and clearing/replanting sets `outcome = 'replanted'` + `resolved_at`. | Shared `sim-engine` & Drizzle persistence | Batch 3 & Gate 0 v1.1 |
| `BR-GLOBAL-007` | Reaching `growth_stage = 'mature'` (`mature_unlocked = true`) or completing a `CareScenario` unlocks the corresponding `AlmanacEntry` and `MasteryBadge` idempotently (DB unique constraints on `(user_id, almanac_entry_id)` and `(user_id, badge_code)`). `Mature` plants remain living in the space until harvested/replanted or dead; harvesting/replanting never revokes unlocked badges or almanac entries. | Domain service & DB unique constraints | Batch 3 & Gate 0 v1.1 |
| `BR-GLOBAL-008` | Only `Admin` actors may mutate catalog entities (`PlantSpecies`, `SpaceTemplate`, `AlmanacEntry`, `CareScenario`). `Archived` items are hidden from new planting/scenario pickers while remaining readable by existing player `PlantInstance`/`GrowingSpace` references. Transitioning `Published -> Draft` is rejected (`409 ERR_CATALOG_002`) whenever any `PlantInstance`, `GrowingSpace`, or `CareScenario` references that record. | Admin RBAC guard & Drizzle reference check | Batch 2 & Gate 0 v1.1 |
| `BR-GLOBAL-009` | Registration collects only `email` and `display_name` (zero DOB, phone, address, or user media) and enforces the **Parental Consent Gate** (`>= 16` self-registration; `< 16` Parent/Guardian email + explicit guardian consent checkbox per Vietnam Decree `13/2023/NĐ-CP` Art. 20 & COPPA). Verified deletion enters a **14-day `PendingErasure` grace window** (`purge_after_at = now + 14d`) and MUST hard-delete all player PII and cascades within **`<= 30 calendar days`**. | Auth DTO validation, session guard & scheduled purge job | Batch 3 & Gate 0 v1.1; `ASM-PROJ-004` |
| `BR-GLOBAL-010` | Every Admin catalog mutation, Operator CLI (`pnpm admin:*`) role/erasure action, `403` authorization denial, and account erasure lifecycle transition MUST append an immutable `AuditLog` entry (`REVOKE UPDATE, DELETE ON audit_logs`) using write-time HMAC-SHA256 `actor_ref`/`entity_ref` pseudonyms with zero DB FK to `users.id`. | Backend transaction / CLI audit service & Postgres permissions | Batch 3 & Gate 0 v1.1 |
