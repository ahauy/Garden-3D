# Changelog — GreenSpace 3D

All post-sign-off revisions to Gate 0 Foundation and feature baselines are recorded here per `AGENTS.md` §5.

## [Foundation v1.1] — 2026-12-31

Supersedes `Foundation v1.0` following adversarial Gate 0 IEEE 29148 & architecture audit and Project Owner confirmation (Batches 1–3, 2026-12-31).

### Fixed & Hardened
- **Domain & Data (`docs/foundation/02-domain-and-data.md`):**
  - Removed invalid `UK` on `SPACE_TEMPLATE.environment_type` and added `slug UK`, `max_plant_slots`, and bilingual `i18n_content` so Admin CRUD/Archive works across multiple templates per environment.
  - Removed hard DB foreign key between `audit_logs` and `users`, adopting write-time HMAC-SHA256 pseudonyms (`actor_ref`, `entity_ref`) so `REVOKE UPDATE, DELETE ON audit_logs` and 30-day PII hard-delete (`DELETE FROM users`) never deadlock.
  - Added `AUTH_SESSION` (DB-backed session revocation), `GROWING_SPACE.rng_state` & `status`, `PLANT_INSTANCE` integer basis-point fields (`vitality_bp`, `moisture_bp`, `light_bp`, `nutrient_bp`, `pest_bp`, `stress_ticks`, `stage_ticks`, `mature_unlocked`), episode-scoped `DIAGNOSIS_REPORT` (`severity_peak`, `outcome`, `resolved_at`), multi-species `CARE_SCENARIO.allowed_species_ids`, and `SCENARIO_ATTEMPT.growing_space_id` FK.
  - Added dedicated `PlantInstance` Botanical Growth-Stage state machine (`Seed -> Mature` living/harvest lifecycle), locked session-active clock rules (`1s = 10 sim min` with Pause, paused when space inactive/offline, `+6h`/`+24h` Fast-Forward capped at `<= 7 sim days`/batch), clarified `ERR_SPACE_002` allows suboptimal agronomic soil for `poor_soil` learning, and preserved `Player` read access to `Archived` catalog items referenced by existing saves (`Published -> Draft` blocked once referenced via `ERR_CATALOG_002`).
- **Architecture & Contracts (`docs/foundation/03-architecture-and-contracts.md`, `adr/ADR-001..003`):**
  - Locked **Fastify 5** and **Drizzle ORM** (`ASM-PROJ-002` confirmed) and promoted `ADR-001`, `ADR-002`, and `ADR-003` to `Accepted`.
  - Specified same-origin Next.js BFF rewrite (`/api/v1/*` -> `apps/api`) with PostgreSQL-backed `HttpOnly; Secure; SameSite=Lax` cookies and CSRF `Origin`/`Host` verification (`ERR_AUTH_005`).
  - Restored `Concurrency / Throughput` NFR (`100 CCU` / `~30 RPS` at p95 `< 300ms`) and player quotas (`<= 8` active sandbox spaces, `<= 16` plants/space), plus Web Worker execution for `< 100ms` Fast-Forward batches.
- **Product, Privacy, UX & Quality (`docs/foundation/01`, `04`, `05`, `DESIGN.md`, `CONTEXT.md`):**
  - Confirmed quantitative Beta KPI baselines (`ASM-PROJ-001` confirmed) and added anonymized KPI endpoint/panel on `SCR-008` (`GET /api/v1/admin/metrics`) while scoping Admin role bootstrap & support erasure to audited CLI commands (`pnpm admin:*`).
  - Added public unauthenticated `/privacy` & `/terms` (`SCR-011`) for Google OAuth verification, `< 16` Parental Consent Gate (Vietnam Decree `13/2023/NĐ-CP` Art. 20 & COPPA), and 14-day `PendingErasure` recovery screen (`SCR-010`, `POST /api/v1/me/erasure-cancel`).
  - Closed `1024px–1279px` responsive laptop viewport gap, moved `Graphics Quality / 2D Fallback` to device-local `localStorage`, clarified static soil `pH` HUD derivation in `DESIGN.md`, and defined synchronized semantic DOM slot proxies for WebGL `<canvas>` keyboard & `axe-core` WCAG AA verification.

## [Foundation v1.0] — 2026-12-31

- Initial Phase 0 Gate 0 compilation across `docs/foundation/01..05`, `DESIGN.md`, `CONTEXT.md`, and `adr/ADR-001..003`.
