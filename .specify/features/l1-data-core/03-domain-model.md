# 03 — Domain Model (Macro → Micro Delta): L1 Data Core

> Inherits macro domain baseline `docs/foundation/02-domain-and-data.md` (`SIGNED-OFF v1.1`) and `docs/foundation/03-architecture-and-contracts.md` (`SIGNED-OFF v1.1`). Specifies only the `L1` persistence, contract, and package-boundary delta.

## 1. AS-IS / TO-BE / GAP

| Dimension | AS-IS (Current Repo) | TO-BE (After `L1`) | GAP Delivered in `L1` |
| --- | --- | --- | --- |
| Workspace & TypeScript | Docs-only repository; no `package.json` or `tsconfig` | `pnpm` workspace (`apps/*`, `packages/*`) with strict Node 22 / TS 5.x `tsconfig.base.json` | Root manifests, strict compiler config, Vitest test runner wiring (`L1-T01`) |
| Shared Contracts | Markdown specification in `03-architecture-and-contracts.md` §3 | `@greenspace/contracts` exporting Zod envelopes, shared primitive schemas, and 13 `ERR_<DOMAIN>_###` codes + HTTP status map | Compile-time & runtime Zod contract package (`L1-T01`) |
| Simulation Boundary | `ADR-002` decision only | `@greenspace/sim-engine` pure TS package skeleton with zero runtime deps and basis-point constants/guards | Enforced zero-dependency package boundary (`L1-T01`) |
| Database Schema | Conceptual Mermaid ERD in `02-domain-and-data.md` §2 | Drizzle PostgreSQL 16 schema & SQL migrations for all 13 tables with `CHECK`, `UNIQUE`, `CASCADE`, and `RESTRICT` invariants | `apps/api` Drizzle schema + generated SQL migrations (`L1-T02`, `L1-T03`) |
| Audit Immutability | `BR-GLOBAL-010` & `ADR-003` policy | FK-free `audit_logs`, runtime DB role `REVOKE UPDATE, DELETE, TRUNCATE`, and `AUDIT_HMAC_SECRET` helper | SQL permission migration + write-time HMAC helper & integration test (`L1-T03`) |

## 2. Database & Package RBAC Matrix (`L1` Scope)

| Actor / Principal | Resource | Permitted Operations | Denied Operations | Enforcement Mechanism |
| --- | --- | --- | --- | --- |
| `DB Migrator / Owner` | All 13 tables, enums, indexes, roles | DDL (`CREATE`, `ALTER`, `GRANT`, `REVOKE`) | N/A (migration execution only) | Drizzle migration runner connection |
| `DB Runtime Role` (`greenspace_app`, `NOSUPERUSER NOBYPASSRLS`) | 12 domain & session tables (`users` .. `scenario_attempts`) | `SELECT`, `INSERT`, `UPDATE`, `DELETE` (subject to FK `RESTRICT` / `CASCADE`) | DDL mutations | PostgreSQL `GRANT` / role privileges |
| `DB Runtime Role` (`greenspace_app`) | `audit_logs` | `SELECT`, `INSERT` | `UPDATE`, `DELETE`, `TRUNCATE` (`SQLSTATE 42501`) | Explicit SQL `REVOKE UPDATE, DELETE, TRUNCATE ON audit_logs` |

## 3. Entity Lifecycles & Package State Invariants

All 4 domain state machines (`PlantInstance` Health/StressEpisode, Botanical Growth-Stage, Catalog `Draft/Published/Archived`, and `User` `Active/PendingErasure`) are inherited unchanged from `docs/foundation/02-domain-and-data.md` §3. `L1` enforces their state sets via PostgreSQL `pgEnum` / `CHECK` constraints and Drizzle TypeScript literal unions.

```mermaid
stateDiagram-v2
  [*] --> Uninitialized : greenfield_repo
  Uninitialized --> SchemaMigrated : drizzle_migrate [13 tables + CHECK/UK/FK created]
  SchemaMigrated --> AuditHardened : role_permissions_applied [REVOKE UPDATE, DELETE, TRUNCATE ON audit_logs]
  AuditHardened --> AuditHardened : insert_audit_log [valid HMAC actor_ref/entity_ref]
  AuditHardened --> AuditHardened : hard_delete_user [cascades 12-table user graph; audit_logs preserved]
```

## 4. Layer Business Rules (`BR-L1-###`)

| ID | Rule | Inherits / Cites |
| --- | --- | --- |
| `BR-L1-001` | `@greenspace/contracts` MUST validate standard success (`{ data, meta: { request_id, next_cursor } }`) and error (`{ error: { code, message, details, request_id } }`) envelopes and export all 13 `ERR_<DOMAIN>_###` codes mapped to their exact HTTP statuses (`400`, `401`, `403`, `404`, `409`, `422`, `429`, `503`). | `03-architecture-and-contracts.md` §3, `ADR-001` |
| `BR-L1-002` | `@greenspace/sim-engine` MUST maintain zero runtime dependencies in `package.json` and zero imports from `react`, `three`, `@react-three/*`, `next`, `fastify`, `drizzle-orm`, DOM globals, or `Math.random()`. | `03-architecture-and-contracts.md` §2, `ADR-002` |
| `BR-L1-003` | All 5 plant basis-point metrics (`vitality_bp`, `moisture_bp`, `light_bp`, `nutrient_bp`, `pest_bp`) on `plant_instances` MUST be stored as PostgreSQL `integer` constrained by `CHECK (col BETWEEN 0 AND 10000)`, and `stress_ticks`, `stage_ticks`, `growing_spaces.sim_clock_minutes`, `growing_spaces.version` (`>= 1`), and `space_templates.max_plant_slots` (`1..16`) MUST enforce non-negative/range integer checks. | `BR-GLOBAL-003`, `BR-GLOBAL-004`, `ADR-002` |
| `BR-L1-004` | `space_templates` MUST enforce `UNIQUE (slug)` and MUST NOT place a unique constraint on `environment_type`, allowing multiple Admin templates per `SpaceEnvironmentType`. | `02-domain-and-data.md` §2, `CHANGELOG.md` v1.1 |
| `BR-L1-005` | `almanac_progress` MUST enforce `UNIQUE (user_id, almanac_entry_id)` and `mastery_badges` MUST enforce `UNIQUE (user_id, badge_code)` so reward unlocks are idempotent at the database boundary. | `BR-GLOBAL-007` |
| `BR-L1-006` | `users` MUST store only minimal identity/consent columns (`email` lowercased unique `varchar(254)`, `display_name` `varchar(64)`, `role`, `locale`, `age_gate_mode`, `guardian_consent_at`, `status`, `deletion_requested_at`, `purge_after_at`, `created_at` — zero DOB/phone/address) and enforce `CHECK (age_gate_mode = 'self_16_plus' OR guardian_consent_at IS NOT NULL)` plus `ON DELETE CASCADE` across all player-owned child tables (`auth_sessions`, `growing_spaces`, `plant_instances`, `diagnosis_reports`, `almanac_progress`, `mastery_badges`, `scenario_attempts`). | `BR-GLOBAL-009`, `ADR-003` |
| `BR-L1-007` | Catalog foreign keys referenced by gameplay or child catalog records (`growing_spaces.space_template_id`, `plant_instances.plant_species_id`, `almanac_entries.plant_species_id`, `almanac_progress.almanac_entry_id`, `care_scenarios.space_template_id`, `scenario_attempts.care_scenario_id`) MUST enforce `ON DELETE RESTRICT`, and `care_scenarios.allowed_species_ids` MUST enforce a non-empty JSON array (`jsonb_typeof = 'array'` and `jsonb_array_length >= 1`). | `BR-GLOBAL-008`, `02-domain-and-data.md` §2 & §4 |
| `BR-L1-008` | `audit_logs` MUST define zero foreign key to `users.id`, revoke `UPDATE`, `DELETE`, and `TRUNCATE` from `PUBLIC` and the runtime DB role (`greenspace_app`), and compute deterministic write-time `HMAC-SHA256` pseudonyms (`actor_ref`, `entity_ref`) using `AUDIT_HMAC_SECRET` (throwing a configuration error if `AUDIT_HMAC_SECRET` is missing or `< 32` characters). | `BR-GLOBAL-010`, `ADR-003` |

## 5. Relational ERD & Cascade Topology

Inherits the 13-entity Mermaid `erDiagram` in `docs/foundation/02-domain-and-data.md` §2 verbatim, locking the exact FK cascade topology:
- **`ON DELETE CASCADE` (Player Purge Tree)**: `users` → `{ auth_sessions, growing_spaces → { plant_instances → diagnosis_reports, scenario_attempts }, almanac_progress, mastery_badges, scenario_attempts }`.
- **`ON DELETE RESTRICT` (Catalog Preservation Guard)**: `space_templates` → `{ growing_spaces, care_scenarios }`; `plant_species` → `{ plant_instances, almanac_entries }`; `almanac_entries` → `almanac_progress`; `care_scenarios` → `scenario_attempts`.
- **`NO FK` (Immutable Audit Isolation)**: `audit_logs` stands completely independent of `users`.

## 6. Shared Language & ADRs

- All domain terms match `CONTEXT.md` (`GrowingSpace`, `SpaceEnvironmentType`, `Microclimate`, `Five Care Factors`, `Sim Engine`, `Command-Batch Replay`, `Stress Episode`, `Diagnosis Report`, `Botanical Almanac`, `Mastery Badge`, `Guided Care Scenario`, `Parental Consent Gate`).
- No new ADR required; `L1` directly implements `ADR-001`, `ADR-002`, and `ADR-003`.
