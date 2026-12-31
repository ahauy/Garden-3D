# Requirements Specification — L1 Data Core (`l1-data-core`)

> Authoritative Step 2 specification for `docs/backlog/00-platform-layers/L1-data-core.md`.
> Inherits signed-off project baseline `docs/foundation/01..05` (`SIGNED-OFF v1.1`).

## 1. Business Context

- **Goals**: Deliver the compile-time contract seam, pure simulation package boundary, and PostgreSQL 16 relational persistence & immutable audit foundation supporting `OBJ-001..004` (`docs/foundation/01-product-foundation.md`).
- **Actors**: Workspace consumers (`apps/api`, `apps/web`, `packages/sim-engine`), `DB Migrator / Owner`, and `DB Runtime Role` (`greenspace_app`).
- **Observable Success Metrics**:
  1. `pnpm typecheck`, `pnpm test:unit`, and `pnpm test:contract` pass with `0` errors.
  2. `pnpm test:integration` applies Drizzle migrations cleanly on PostgreSQL 16+, verifying all 13 tables, `0..10000` basis-point checks, uniqueness/cascade/restrict constraints, `SQLSTATE 42501` on runtime `UPDATE`/`DELETE` against `audit_logs`, and non-blocking `DELETE FROM users`.
- **MoSCoW Boundary**:
  - **Must**: `L1-T01` workspace + `@greenspace/contracts` + `@greenspace/sim-engine` skeleton; `L1-T02` 12 core Drizzle tables & migrations; `L1-T03` FK-free `audit_logs`, runtime `REVOKE UPDATE, DELETE, TRUNCATE`, and `AUDIT_HMAC_SECRET` helper.
  - **Won't-Have**: Botanical simulation tick formulas (`US-SIM-01`), Fastify HTTP server/routes (`L2`), Next.js UI/BFF (`L3`), Auth.js UI (`US-AUTH-01`), and MVP 6–8 plant species seed (`US-SIM-03`).

## 2. Product & Platform Behavior

- **Contract Governance (`BR-L1-001`)**: Shared Zod schemas in `@greenspace/contracts` define standard success (`{ data, meta: { request_id, next_cursor } }`) and error (`{ error: { code, message, details, request_id } }`) envelopes plus the 13 canonical `ERR_<DOMAIN>_###` codes and HTTP status mappings.
- **Zero-Dependency Simulation Seam (`BR-L1-002`)**: `@greenspace/sim-engine` compiles in strict mode with zero runtime dependencies and zero framework/DOM/DB/`Math.random()` imports.
- **Relational Domain & Session Storage (`BR-L1-003`..`BR-L1-007`)**: Drizzle PostgreSQL 16 schema defines the 12 mutable entities (`users`, `auth_sessions`, `space_templates`, `growing_spaces`, `plant_species`, `plant_instances`, `diagnosis_reports`, `almanac_entries`, `almanac_progress`, `mastery_badges`, `care_scenarios`, `scenario_attempts`) with integer basis-point (`0..10000`) checks, catalog `ON DELETE RESTRICT`, and player-owned `ON DELETE CASCADE`.
- **Tamper-Resistant FK-Free Audit Trail (`BR-L1-008`)**: `audit_logs` stores write-time `HMAC-SHA256` pseudonyms (`actor_ref`, `entity_ref`) using `AUDIT_HMAC_SECRET` without any DB FK to `users.id`, and revokes `UPDATE`, `DELETE`, and `TRUNCATE` from `PUBLIC` and `greenspace_app`.

## 3. Functional & Non-Functional Requirements

- **`REQ-L1-001`** *(Must)* — The repository root SHALL configure a `pnpm` workspace (`apps/*`, `packages/*`) and shared `tsconfig.base.json` (`strict: true`, `noUncheckedIndexedAccess: true`, target ES2022+ on Node.js 22 LTS) such that `pnpm typecheck` succeeds across all workspace packages with zero errors.
  - *Derived from*: `BR-L1-001`, `BR-L1-002`, `ADR-001`
- **`REQ-L1-002`** *(Must)* — `@greenspace/contracts` SHALL export Zod schemas and TypeScript types for the standard JSON success envelope, standard JSON error envelope, basis-point integer validator (`0..10000`), and all 13 `ERR_<DOMAIN>_###` error codes paired with their exact HTTP status codes from `03-architecture-and-contracts.md` §3.
  - *Derived from*: `BR-L1-001`
- **`REQ-L1-003`** *(Must)* — `@greenspace/sim-engine` SHALL compile as a pure TypeScript ESM package declaring zero runtime `dependencies` and zero imports from `react`, `three`, `@react-three/*`, `next`, `fastify`, `drizzle-orm`, DOM APIs, or `Math.random()`, exporting canonical basis-point bounds (`0..10000`) and domain type boundaries.
  - *Derived from*: `BR-L1-002`, `BR-GLOBAL-004`, `ADR-002`
- **`REQ-L1-004`** *(Must)* — `apps/api` Drizzle schema and generated SQL migrations SHALL create the 12 core tables (`users`, `auth_sessions`, `space_templates`, `growing_spaces`, `plant_species`, `plant_instances`, `diagnosis_reports`, `almanac_entries`, `almanac_progress`, `mastery_badges`, `care_scenarios`, `scenario_attempts`) enforcing `CHECK (col BETWEEN 0 AND 10000)` on all five `*_bp` columns, `CHECK (max_plant_slots BETWEEN 1 AND 16)`, `CHECK (version >= 1)`, and non-negative checks on `stress_ticks`, `stage_ticks`, `sim_clock_minutes`, and `opened_sim_minute`.
  - *Derived from*: `BR-L1-003`, `BR-GLOBAL-003`, `BR-GLOBAL-004`
- **`REQ-L1-005`** *(Must)* — The PostgreSQL schema SHALL enforce `UNIQUE` constraints on `users.email` (with `CHECK (email = lower(email))`), `auth_sessions.session_token_hash`, `space_templates.slug` (with **no** unique constraint on `space_templates.environment_type`), `plant_species.slug`, `care_scenarios.slug`, `almanac_progress (user_id, almanac_entry_id)`, `mastery_badges (user_id, badge_code)`, and `scenario_attempts.growing_space_id`.
  - *Derived from*: `BR-L1-004`, `BR-L1-005`, `BR-GLOBAL-007`
- **`REQ-L1-006`** *(Must)* — The PostgreSQL schema SHALL enforce `CHECK (age_gate_mode = 'self_16_plus' OR guardian_consent_at IS NOT NULL)` on `users`, `CHECK (jsonb_typeof(allowed_species_ids) = 'array' AND jsonb_array_length(allowed_species_ids) >= 1)` on `care_scenarios`, `ON DELETE CASCADE` on all player-owned foreign keys rooted at `users.id`, and `ON DELETE RESTRICT` on all catalog foreign keys (`space_templates`, `plant_species`, `almanac_entries`, `care_scenarios`).
  - *Derived from*: `BR-L1-006`, `BR-L1-007`, `BR-GLOBAL-008`, `BR-GLOBAL-009`
- **`REQ-L1-007`** *(Must)* — The Drizzle SQL migration suite SHALL create `audit_logs` with zero foreign key to `users.id`, provision/configure a non-superuser `NOBYPASSRLS` runtime role (`greenspace_app`), grant `SELECT, INSERT` on `audit_logs` to `greenspace_app`, and `REVOKE UPDATE, DELETE, TRUNCATE ON TABLE audit_logs` from `PUBLIC` and `greenspace_app`.
  - *Derived from*: `BR-L1-008`, `BR-GLOBAL-010`, `RISK-L1-001`
- **`REQ-L1-008`** *(Must)* — `apps/api/src/infrastructure/audit/` SHALL provide a deterministic `HMAC-SHA256` pseudonymization helper reading `AUDIT_HMAC_SECRET` that throws an explicit error when the secret is missing or shorter than 32 characters and never logs or outputs raw user identifiers or secret material.
  - *Derived from*: `BR-L1-008`, `BR-GLOBAL-010`, `RISK-L1-002`

## 4. Platform Stories & Acceptance Criteria

### `US-L1-001` (Maps to `L1-T01`): Monorepo Workspace, Shared Contracts & `sim-engine` Boundary
- **Traces to**: `REQ-L1-001`, `REQ-L1-002`, `REQ-L1-003`
- **AC-1.1 (Strict Workspace Typecheck)**: **Given** a clean checkout of the workspace, **When** `pnpm typecheck` executes, **Then** `@greenspace/contracts`, `@greenspace/sim-engine`, and `apps/api` compile under strict TypeScript with zero errors.
- **AC-1.2 (Envelope & 13 Error Codes Validation)**: **Given** payloads validated against `@greenspace/contracts`, **When** valid/invalid `{ data, meta }` and `{ error }` envelopes or any of the 13 `ERR_<DOMAIN>_###` codes are parsed, **Then** valid envelopes pass, malformed envelopes or out-of-range basis points (`< 0` or `> 10000` or float `50.5`) fail Zod validation, and all 13 error codes map to their exact documented HTTP status codes.
- **AC-1.3 (Zero-Dependency `sim-engine` Guard)**: **Given** `packages/sim-engine`, **When** its `package.json` and source files are inspected by automated unit tests, **Then** runtime `dependencies` are empty and zero forbidden framework/ORM/DOM/`Math.random` imports exist.

### `US-L1-002` (Maps to `L1-T02`): Drizzle PostgreSQL 16 Core Domain & Session Schema
- **Traces to**: `REQ-L1-004`, `REQ-L1-005`, `REQ-L1-006`
- **AC-2.1 (12 Core Tables & Basis-Point Checks)**: **Given** an empty PostgreSQL 16+ database, **When** Drizzle migrations run, **Then** all 12 core tables exist and inserting a `plant_instances` row with any `*_bp < 0` or `*_bp > 10000` (or `space_templates.max_plant_slots > 16`) fails with a PostgreSQL check-constraint violation (`SQLSTATE 23514`).
- **AC-2.2 (Template Multiplicity & Idempotent Uniqueness)**: **Given** migrated core tables, **When** two `space_templates` rows share `environment_type = 'balcony'` with distinct `slug`s, **Then** both inserts succeed; **When** duplicate `(user_id, almanac_entry_id)` in `almanac_progress` or duplicate `(user_id, badge_code)` in `mastery_badges` is inserted, **Then** PostgreSQL rejects the duplicate (`SQLSTATE 23505`).
- **AC-2.3 (Parental Consent Check & Catalog Restrict)**: **Given** migrated core tables, **When** a `users` row with `age_gate_mode = 'guardian_consented'` and `guardian_consent_at = NULL` is inserted, **Then** PostgreSQL rejects it (`SQLSTATE 23514`); **When** a `plant_species` referenced by a `plant_instances` row is deleted, **Then** PostgreSQL blocks deletion (`SQLSTATE 23503`).

### `US-L1-003` (Maps to `L1-T03`): FK-Free Append-Only `audit_logs`, Role Revoke & HMAC Helper
- **Traces to**: `REQ-L1-007`, `REQ-L1-008`
- **AC-3.1 (Runtime Append-Only Enforcement)**: **Given** a database session running as non-superuser runtime role `greenspace_app`, **When** it executes `INSERT` and `SELECT` on `audit_logs`, **Then** both succeed; **When** it executes `UPDATE audit_logs` or `DELETE FROM audit_logs`, **Then** PostgreSQL rejects both with `SQLSTATE 42501` (insufficient privilege).
- **AC-3.2 (User Hard-Delete Without Audit FK Deadlock)**: **Given** a `users` row owning `auth_sessions`, `growing_spaces`, `plant_instances`, `diagnosis_reports`, `almanac_progress`, `mastery_badges`, and `scenario_attempts`, plus an `audit_logs` entry recording that user's HMAC pseudonym, **When** `DELETE FROM users WHERE id = $1` executes, **Then** the user and all player-owned child rows cascade-delete cleanly while the `audit_logs` row remains intact.
- **AC-3.3 (Fail-Closed Write-Time HMAC Helper)**: **Given** `createAuditPseudonym`, **When** called with a valid `>= 32`-char `AUDIT_HMAC_SECRET` and a `User.id`, **Then** it returns a deterministic 64-char hex `HMAC-SHA256` digest unequal to the raw UUID; **When** `AUDIT_HMAC_SECRET` is missing or `< 32` characters, **Then** it throws an explicit configuration error.
