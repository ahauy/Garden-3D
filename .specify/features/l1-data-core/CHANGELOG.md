# Changelog — Feature `l1-data-core` (`L1` Data Core)

## [v1.1] — 2026-12-31

- Implementation complete via `implementation-orchestrator` (`DEV_COMPLETE`).
- Slices completed: `2` (`SLICE-L1-01` contracts & `sim-engine` boundary; `SLICE-L1-02` 13-table Drizzle PG16 schema, `greenspace_app` role permissions, and write-time `HMAC-SHA256` helper).
- Verification: `pnpm lint`, `pnpm typecheck`, `pnpm test:unit` (`7/7`), `pnpm test:contract` (`7/7`), and `pnpm test:integration` (`4/4` on real PostgreSQL) all green (`18/18` tests).
- Gate 3 Review (`code-reviewer` Round 1/3): `APPROVE` (`0` Critical, `0` High, `0` Medium; `0` fix iterations).
- Gate 4 Docs: Published `docs/features/l1-data-core/README.md` and indexed in `docs/features/README.md`.

## [v1.0] — 2026-12-31

- Gate 1 Domain Baseline signed off (`SIGNED-OFF v1.0`) by Project Owner (`2026-12-31`).
- Locked `REQ-L1-001..008`, `US-L1-001..003`, `BR-L1-001..008`, and `RISK-L1-001..004` for Step 3 `technical-planning`.

## [v1.0-rc1] — 2026-12-31

- Initial Gate 1 Domain Baseline compiled via Macro → Micro Delta inheritance from `docs/foundation/01..05` (`SIGNED-OFF v1.1`) and `docs/backlog/00-platform-layers/L1-data-core.md`.
