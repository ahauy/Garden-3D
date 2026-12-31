# Technical specification: L1 — Data Core (`l1-data-core`)

**Status:** Ready for Gate 2 | **Baseline:** `SIGNED-OFF v1.0` ([baseline.md](baseline.md))
**Requirements:** [requirements.md](requirements.md) | **Date:** `2026-12-31`

Inherits macro architecture from `docs/foundation/03-architecture-and-contracts.md` (`SIGNED-OFF v1.1`) and `adr/ADR-001..003` (`Accepted`). Specifies only the `L1` workspace, contract, simulation boundary, Drizzle schema, and audit immutability delta.

## Technical scope and existing surfaces

- **Requirement IDs**: `REQ-L1-001`..`REQ-L1-008` (`US-L1-001`..`US-L1-003`, `L1-T01`..`L1-T03`).
- **New Workspace Surfaces**:
  - Root workspace: `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `vitest.config.ts`, `eslint.config.mjs`.
  - Shared contracts: `packages/contracts/{package.json,tsconfig.json,src/{errors.ts,envelopes.ts,primitives.ts,index.ts}}`.
  - Pure simulation boundary: `packages/sim-engine/{package.json,tsconfig.json,src/{types.ts,index.ts}}`.
  - Backend data & audit layer: `apps/api/{package.json,tsconfig.json,drizzle.config.ts}`, `apps/api/src/infrastructure/db/{client.ts,migrate.ts,schema/{enums.ts,core.ts,audit-logs.ts,index.ts}}`, `apps/api/src/infrastructure/audit/{hmac.ts,index.ts}`, `apps/api/drizzle/**`.
- **Exclusions**: HTTP routes (`L2`), frontend/BFF (`L3`), botanical tick reducer (`US-SIM-01`), and MVP species seed (`US-SIM-03`).

## Component boundaries and data flow

- `@greenspace/sim-engine` (`packages/sim-engine`): **Zero** runtime `dependencies`; pure ESM TypeScript (`ADR-002`, `REQ-L1-003`). Exports `BP_MIN = 0`, `BP_MAX = 10_000`, `BasisPoints`, and pure integer range assertion `assertBasisPoints(value)`.
- `@greenspace/contracts` (`packages/contracts`): Depends only on `zod` (`^3.24.x`). Exports standard envelopes, domain enum/primitive schemas, and the 13 `ERR_<DOMAIN>_###` codes + HTTP status table (`REQ-L1-002`).
- `@greenspace/api` (`apps/api`): Consumes `@greenspace/contracts` and `@greenspace/sim-engine` via `workspace:*`, plus `drizzle-orm` and `pg`. Owns Drizzle PostgreSQL 16 schema, SQL migrations, and `node:crypto` `HMAC-SHA256` pseudonym helper (`REQ-L1-004`..`REQ-L1-008`).

## Contracts and validation

- **Success Envelope (`createSuccessEnvelopeSchema(dataSchema)`)**: `{ data: T, meta: { request_id: string, next_cursor: string | null } }` (`REQ-L1-002`).
- **Error Envelope (`ErrorEnvelopeSchema`)**: `{ error: { code: ErrorCode, message: string, details: Array<{ field?: string; reason: string }>, request_id: string } }` (`REQ-L1-002`).
- **Error Catalog (`ERROR_CODES` & `ERROR_HTTP_STATUS`)**:
  - `ERR_AUTH_001: 401`, `ERR_AUTH_002: 400`, `ERR_AUTH_003: 403`, `ERR_AUTH_004: 403`, `ERR_AUTH_005: 403`
  - `ERR_SPACE_001: 404`, `ERR_SPACE_002: 422`
  - `ERR_SIM_001: 422`, `ERR_SIM_002: 409`
  - `ERR_CATALOG_001: 422`, `ERR_CATALOG_002: 409`
  - `ERR_RATE_001: 429`, `ERR_SYS_001: 503`
- **Basis-Point Primitive (`BasisPointsSchema`)**: `z.number().int().min(0).max(10_000)` rejecting floats, `NaN`, negatives, and values `> 10000`.
- **Audit HMAC Interface (`apps/api/src/infrastructure/audit/hmac.ts`)**:
  - `createAuditPseudonym(rawId: string, secret?: string): string` — reads `secret ?? process.env.AUDIT_HMAC_SECRET`; throws `AuditConfigError` if missing or trimmed length `< 32` (`REQ-L1-008`); returns 64-char lowercase hex `HMAC-SHA256`.

## State and data changes

PostgreSQL 16 DDL managed via Drizzle (`apps/api/drizzle/0000_l1_core_schema.sql` & `0001_l1_audit_logs_permissions.sql`):

1. **`users`**: `id uuid PK default gen_random_uuid()`, `email varchar(254) NOT NULL UNIQUE`, `display_name varchar(64) NOT NULL`, `role user_role NOT NULL default 'player'`, `locale locale_code NOT NULL default 'vi-VN'`, `age_gate_mode age_gate_mode NOT NULL`, `guardian_consent_at timestamptz`, `status user_status NOT NULL default 'active'`, `deletion_requested_at timestamptz`, `purge_after_at timestamptz`, `created_at timestamptz NOT NULL default now()`. Checks: `email = lower(email)`; `age_gate_mode = 'self_16_plus' OR guardian_consent_at IS NOT NULL` (`REQ-L1-005`, `REQ-L1-006`).
2. **`auth_sessions`**: `id uuid PK`, `user_id uuid NOT NULL FK -> users(id) ON DELETE CASCADE`, `session_token_hash text NOT NULL UNIQUE`, `expires_at timestamptz NOT NULL`, `created_at timestamptz NOT NULL default now()`. Index on `user_id` (`REQ-L1-004`..`006`).
3. **`space_templates`**: `id uuid PK`, `slug varchar(128) NOT NULL UNIQUE` (**no** UK on `environment_type`), `environment_type space_environment_type NOT NULL`, `max_plant_slots integer NOT NULL CHECK (max_plant_slots BETWEEN 1 AND 16)`, `i18n_content jsonb NOT NULL`, `microclimate_defaults jsonb NOT NULL`, `status catalog_status NOT NULL default 'draft'` (`REQ-L1-004`, `REQ-L1-005`).
4. **`growing_spaces`**: `id uuid PK`, `user_id uuid NOT NULL FK -> users(id) ON DELETE CASCADE`, `space_template_id uuid NOT NULL FK -> space_templates(id) ON DELETE RESTRICT`, `custom_name varchar(120) NOT NULL`, `mode space_mode NOT NULL default 'sandbox'`, `status space_status NOT NULL default 'active'`, `sim_clock_minutes bigint NOT NULL default 0 CHECK (sim_clock_minutes >= 0)`, `rng_state bigint NOT NULL`, `weather_state jsonb NOT NULL`, `version integer NOT NULL default 1 CHECK (version >= 1)`, `updated_at timestamptz NOT NULL default now()`. Index on `(user_id, status)` (`REQ-L1-004`, `REQ-L1-006`).
5. **`plant_species`**: `id uuid PK`, `slug varchar(128) NOT NULL UNIQUE`, `category plant_category NOT NULL`, `i18n_content jsonb NOT NULL`, `care_thresholds jsonb NOT NULL`, `status catalog_status NOT NULL default 'draft'` (`REQ-L1-004`, `REQ-L1-005`).
6. **`plant_instances`**: `id uuid PK`, `growing_space_id uuid NOT NULL FK -> growing_spaces(id) ON DELETE CASCADE`, `plant_species_id uuid NOT NULL FK -> plant_species(id) ON DELETE RESTRICT`, `growth_stage growth_stage NOT NULL`, `health_state health_state NOT NULL`, `soil_type varchar(64) NOT NULL`, `vitality_bp`, `moisture_bp`, `light_bp`, `nutrient_bp`, `pest_bp` (`integer NOT NULL`, each `CHECK (col BETWEEN 0 AND 10000)`), `stress_ticks integer NOT NULL default 0 CHECK (stress_ticks >= 0)`, `stage_ticks integer NOT NULL default 0 CHECK (stage_ticks >= 0)`, `mature_unlocked boolean NOT NULL default false`, `position_3d jsonb NOT NULL`, `updated_at timestamptz NOT NULL default now()`. Index on `growing_space_id` (`REQ-L1-004`, `REQ-L1-006`).
7. **`diagnosis_reports`**: `id uuid PK`, `plant_instance_id uuid NOT NULL FK -> plant_instances(id) ON DELETE CASCADE`, `primary_cause diagnosis_cause NOT NULL`, `severity_peak diagnosis_severity NOT NULL`, `outcome diagnosis_outcome NOT NULL`, `opened_sim_minute bigint NOT NULL CHECK (opened_sim_minute >= 0)`, `resolved_sim_minute bigint`, `factor_snapshot jsonb NOT NULL`, `i18n_guidance jsonb NOT NULL`, `created_at timestamptz NOT NULL default now()`, `resolved_at timestamptz`. Index on `(plant_instance_id, outcome)` (`REQ-L1-004`, `REQ-L1-006`).
8. **`almanac_entries`**: `id uuid PK`, `plant_species_id uuid NOT NULL FK -> plant_species(id) ON DELETE RESTRICT`, `unlock_stage varchar(64) NOT NULL`, `i18n_content jsonb NOT NULL`, `status catalog_status NOT NULL default 'draft'` (`REQ-L1-004`, `REQ-L1-006`).
9. **`almanac_progress`**: `id uuid PK`, `user_id uuid NOT NULL FK -> users(id) ON DELETE CASCADE`, `almanac_entry_id uuid NOT NULL FK -> almanac_entries(id) ON DELETE RESTRICT`, `unlocked_at timestamptz NOT NULL default now()`, `UNIQUE (user_id, almanac_entry_id)` (`REQ-L1-005`, `REQ-L1-006`).
10. **`mastery_badges`**: `id uuid PK`, `user_id uuid NOT NULL FK -> users(id) ON DELETE CASCADE`, `badge_code varchar(128) NOT NULL`, `earned_at timestamptz NOT NULL default now()`, `UNIQUE (user_id, badge_code)` (`REQ-L1-005`, `REQ-L1-006`).
11. **`care_scenarios`**: `id uuid PK`, `slug varchar(128) NOT NULL UNIQUE`, `space_template_id uuid NOT NULL FK -> space_templates(id) ON DELETE RESTRICT`, `allowed_species_ids jsonb NOT NULL CHECK (jsonb_typeof(allowed_species_ids) = 'array' AND jsonb_array_length(allowed_species_ids) >= 1)`, `initial_state jsonb NOT NULL`, `win_conditions jsonb NOT NULL`, `i18n_content jsonb NOT NULL`, `status catalog_status NOT NULL default 'draft'` (`REQ-L1-004`..`006`).
12. **`scenario_attempts`**: `id uuid PK`, `user_id uuid NOT NULL FK -> users(id) ON DELETE CASCADE`, `care_scenario_id uuid NOT NULL FK -> care_scenarios(id) ON DELETE RESTRICT`, `growing_space_id uuid NOT NULL UNIQUE FK -> growing_spaces(id) ON DELETE CASCADE`, `status scenario_attempt_status NOT NULL`, `started_at timestamptz NOT NULL default now()`, `completed_at timestamptz` (`REQ-L1-004`..`006`).
13. **`audit_logs`**: `id uuid PK default gen_random_uuid()`, `actor_ref text NOT NULL`, `actor_role audit_actor_role NOT NULL`, `entity_type varchar(64) NOT NULL`, `entity_ref text NOT NULL`, `action varchar(128) NOT NULL`, `masked_diff jsonb NOT NULL`, `correlation_id varchar(128) NOT NULL`, `created_at timestamptz NOT NULL default now()`. **Zero** FK to `users` (`REQ-L1-007`).
14. **Role & Privilege Migration (`0001_l1_audit_logs_permissions.sql`)**: Creates `greenspace_app` (`NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`) if absent; grants `USAGE ON SCHEMA public` and `SELECT, INSERT, UPDATE, DELETE` on the 12 mutable tables; executes `REVOKE ALL ON TABLE audit_logs FROM PUBLIC, greenspace_app;` followed by `GRANT SELECT, INSERT ON TABLE audit_logs TO greenspace_app;` (`REQ-L1-007`).
- **T2 Migration / Rollback Safety**: Greenfield initial DDL (`0` pre-existing production data). Rollback in local/dev drops the isolated schema/tables (`DROP TABLE ... CASCADE`) cleanly without data-loss risk to external systems.

## Failure and recovery behavior

- Out-of-range basis points, negative ticks/clock, or missing `< 16` `guardian_consent_at` → PostgreSQL `23514` (`check_violation`).
- Duplicate slugs or duplicate `(user_id, almanac_entry_id)` / `(user_id, badge_code)` → PostgreSQL `23505` (`unique_violation`).
- Deleting referenced catalog row → PostgreSQL `23503` (`foreign_key_violation`).
- Runtime `UPDATE` / `DELETE` / `TRUNCATE` on `audit_logs` as `greenspace_app` → PostgreSQL `42501` (`insufficient_privilege`).
- Missing or `< 32`-char `AUDIT_HMAC_SECRET` → `AuditConfigError` thrown synchronously (`REQ-L1-008`).

## Security and operational constraints

- Zero secrets hardcoded in code, migrations, or test fixtures; synthetic test secrets (`>= 32` chars) scoped exclusively to test files (`05-quality-and-gate0.md` §1).
- `bigint` columns (`sim_clock_minutes`, `rng_state`, `opened_sim_minute`, `resolved_sim_minute`) mapped with Drizzle `{ mode: 'bigint' }` to prevent IEEE-754 53-bit truncation (`RISK-L1-004`).

## Verification mapping

| Requirement / AC | Technical surface | Observable verification |
| --- | --- | --- |
| `REQ-L1-001` (`AC-1.1`) | Root workspace & `tsconfig.base.json` | `pnpm typecheck` & `pnpm lint` exit `0` |
| `REQ-L1-002` (`AC-1.2`) | `packages/contracts/src/*` | `pnpm test:contract` (`TC-L1-01`) passes envelope, bp `0..10000`, and 13 error status checks |
| `REQ-L1-003` (`AC-1.3`) | `packages/sim-engine/src/*` | `pnpm test:unit` (`TC-L1-02`) verifies zero runtime deps & zero forbidden imports |
| `REQ-L1-004..006` (`AC-2.1..2.3`) | `apps/api/src/infrastructure/db/schema/core.ts` & `0000_l1_core_schema.sql` | `pnpm test:integration` (`TC-L1-03..05`) against PostgreSQL 16 verifies checks (`23514`), UKs (`23505`), and catalog `RESTRICT` (`23503`) |
| `REQ-L1-007` (`AC-3.1..3.2`) | `audit-logs.ts` & `0001_l1_audit_logs_permissions.sql` | `pnpm test:integration` (`TC-L1-06`) as `greenspace_app` verifies `42501` on `UPDATE`/`DELETE` and clean `DELETE FROM users` cascade |
| `REQ-L1-008` (`AC-3.3`) | `apps/api/src/infrastructure/audit/hmac.ts` | `pnpm test:unit` (`TC-L1-07`) verifies deterministic 64-hex HMAC and `< 32`-char fail-closed error |

## Open decisions

None (`ASM-L1-001` and `ASM-L1-002` confirmed).
