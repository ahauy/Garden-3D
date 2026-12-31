# Gate 1 Baseline & Dev Handover — L2 Backend Core (`l2-backend-core`)

- **Feature / Layer**: `L2` — Backend Core (`docs/backlog/00-platform-layers/L2-backend-core.md`)
- **Lane**: Full (`T1`, `T3`, `T4`)
- **Inherited Foundation**: `docs/foundation/01..05` (`SIGNED-OFF v1.1`), `adr/ADR-001`, `adr/ADR-003`, `L1` (`done`)
- **Status**: `SIGNED-OFF v1.0` (Auto-signed-off: IEEE 29148 validation passed with `0` structural blockers and `0` open `ASM-`)
- **Signed off date**: `2026-12-31`

## Gate 1 Verification Checklist

- [x] Scope delta & lane escalation (`T1`, `T3`, `T4`) recorded (`00-intake.md`)
- [x] HTTP security pipeline, `BR-L2-001..009`, and hexagonal repository boundaries defined (`03-domain-model.md`)
- [x] 4-section `requirements.md` compiled (`REQ-L2-001..009`, `US-L2-001..003` mapping 1-to-1 to `L2-T01..T03`)
- [x] IEEE 29148 8-criterion validation passed with `0` blockers and `0` open `ASM-` (`validation-report.md`, `traceability-matrix.md`)

## Dev Handover Brief (for Step 3 `technical-planning`)

- **Build**:
  1. `L2-T01`: Fastify 5 server (`apps/api/src/server.ts`), Zod type provider (`fastify-type-provider-zod`), strict CORS allowlist, envelope/error plugin (`apps/api/src/http/plugins/envelope.ts`), `/api/v1/health` (`apps/api/src/http/routes/health.ts`), and DB readiness repository port.
  2. `L2-T02`: PostgreSQL session & `AuthorizationDenied` audit repositories (`apps/api/src/infrastructure/db/repositories/`), DB session + `PendingErasure` + RBAC + BOLA plugin (`apps/api/src/http/plugins/auth-guard.ts`), and CSRF `Origin`/`Host` guard (`apps/api/src/http/plugins/csrf-guard.ts`).
  3. `L2-T03`: 24h `Idempotency-Key` plugin (`apps/api/src/http/plugins/idempotency.ts`), sliding-window rate limiter (`apps/api/src/http/plugins/rate-limit.ts`), and PII-masked Pino logger (`apps/api/src/infrastructure/logging/logger.ts`).
- **Won't-Have**: Auth UI (`US-AUTH-01`), garden/sim routes (`US-SPC-01`, `US-SIM-02`), Admin CRUD (`US-ADM-02`), distributed Redis cluster.
- **Next Step**: Immediately execute Step 4b `technical-planning` (`spec.md`, `plan.md`, `tasks.md`, `context-pack.md`) and auto-approve Gate 2 after consistency check.

---

## Implementation Closeout Note (Appended Post-Gate 4)

- `v1.1` — `2026-12-31` — Implementation complete across 4 slices (`SLICE-L2-01..04`, with `SLICE-L2-02` & `SLICE-L2-03` delegated in parallel). Gate 3 Adversarial Review: `APPROVE` (`0` Critical, `0` High, `0` Medium) after Round 2/3 verification. Gate 4 Docs: [docs/features/l2-backend-core/README.md](../../../docs/features/l2-backend-core/README.md) indexed in [docs/features/README.md](../../../docs/features/README.md).
