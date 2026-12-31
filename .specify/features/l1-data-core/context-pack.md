# Context Pack — `l1-data-core`

**Phase written:** `3 (Technical Planning)` · **Updated:** `2026-12-31` · **Lane:** `Full`

---

## 1. Scope

Build the `GreenSpace 3D` `L1 — Data Core` foundation: `pnpm` monorepo workspace (`apps/*`, `packages/*`) with strict TypeScript, `@greenspace/contracts` (standard `{ data, meta }` / `{ error }` Zod envelopes, `0..10000` basis-point primitive, 13 `ERR_<DOMAIN>_###` codes + HTTP status map), zero-dependency `@greenspace/sim-engine` boundary package, and `@greenspace/api` Drizzle PostgreSQL 16 schema + SQL migrations for all 13 ERD entities including FK-free append-only `audit_logs` (`REVOKE UPDATE, DELETE, TRUNCATE` on runtime role `greenspace_app`) and write-time `HMAC-SHA256` pseudonymization (`AUDIT_HMAC_SECRET`). **Out of scope:** botanical tick math (`US-SIM-01`), Fastify HTTP routes (`L2`), Next.js UI/BFF (`L3`), Auth UI (`US-AUTH-01`), and MVP species seed (`US-SIM-03`).

## 2. Ids in play

| Id | Type | One-line meaning |
| --- | --- | --- |
| `BR-L1-001` / `REQ-L1-001..002` | rule / req | Strict `pnpm` workspace + `@greenspace/contracts` envelopes & 13 error codes |
| `BR-L1-002` / `REQ-L1-003` | rule / req | Zero-dep `@greenspace/sim-engine` (`0..10000` integer bp, zero framework/DOM/DB/`Math.random`) |
| `BR-L1-003..007` / `REQ-L1-004..006` | rule / req | 12 core Drizzle PG16 tables with `0..10000` checks, UKs, player `CASCADE`, catalog `RESTRICT` |
| `BR-L1-008` / `REQ-L1-007..008` | rule / req | FK-free `audit_logs`, `greenspace_app` `REVOKE UPDATE/DELETE`, fail-closed `AUDIT_HMAC_SECRET` (`>=32` chars) |
| `US-L1-001..003` | stories | Map 1-to-1 to `L1-T01`, `L1-T02`, `L1-T03` |

## 3. Acceptance criteria

- [ ] `US-L1-001` (`L1-T01`) — `pnpm typecheck` passes strictly; `@greenspace/contracts` validates envelopes, `0..10000` bp integers, and 13 error HTTP mappings; `@greenspace/sim-engine` has zero runtime deps & zero forbidden imports.
- [ ] `US-L1-002` (`L1-T02`) — Drizzle migrations create 12 core tables; out-of-range `*_bp`/`max_plant_slots` fail (`23514`); multiple `space_templates` share `environment_type` while duplicate `(user_id, almanac_entry_id)` & `(user_id, badge_code)` fail (`23505`); `<16` missing `guardian_consent_at` fails (`23514`); deleting referenced catalog rows fails (`23503`).
- [ ] `US-L1-003` (`L1-T03`) — Non-superuser `greenspace_app` can `INSERT`/`SELECT` on `audit_logs` but fails `UPDATE`/`DELETE` (`42501`); `DELETE FROM users` cascades player records cleanly without touching `audit_logs`; `createAuditPseudonym` returns deterministic 64-hex `HMAC-SHA256` and throws if `AUDIT_HMAC_SECRET` `< 32` chars.

## 4. Contracts

| Surface | Shape | Notes |
| --- | --- | --- |
| `@greenspace/contracts` | `createSuccessEnvelopeSchema(data)`, `ErrorEnvelopeSchema`, `BasisPointsSchema`, `ERROR_CODES`, `ERROR_HTTP_STATUS` | 13 error codes (`ERR_AUTH_001..005`, `ERR_SPACE_001..002`, `ERR_SIM_001..002`, `ERR_CATALOG_001..002`, `ERR_RATE_001`, `ERR_SYS_001`) |
| `@greenspace/sim-engine` | `BP_MIN`, `BP_MAX`, `BasisPoints`, `assertBasisPoints(n)` | Zero runtime deps |
| `apps/api` Drizzle Schema | 13 PG16 tables (`users` .. `scenario_attempts` + `audit_logs`) | `bigint` columns use `{ mode: 'bigint' }`; `audit_logs` has zero FK to `users` |
| `apps/api` Audit HMAC | `createAuditPseudonym(rawId, secret?)`, `AuditConfigError` | `node:crypto` `HMAC-SHA256`; secret `>= 32` chars |

## 5. Files to touch

| Path | Why |
| --- | --- |
| `adr/ADR-ARCH-001-architecture-blueprint.md`, `CONTEXT.md` | Step 3.5 blueprint ADR & Module Map |
| `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `vitest.config.ts`, `.gitignore` | Root workspace, TS strict config & test runner |
| `packages/contracts/**` | Shared Zod envelopes, primitives, 13 error codes & contract tests |
| `packages/sim-engine/**` | Pure TS `sim-engine` skeleton & boundary unit tests |
| `apps/api/{package.json,tsconfig.json,drizzle.config.ts}`, `apps/api/src/infrastructure/{db,audit}/**`, `apps/api/drizzle/**`, `apps/api/test/**` | 13-table Drizzle schema, migrations, `greenspace_app` permissions, HMAC helper & unit/integration tests |
| `docs/features/l1-data-core/README.md`, `docs/architecture/README.md`, `docs/backlog/**` | Gate 4 docs & layer completion status |

## 6. Open questions / assumptions

| Id | Statement | Status |
| --- | --- | --- |
| `ASM-L1-001` | `pnpm test:integration` uses `DATABASE_URL` when set, else spawns an ephemeral local PostgreSQL cluster via `/opt/homebrew/bin/{initdb,pg_ctl}` in `os.tmpdir()` on a free local TCP port (`127.0.0.1`) and cleans up in `afterAll` (Docker daemon is stopped locally) | `confirmed` |
| `ASM-L1-002` | 6–8 MVP plant species roster deferred strictly to `US-SIM-03` | `confirmed` |

## 7. Do not re-derive

- Stack locked (`ADR-001..003`): Node 22 + TS 5 strict + Fastify 5 + Drizzle ORM + PG16 + Zod 3.
- `space_templates` has `UNIQUE (slug)` and **never** `UNIQUE (environment_type)`.
- `audit_logs` has **zero** FK to `users.id` and revokes `UPDATE, DELETE, TRUNCATE` from `PUBLIC` and `greenspace_app`.
