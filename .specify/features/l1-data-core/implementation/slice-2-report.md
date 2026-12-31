### Slice result: SLICE-L1-02

**Files changed**:
- `apps/api/drizzle.config.ts`
- `apps/api/src/infrastructure/audit/{hmac.ts,index.ts}`
- `apps/api/src/infrastructure/db/{client.ts,migrate.ts,index.ts}`
- `apps/api/src/infrastructure/db/schema/{enums.ts,core.ts,audit-logs.ts,index.ts}`
- `apps/api/drizzle/{0000_l1_core_schema.sql,0001_l1_audit_logs_permissions.sql,meta/*}`
- `apps/api/test/unit/audit-hmac.unit.test.ts`
- `apps/api/test/integration/{ephemeral-pg.ts,l1-schema-and-audit.integration.test.ts}`

**REQ/BR implemented**: `REQ-L1-004`, `REQ-L1-005`, `REQ-L1-006`, `REQ-L1-007`, `REQ-L1-008`, `BR-L1-003..008` (`US-L1-002`, `US-L1-003`)

**Deviations from spec, if any**:
- Subagent `slice-implementer` (`128d52c8`) hit `429 RESOURCE_EXHAUSTED` before writing files; executed inline per `AGENTS.md` §4 fallback with strict TDD (`RED -> GREEN -> VERIFY`).
- Used SQL default `sql\`0\`` on `growing_spaces.sim_clock_minutes` (`bigint` mode) and `Bundler` module resolution so `drizzle-kit generate` serializes snapshots cleanly.

**Tests added**:
- `TC-L1-07` (`apps/api/test/unit/audit-hmac.unit.test.ts`)
- `TC-L1-03`, `TC-L1-04`, `TC-L1-05`, `TC-L1-06` (`apps/api/test/integration/l1-schema-and-audit.integration.test.ts`)
