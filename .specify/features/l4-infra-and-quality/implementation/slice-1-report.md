# Slice 1 Report — `SLICE-L4-01` (`L4-T01`)

- **Date:** `2026-12-31`
- **Status:** `COMPLETE` (TDD red→green; all checks pass)

## Implemented

- `docker-compose.yml`: `postgres:16-alpine` service, healthcheck via `pg_isready`, named volume `greenspace_pgdata`, port `5432:5432`, local dev credentials, mount of `infra/postgres/init-app-role.sql` creating restricted role `greenspace_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`.
- `vitest.workspace.ts`: `unit`, `contract`, `integration` projects (`integration` timeout `60_000`); root `package.json` scripts now `--project unit/contract/integration` plus `test:e2e`.
- `apps/api/test/integration/ephemeral-pg.ts`: when `DATABASE_URL` is set, creates unique `greenspace_test_*`/base-prefixed isolated database per run and drops it with `WITH (FORCE)` in `stop()`; when unset keeps ephemeral `initdb`/`pg_ctl` cluster fallback.
- `eslint.config.mjs`: `packages/sim-engine` block now rejects `Math.random` via `no-restricted-properties` plus `no-restricted-syntax` for dot/computed/`globalThis.Math` variants, in addition to forbidden framework/DB imports.
- `packages/sim-engine/test/boundary-lint.unit.test.ts`: 13 ESLint programmatic probes (7 forbidden imports, 5 `Math.random` variants, 1 clean source pass).
- `packages/contracts/test-fixtures/index.ts`: exported `@greenspace/contracts/test-fixtures`; Zod schemas + pure deterministic builders `createSyntheticAccount`, `createSyntheticPlantSpecies`, `createSyntheticSpaceTemplate`, `createSyntheticCareScenario`, `createSyntheticBotanicalFixtureSet`; `.test` emails only, bilingual `vi-VN`/`en-US` copy, basis points `0..10000`, override non-mutation, `RangeError` on empty scenario inputs; package export + tsconfig include updated.
- `packages/contracts/test/test-fixtures.contract.test.ts`: 4 contract tests covering determinism, uniqueness by suffix, schema validity, bilingual/basis-point invariants, override immutability, invalid override rejection, `RangeError` cases.
- `apps/api/test/unit/infra-config.unit.test.ts`: 3 contract-shape tests for compose, workspace, root scripts.
- `apps/api/test/integration/l1-schema-and-audit.integration.test.ts` and `l2-backend-core.integration.test.ts`: seed users/catalog/scenarios via synthetic fixture factories.

## Verification

| Command | Result | Evidence |
| --- | --- | --- |
| `docker compose config` | PASS (exit 0) | Rendered compose config with `postgres:16-alpine`, healthcheck, volume, port mapping |
| `pnpm lint` | PASS | 0 errors |
| `pnpm typecheck` | PASS | all 4 workspace projects |
| `pnpm test:unit` | PASS | 7 files / 47 tests (incl. 3 infra-config, 13 boundary-lint) |
| `pnpm test:contract` | PASS | 2 files / 11 tests (incl. 4 fixture contract tests) |
| `pnpm test:integration` (ephemeral local PG) | PASS | 2 files / 11 tests |
| `pnpm test:integration` ×2 against same `DATABASE_URL` (local temp PG16) | PASS | run 1 & run 2 exit 0; `0` leftover `greenspace_ci_test_*` databases after runs |
