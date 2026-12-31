# Gate 1 Baseline & Dev Handover — L1 Data Core (`l1-data-core`)

- **Feature / Layer**: `L1` — Data Core (`docs/backlog/00-platform-layers/L1-data-core.md`)
- **Lane**: Full (`T1`, `T2`, `T3`, `T4`)
- **Inherited Foundation**: `docs/foundation/01..05` (`SIGNED-OFF v1.1`), `adr/ADR-001..003` (`Accepted`)
- **Status**: `SIGNED-OFF v1.0`
- **Signed off by**: `Project Owner, 2026-12-31`

## Gate 1 Verification Checklist

- [x] Business value & AS-IS / TO-BE / GAP defined (`00-intake.md`, `03-domain-model.md`)
- [x] 6-pillar Macro → Micro Delta elicitation complete with zero silent assumptions (`01-elicitation.md`)
- [x] RBAC DB role split, cascade/restrict ERD topology, and `BR-L1-001..008` modeled (`03-domain-model.md`)
- [x] Contradiction scan, `RISK-L1-001..004`, confirmed `ASM-L1-001..002`, and MoSCoW Won't-Have fence complete (`04-risk-register.md`)
- [x] 4-section `requirements.md` compiled (`REQ-L1-001..008`, `US-L1-001..003` mapping 1-to-1 to `L1-T01..T03`)
- [x] Adversarial IEEE 29148 8-criterion validation passed with `0` structural blockers (`validation-report.md`, `traceability-matrix.md`)

## Dev Handover Brief (for Step 3 `technical-planning`)

- **What is being built**:
  1. `L1-T01`: Root `pnpm` workspace (`apps/*`, `packages/*`), strict `tsconfig.base.json`, `@greenspace/contracts` (standard `{ data, meta }` / `{ error }` Zod envelopes, basis-point `0..10000` schema, 13 `ERR_<DOMAIN>_###` codes + HTTP status map), and zero-dependency `@greenspace/sim-engine` boundary package.
  2. `L1-T02`: Drizzle ORM PostgreSQL 16 schema and SQL migrations in `apps/api` for all 12 core domain/session tables (`users` .. `scenario_attempts`) with integer `0..10000` basis-point checks, multi-template `space_templates.slug` UK (no UK on `environment_type`), `(user_id, almanac_entry_id)` and `(user_id, badge_code)` uniqueness, `ON DELETE CASCADE` on player-owned graph, and `ON DELETE RESTRICT` on catalog references.
  3. `L1-T03`: FK-free append-only `audit_logs` migration, non-superuser runtime role `greenspace_app` (`SELECT, INSERT` granted; `UPDATE, DELETE, TRUNCATE` revoked), and fail-closed `HMAC-SHA256` helper reading `AUDIT_HMAC_SECRET`.
- **Won't-Have (Out-of-Scope)**: Botanical simulation tick math (`US-SIM-01`), Fastify HTTP server/routes (`L2`), Next.js UI/BFF (`L3`), Auth UI (`US-AUTH-01`), and MVP 6–8 plant species seed (`US-SIM-03`).
- **Accepted Risks / Mitigations**: Test `audit_logs` immutability specifically under non-superuser `greenspace_app` role (`RISK-L1-001`); fail closed if `AUDIT_HMAC_SECRET` `< 32` chars (`RISK-L1-002`); use `bigint` mode for 64-bit `rng_state`/sim-minute columns (`RISK-L1-004`).
- **Authoritative References**: [requirements.md](./requirements.md), [traceability-matrix.md](./traceability-matrix.md), [03-domain-model.md](./03-domain-model.md).
- **Next Step**: Upon Gate 1 `SIGNED-OFF v1.0`, run `technical-planning` (`spec.md`, `plan.md`, `tasks.md`, `context-pack.md`) for Gate 2 approval.

---

## Implementation Closeout Note (Appended Post-Gate 4)

- `v1.1` — `2026-12-31` — Implementation complete via `implementation-orchestrator`. Slices: `2` (`SLICE-L1-01`, `SLICE-L1-02`). Gate 3 Review: `APPROVE` (`0` Critical, `0` High, `0` Medium) after `0` fix iterations. Gate 4 Docs: [docs/features/l1-data-core/README.md](../../../docs/features/l1-data-core/README.md) indexed in [docs/features/README.md](../../../docs/features/README.md).
