# Gate 1 Baseline & Dev Handover — L4 Infra & Quality (`l4-infra-and-quality`)

- **Feature / Layer:** `L4` — Infra & Quality (`docs/backlog/00-platform-layers/L4-infra-and-quality.md`)
- **Lane:** Full (`T1`, `T4`)
- **Inherited Foundation:** `docs/foundation/03-architecture-and-contracts.md`, `docs/foundation/05-quality-and-gate0.md`, `docs/foundation/04-ux-and-screens.md` (`SIGNED-OFF v1.1`), `adr/ADR-001`, `adr/ADR-002`, `L1`/`L2`/`L3` (`done`)
- **Status:** `SIGNED-OFF v1.0` (Auto-signed-off: IEEE 29148 validation passed with `0` structural blockers and `0` open `ASM-`)
- **Signed off by:** Automated Gate 1 Validation (`2026-12-31`)

## Gate 1 Verification Checklist

- [x] Scope delta & lane escalation (`T1`, `T4`) recorded (`00-intake.md`)
- [x] Confirmed evidence & all 6 pillars recorded without re-asking settled rules (`01-elicitation.md`)
- [x] `BR-L4-001..006`, telemetry lifecycle, verification matrix, ERD, boundaries, NFRs defined (`03-domain-model.md`)
- [x] Risk register, contradiction scan, `0` open `ASM-`, MoSCoW scope table recorded (`04-risk-register.md`)
- [x] 4-section `requirements.md` compiled (`REQ-L4-001..009`, `US-L4-001..003` mapping 1-to-1 to `L4-T01..T03`)
- [x] IEEE 29148 8-criterion validation passed with `0` blockers and `0` open `ASM-` (`validation-report.md`, `traceability-matrix.md`)

## Dev Handover Brief (for Step 4b `technical-planning`)

- **Build:**
  1. `L4-T01`: `docker-compose.yml` (PostgreSQL 16 + restricted `greenspace_app` role), `vitest.workspace.ts` + root runner scripts, per-run isolated integration database, ESLint `sim-engine` rule banning `Math.random` + boundary probe test, and `packages/contracts/test-fixtures/**` synthetic botanical fixture factory used by contract/integration tests.
  2. `L4-T02`: `apps/web/playwright.config.ts` + `apps/web/e2e/smoke-a11y.spec.ts` with `@playwright/test` + `@axe-core/playwright` across `1440x900`, `1152x800`, `390x844`.
  3. `L4-T03`: API + web Sentry/OpenTelemetry non-blocking adapters with `2000ms` default flush timeout, PII sanitization, silent drop, bounded queue, injectable transport, and optional Fastify server hooks.
- **Won't-Have:** Cloud IaC/deploy pipelines (`ASM-PROJ-005`), real Sentry/OTel collector provisioning, real 6–8 species botanical roster (`US-SIM-03`), feature E2E journeys, UI redesign.
- **Key Risks/Mitigations:** hanging telemetry → abort timeout; PII leak → sanitizer before enqueue + tests; persistent DB pollution → per-run database create/drop; `Math.random` bypass → property + syntax rules; Playwright browser → cached/installable Chromium.
- **Traceability:** `traceability-matrix.md`; next step: immediately execute `technical-planning` (`spec.md`, `plan.md`, `tasks.md`, `test-plan.md`, `context-pack.md`) and auto-approve Gate 2 after consistency check.

---

## Implementation Closeout Note (Appended Post-Gate 4)

- **Date:** `2026-12-31` · **Status:** `DEV_COMPLETE` (engineering completion; not a deployment claim)
- **Implemented:** All `L4-T01..T03` slices (PG16 Docker Compose + restricted `greenspace_app` role; Vitest workspace + per-run isolated integration DB; `sim-engine` import/`Math.random` ESLint boundary + probes; `@greenspace/contracts/test-fixtures` synthetic botanical/account factories; Playwright + `@axe-core/playwright` 3-viewport smoke/a11y suite; API + browser-safe web non-blocking Sentry/OTel adapters with 2000ms timeout, bounded queue, PII sanitization, silent drop, Fastify hooks). Pre-existing `LocaleSwitchButton` WCAG 2.5.3 defect fixed.
- **Verification:** `docker compose config`, `pnpm lint`, `pnpm typecheck`, `pnpm i18n:check`, `pnpm test:unit` (69), `pnpm test:contract` (11), `pnpm test:web` (52), `pnpm test:integration` (11 ×2 same `DATABASE_URL`, 0 leftover DBs), `pnpm test:e2e` (3/3 viewports) — all PASS.
- **Review:** Gate 3 adversarial `code-reviewer` Round 1 → fixes → Round 2 `APPROVE` with `0` unresolved Critical/High/Medium; `LEAN-001` accepted debt documented with `ponytail:` upgrade path. See `implementation/review-report.md`.
- **Documentation:** `docs/features/l4-infra-and-quality/README.md` + index row in `docs/features/README.md`; `CONTEXT.md` module map updated; shard and queue marked done.
