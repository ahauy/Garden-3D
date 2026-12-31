# 04 — Risk, Contradiction & Scope Scan: L1 Data Core

## 1. Cross-Rule Contradiction Scan

- **`BR-L1-006` (`DELETE FROM users` cascade) vs `BR-L1-008` (`REVOKE DELETE ON audit_logs`)**: **No conflict.** `audit_logs` holds zero FK to `users.id` and stores write-time HMAC pseudonyms, so physical user purge completes without touching `audit_logs`.
- **`BR-L1-006` (`scenario_attempts` dual FKs to `users` and `growing_spaces`)**: **No conflict.** Deleting a `user` cascades to both `growing_spaces` and `scenario_attempts`; PostgreSQL resolves multi-path `ON DELETE CASCADE` cleanly within the same statement.
- **`BR-L1-007` (`ON DELETE RESTRICT` on catalog tables) vs `BR-L1-006` (`DELETE FROM users`)**: **No conflict.** Cascade flows from `users` *down* to `growing_spaces` / `plant_instances` / `almanac_progress` / `scenario_attempts` (the referencing child tables), never deleting parent catalog rows (`space_templates`, `plant_species`, `almanac_entries`, `care_scenarios`).
- **`BR-L1-004` (`space_templates.slug` UK, no UK on `environment_type`) vs `BR-GLOBAL-003` (4 `SpaceEnvironmentType`s)**: **No conflict.** `environment_type` is constrained to the 4 valid enum values while allowing multiple templates per environment.

## 2. Risk Register (`RISK-L1-###`)

| ID | Category | Risk Description | Likelihood | Impact | Mitigation in `L1` |
| --- | --- | --- | --- | --- | --- |
| `RISK-L1-001` | Security / Audit | PostgreSQL superuser connections bypass table-level `REVOKE UPDATE, DELETE` permissions, giving false confidence in integration tests if tested only as `postgres` superuser. | Medium | High | Migration provisions/configures a non-superuser `NOBYPASSRLS` runtime role (`greenspace_app`), and `L1-T03` integration tests connect/switch (`SET ROLE greenspace_app` or dedicated credentials) to verify `UPDATE`/`DELETE` raises `SQLSTATE 42501`. |
| `RISK-L1-002` | Security / Privacy | Weak or missing `AUDIT_HMAC_SECRET` allows rainbow-table reversal of `User.id` UUIDs in `audit_logs`. | Low | High | `createAuditHmac` fails closed at startup/call time when `AUDIT_HMAC_SECRET` is missing, whitespace-only, or `< 32` chars; never falls back to a default key. |
| `RISK-L1-003` | Architecture | Accidental framework or Drizzle import inside `packages/sim-engine` breaks browser Web Worker bundling or determinism. | Low | Medium | Keep `packages/sim-engine/package.json` `dependencies` empty and verify forbidden-import boundary in unit/static checks. |
| `RISK-L1-004` | Data Integrity | `bigint` columns (`sim_clock_minutes`, `rng_state`, `opened_sim_minute`) silently coerce to unsafe JS `number` precision if misconfigured in Drizzle. | Low | Medium | Configure Drizzle `bigint(..., { mode: 'bigint' })` (or explicit safe integer bounds where `sim_clock_minutes` fits 53-bit; `rng_state` uses `bigint` mode) with round-trip integration tests. |

## 3. Assumptions & Constraints (`ASM-L1-###`)

| ID | Statement | Status | Resolution / Owner |
| --- | --- | --- | --- |
| `ASM-L1-001` | Local integration verification (`pnpm test:integration`) runs against PostgreSQL 16+ (via local Docker container or `DATABASE_URL` test database) using synthetic non-PII fixtures (`05-quality-and-gate0.md` §1). | `Confirmed` | Locked in `docs/foundation/05-quality-and-gate0.md` (`SIGNED-OFF v1.1`) |
| `ASM-L1-002` | Botanical species seed roster (`ASM-PROJ-003` / `ASM-BACKLOG-01`) is NOT required for `L1` schema DDL or synthetic migration tests; deferred strictly to `US-SIM-03`. | `Confirmed` | Locked in `docs/backlog/00-platform-layers/L1-data-core.md` §1 |

*Zero unconfirmed or pending assumptions.*

## 4. MoSCoW Scope Boundary

| Bucket | Scope Items |
| --- | --- |
| **Must** | `pnpm` monorepo workspace & strict `tsconfig.base.json`; `@greenspace/contracts` envelopes + 13 `ERR_<DOMAIN>_###` codes; `@greenspace/sim-engine` zero-dep skeleton; Drizzle schema & SQL migrations for all 13 ERD tables with basis-point (`0..10000`), uniqueness, `CASCADE`, and `RESTRICT` invariants; FK-free `audit_logs` + runtime role `REVOKE UPDATE, DELETE, TRUNCATE` + `AUDIT_HMAC_SECRET` helper; unit/contract/integration tests. |
| **Should** | Reusable DB migration runner script and typed audit record builder for `L2` and `US-ADM-01` CLI reuse. |
| **Could** | None (keep `L1` minimal per `AGENTS.md` §0.5). |
| **Won't-Have (Out-of-Scope)** | Botanical tick/PRNG simulation formulas (`US-SIM-01`), Fastify HTTP server & routes (`L2`), Next.js frontend shell (`L3`), Auth.js UI & OAuth flows (`US-AUTH-01`), and MVP 6–8 verified plant species content seed (`US-SIM-03`). |
