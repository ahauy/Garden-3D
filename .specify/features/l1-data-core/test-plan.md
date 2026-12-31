# Test Plan: L1 — Data Core

**Feature slug**: `l1-data-core`
**Baseline version**: `1.0 (SIGNED-OFF)`
**Traces to**: `requirements.md` (`REQ-L1-001..008`, `US-L1-001..003`) & `spec.md`

---

## Contract & Unit Tests

### `@greenspace/contracts` & `@greenspace/sim-engine`

#### TC-L1-01: Standard envelopes, basis-point bounds & 13 `ERR_<DOMAIN>_###` HTTP mappings
```gherkin
Given payloads validated against @greenspace/contracts
When valid/invalid { data, meta } and { error } envelopes, integer basis points (0..10000 vs -1, 10001, 50.5), and all 13 ERR_<DOMAIN>_### codes are evaluated
Then valid schemas parse cleanly, invalid shapes/floats/out-of-range integers fail Zod validation, and all 13 error codes map to their exact documented HTTP status codes
```
**File**: `packages/contracts/test/envelopes-and-errors.contract.test.ts` · **Traces to**: `REQ-L1-002`, `US-L1-001` (`AC-1.2`)

#### TC-L1-02: Zero-dependency & zero-framework-import guard on `@greenspace/sim-engine`
```gherkin
Given packages/sim-engine/package.json and packages/sim-engine/src/**/*.ts
When dependencies and import specifiers are scanned and assertBasisPoints is tested
Then runtime dependencies are empty, zero react/three/next/fastify/drizzle/DOM/Math.random references exist, and assertBasisPoints accepts 0..10000 integers while rejecting floats or out-of-range numbers
```
**File**: `packages/sim-engine/test/boundary.unit.test.ts` · **Traces to**: `REQ-L1-003`, `US-L1-001` (`AC-1.3`)

#### TC-L1-07: Fail-closed deterministic `HMAC-SHA256` audit pseudonymization
```gherkin
Given createAuditPseudonym in apps/api/src/infrastructure/audit/hmac.ts
When called with a >=32-char AUDIT_HMAC_SECRET and a User UUID, or called with a missing/<32-char secret
Then valid calls return a deterministic 64-char hex digest unequal to the raw UUID, and invalid secrets throw AuditConfigError without leaking secret values
```
**File**: `apps/api/test/unit/audit-hmac.unit.test.ts` · **Traces to**: `REQ-L1-008`, `US-L1-003` (`AC-3.3`)

---

## Integration Tests (PostgreSQL 16)

### `apps/api` Drizzle Schema & `audit_logs` Role Permissions

#### TC-L1-03: 13-table DDL migration & integer basis-point / range `CHECK` constraints
```gherkin
Given an empty PostgreSQL 16 database migrated via runMigrations
When all 13 tables are queried and out-of-range values (*_bp = -1 or 10001, max_plant_slots = 17, version = 0, sim_clock_minutes = -5) are inserted
Then all 13 tables exist and every invalid range insert is rejected with SQLSTATE 23514
```
**File**: `apps/api/test/integration/l1-schema-and-audit.integration.test.ts` · **Traces to**: `REQ-L1-004`, `US-L1-002` (`AC-2.1`)

#### TC-L1-04: Multi-template `environment_type` support & idempotent unlock uniqueness
```gherkin
Given migrated tables on PostgreSQL 16
When two space_templates share environment_type = 'balcony' with distinct slugs, and duplicate (user_id, almanac_entry_id) or (user_id, badge_code) rows are inserted
Then both space_templates succeed while duplicate almanac_progress and mastery_badges inserts fail with SQLSTATE 23505
```
**File**: `apps/api/test/integration/l1-schema-and-audit.integration.test.ts` · **Traces to**: `REQ-L1-005`, `US-L1-002` (`AC-2.2`)

#### TC-L1-05: Parental consent check, `allowed_species_ids` non-empty array check & catalog `ON DELETE RESTRICT`
```gherkin
Given migrated tables on PostgreSQL 16
When a guardian_consented user has NULL guardian_consent_at, or a care_scenario has empty allowed_species_ids [], or a referenced plant_species is deleted
Then invalid user/scenario rows fail with SQLSTATE 23514 and deleting referenced catalog rows fails with SQLSTATE 23503
```
**File**: `apps/api/test/integration/l1-schema-and-audit.integration.test.ts` · **Traces to**: `REQ-L1-006`, `US-L1-002` (`AC-2.3`)

#### TC-L1-06: Runtime `greenspace_app` append-only `audit_logs` & FK-free `DELETE FROM users` cascade
```gherkin
Given a user with owned auth_sessions, growing_spaces, plant_instances, diagnosis_reports, almanac_progress, mastery_badges, scenario_attempts, and an HMAC-pseudonymized audit_logs row
When session role greenspace_app executes INSERT/SELECT vs UPDATE/DELETE on audit_logs, and DELETE FROM users executes
Then INSERT and SELECT succeed, UPDATE and DELETE on audit_logs fail with SQLSTATE 42501, and DELETE FROM users cascades all owned player records while preserving the audit_logs row intact
```
**File**: `apps/api/test/integration/l1-schema-and-audit.integration.test.ts` · **Traces to**: `REQ-L1-006`, `REQ-L1-007`, `US-L1-003` (`AC-3.1`, `AC-3.2`)

---

## Test Coverage Checklist

- [x] All `US-L1-001..003` happy paths covered (`TC-L1-01..07`)
- [x] All boundary/edge cases (`0..10000` bp, floats, `<16` missing consent, catalog restrict, missing HMAC key) covered
- [x] Anti-tamper privilege check (`SET LOCAL ROLE greenspace_app` → `42501`) covered
- [x] Idempotency unique constraints (`23505` on almanac & badges) covered
