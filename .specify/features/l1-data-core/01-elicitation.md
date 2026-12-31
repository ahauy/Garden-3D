# 01 — Structured 6-Pillar Elicitation (Macro → Micro Delta): L1 Data Core

- **Feature Slug**: `l1-data-core`
- **Inherited Macro Baseline**: `docs/foundation/01-product-foundation.md`..`05-quality-and-gate0.md` (`SIGNED-OFF v1.1`), `adr/ADR-001..003` (`Accepted`), `CONTEXT.md`.
- **Shard Contract**: `docs/backlog/00-platform-layers/L1-data-core.md` (`L1-T01`, `L1-T02`, `L1-T03`).
- **Elicitation Policy**: Per `domain-baseline` Macro → Micro Delta inheritance, settled Gate 0 v1.1 rules are inherited directly without re-interviewing. Zero unresolved business gaps remain for `L1`.

## Pillar 1 — Business Value & Scope Boundary
- **Problem**: Downstream backend (`L2`), simulation (`US-SIM-01`), and infrastructure (`L4`) work cannot start until the monorepo TypeScript workspace, shared Zod response/error contracts, pure `sim-engine` boundary, and 13-entity PostgreSQL 16 schema exist and enforce Gate 0 data/privacy invariants.
- **Target Actors**: Engineering platform consumers (`apps/api`, `apps/web`, `packages/sim-engine`), DB Migration Role (`migrator`/owner), DB Runtime Role (`greenspace_app`), and future `Player` / `Admin` / `Operator CLI` persistence paths.
- **Success Metrics**: `pnpm typecheck` strict pass across all workspace packages; contract tests verifying standard envelopes and all 13 `ERR_<DOMAIN>_###` codes; integration tests against PostgreSQL 16 verifying all 13 tables, `0..10000` basis-point checks, uniqueness constraints, runtime `REVOKE UPDATE, DELETE ON audit_logs`, and FK-free `DELETE FROM users` coexistence (`OBJ-001..004`).

## Pillar 2 — RBAC & Access (Database & Package Boundary Delta)
- **Inherited Macro RBAC**: `docs/foundation/02-domain-and-data.md` §1 (`Guest`, `Player Active`, `Player PendingErasure`, `Admin`, `Operator CLI`). HTTP/session enforcement belongs to `L2` and `US-AUTH-01`.
- **L1 Database Role Split (`BR-GLOBAL-010`)**:
  - **Migration / Owner Role**: Executes DDL migrations creating tables, indexes, constraints, and `REVOKE` statements.
  - **Application Runtime Role (`greenspace_app`, non-superuser, `NOBYPASSRLS`)**: Granted `SELECT, INSERT, UPDATE, DELETE` on the 12 mutable domain/session tables, and **strictly `SELECT, INSERT` only** on `audit_logs` (`UPDATE`, `DELETE`, and `TRUNCATE` revoked).

## Pillar 3 — State Machines & Lifecycles (Persistence Column Support)
- Inherited state enums stored and constrained at DB column level (`02-domain-and-data.md` §2–§3):
  - `users.role`: `'player' | 'admin'`; `users.locale`: `'vi-VN' | 'en-US'`; `users.age_gate_mode`: `'self_16_plus' | 'guardian_consented'`; `users.status`: `'active' | 'pending_erasure'`.
  - Catalog `status` (`space_templates`, `plant_species`, `almanac_entries`, `care_scenarios`): `'draft' | 'published' | 'archived'`.
  - `growing_spaces.mode`: `'sandbox' | 'scenario'`; `growing_spaces.status`: `'active' | 'archived'`; `space_templates.environment_type`: `'mini_rooftop' | 'balcony' | 'open_plot' | 'greenhouse'`.
  - `plant_species.category`: `'leafy' | 'fruiting_root' | 'flower' | 'succulent'`.
  - `plant_instances.growth_stage`: `'seed' | 'sprout' | 'vegetative' | 'flowering_fruiting' | 'mature'`; `plant_instances.health_state`: `'healthy' | 'stressed' | 'wilting' | 'dead'`.
  - `diagnosis_reports.primary_cause`: 9 canonical stress causes; `severity_peak`: `'stressed' | 'wilting' | 'dead'`; `outcome`: `'open' | 'recovered' | 'died' | 'replanted'`.
  - `scenario_attempts.status`: `'in_progress' | 'completed' | 'failed' | 'abandoned'`.
  - `audit_logs.actor_role`: `'player' | 'admin' | 'system_cli'`.

## Pillar 4 — Business Rules, Invariants & Contracts
- **Basis-Point Arithmetic Storage (`BR-GLOBAL-004`, `ADR-002`)**: `vitality_bp`, `moisture_bp`, `light_bp`, `nutrient_bp`, `pest_bp` stored as PostgreSQL `integer` with `CHECK (col >= 0 AND col <= 10000)`. Zero floating-point columns.
- **Uniqueness & Reference Integrity (`BR-GLOBAL-007`, `BR-GLOBAL-008`, `CHANGELOG v1.1`)**:
  - `space_templates.slug` UNIQUE; **no** unique constraint on `space_templates.environment_type`.
  - `plant_species.slug` UNIQUE; `care_scenarios.slug` UNIQUE; `users.email` UNIQUE (lowercased); `auth_sessions.session_token_hash` UNIQUE.
  - `almanac_progress`: UNIQUE `(user_id, almanac_entry_id)`.
  - `mastery_badges`: UNIQUE `(user_id, badge_code)`.
  - Catalog FKs (`growing_spaces.space_template_id`, `plant_instances.plant_species_id`, `almanac_entries.plant_species_id`, `almanac_progress.almanac_entry_id`, `care_scenarios.space_template_id`, `scenario_attempts.care_scenario_id`) enforce `ON DELETE RESTRICT` so referenced catalog records cannot be hard-deleted (`BR-GLOBAL-008`).
  - Player-owned FKs (`auth_sessions.user_id`, `growing_spaces.user_id`, `plant_instances.growing_space_id`, `diagnosis_reports.plant_instance_id`, `almanac_progress.user_id`, `mastery_badges.user_id`, `scenario_attempts.user_id`, `scenario_attempts.growing_space_id`) enforce `ON DELETE CASCADE` so 30-day account erasure (`DELETE FROM users`) purges all player data atomically (`BR-GLOBAL-009`).
- **Write-Time HMAC Pseudonymization (`BR-GLOBAL-010`, `ADR-003`)**: `hmacPseudonym(rawId, secret)` computes `HMAC-SHA256` hex digest with `AUDIT_HMAC_SECRET` (non-empty secret required; fail-closed if unset).

## Pillar 5 — Workflows & Edge Cases
- **User Hard-Delete vs Immutable Audit Trail**: Deleting a row in `users` cascades cleanly across all owned saves/sessions/progress/attempts while leaving `audit_logs` untouched (zero FK to `users.id`) and non-identifiable (`HMAC-SHA256` `actor_ref`/`entity_ref`).
- **Tamper Attempt on `audit_logs`**: Runtime DB connection attempting `UPDATE audit_logs` or `DELETE FROM audit_logs` fails immediately with PostgreSQL insufficient-privilege error (`SQLSTATE 42501`).
- **Missing `AUDIT_HMAC_SECRET`**: Audit helper throws explicit configuration error rather than falling back to an empty/default secret.

## Pillar 6 — Data, Privacy & NFRs
- **UI / UX**: N/A for `L1` (pure platform data/contracts layer; zero UI screens touched).
- **Zero Framework Bleed (`ADR-002`)**: `packages/sim-engine` has zero runtime dependencies and forbids React, Three.js, Next.js, Fastify, Drizzle, DOM, or `Math.random()`.
- **Confirmed Assumptions**: Zero open/unconfirmed `ASM-L1-###` items (`ASM-PROJ-003` species roster applies only to `US-SIM-03` `[!]`, explicitly out-of-scope for `L1`).
