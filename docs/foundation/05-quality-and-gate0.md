---
project: "GreenSpace 3D"
status: "SIGNED-OFF v1.1"
updated: "2026-12-31"
evidence_sources:
  - "docs/foundation/01-product-foundation.md"
  - "docs/foundation/02-domain-and-data.md"
  - "docs/foundation/03-architecture-and-contracts.md"
  - "docs/foundation/04-ux-and-screens.md"
  - "DESIGN.md"
  - "CHANGELOG.md"
---

# 05 — Quality Strategy, Traceability & Gate 0 Sign-Off

> Target path: `docs/foundation/05-quality-and-gate0.md`.
> Consolidates project-wide verification strategy, cross-document consistency
> audit, root traceability matrix, and the formal Gate 0 sign-off before backlog
> generation.

## 1. Project Test & Verification Strategy

### Verification Tiers

| Tier | Scope | Confirmed Runner / Command | When Executed | Pass Threshold |
| --- | --- | --- | --- | --- |
| Static / Lint / Typecheck | Formatting, ESLint, strict TypeScript (`tsc --noEmit`), module-boundary import checks (`packages/sim-engine` zero framework/float-drift imports), i18n key parity (`vi-VN`/`en-US`) | `pnpm lint && pnpm typecheck` | Every task & PR | Zero errors |
| Unit | Pure `packages/sim-engine` integer basis-point rules (`0..10000`, `BR-GLOBAL-004..007`), seeded `rng_state` Command-Batch determinism up to `10,080` sim-minutes, session-active clock/pause invariants, static soil `pH` derivation, and `StressEpisode` deduplication | `pnpm test:unit` (Vitest) | Every task (TDD) | 100% green; 100% branch coverage on `sim-engine` rules |
| Integration | Drizzle PostgreSQL 16 migrations, DB-backed `auth_sessions` instant revocation, CSRF `Origin` guard (`ERR_AUTH_005`), BOLA/RBAC (`BR-GLOBAL-002`, `BR-GLOBAL-008`), `8-space / 16-plant` quotas (`ERR_SPACE_002`), `Archived` catalog read preservation & `Published -> Draft` reference block (`ERR_CATALOG_002`), optimistic locking (`ERR_SIM_002`), 14-day `PendingErasure` lock/cancel (`ERR_AUTH_004`), 30-day `DELETE FROM users` coexisting with FK-free `REVOKE UPDATE, DELETE ON audit_logs`, and `pnpm admin:*` CLI audit writes | `pnpm test:integration` (Vitest + ephemeral PostgreSQL 16) | Every story touching data, CLI, or API | 100% green |
| Contract | Shared `packages/contracts` Zod DTO validation, standard JSON envelopes, all 13 `ERR_<DOMAIN>_###` mappings, `Idempotency-Key` replay, and mocked Google OAuth / Email provider timeout fallbacks | `pnpm test:contract` (Vitest) | Every API or integration change | 100% green |
| E2E / Accessibility / 3D Perf | Critical journeys (`SCR-001` Parental Consent Gate -> `SCR-002` -> `SCR-003` care & Web Worker Fast-Forward -> `SCR-004` StressEpisode recovery -> `SCR-005` multi-species scenario -> `SCR-006` Almanac -> `SCR-008` KPI/Catalog -> `SCR-010` erasure cancel -> public `SCR-011` `/privacy` & `/terms`), 4 UX states, synchronized DOM slot keyboard navigation + `axe-core` WCAG AA across `>=1280px` / `1024–1279px` / `<1024px`, `localStorage` `2D Fallback Mode`, and `< 4s` cold load | `pnpm test:e2e` (Playwright) | Story / epic completion & PR gate | 100% green; zero Critical/Serious a11y violations |

### Test Data & Privacy Policy

- Use synthetic botanical fixtures (`PlantSpecies`, `SpaceTemplate`, `CareScenario`, synthetic test accounts) only.
- Never copy real player/guardian emails, session tokens, `AUDIT_HMAC_SECRET`, or production DB dumps into tests, fixtures, or screenshots.
- Isolate test DB state per run via transactional rollbacks or ephemeral schemas, including an explicit non-superuser DB role verifying `REVOKE UPDATE, DELETE ON audit_logs`.

### Project Definition of Done (`DEV_COMPLETE`)

- Confirmed acceptance criteria satisfied and all applicable verification tiers pass with observed command output.
- Zero unresolved `Critical` findings (Fast lane: self-check; Full lane: dual-pass `code-reviewer` + UI/a11y/responsive pass when UI changed).
- Complete `vi-VN` and `en-US` localization present for every user-facing UI or catalog addition.
- `DEV_COMPLETE` does **not** claim production release or deployment; release readiness and production verification live per release in `docs/releases/<version>.md`.

## 2. Cross-Document Contradiction & IEEE 29148 Inception Audit (v1.1)

Adversarial audit and hardening executed across `docs/foundation/01..05`, `DESIGN.md`, `CONTEXT.md`, `adr/ADR-001..003`, and `CHANGELOG.md` (2026-12-31):

- [x] **01 <-> 02 Consistency:** All 4 quantitative objectives (`OBJ-001..004`), 3 personas (including `< 16` Guardian-Consented learner), 7 epics (`EPIC-01..07`), and Won't-Have fences (no multiplayer, no IAP, no native app, no IoT, no Web User-CRM bloat) map 1-to-1 to RBAC actors (`Guest`, `Player Active`, `Player PendingErasure`, `Admin`, `Operator CLI`), 13 ERD entities, 4 complete lifecycles (Health/StressEpisode, GrowthStage, Catalog, User 14d-grace/30d-erasure), FK-free immutable `AuditLog`, and `BR-GLOBAL-001..010`. Canonical terms match `CONTEXT.md`.
- [x] **02 <-> 03 Consistency:** `ADR-001..003` are `Accepted` (`Fastify 5` + `Drizzle ORM` locked). Integer basis points (`0..10000`) + persisted `rng_state`/`vitality_bp`/`stress_ticks`/`stage_ticks` + Command-Batch Replay guarantee bit-exact client/server determinism; suboptimal agronomic soil is permitted (`poor_soil` diagnosis) while `ERR_SPACE_002` guards quotas (`8` spaces / `16` plants) and invalid enums; same-origin Next.js BFF + DB `auth_sessions` + CSRF `Origin` check (`ERR_AUTH_005`) guarantee instant session revocation and cross-browser cookie reliability; `100 CCU` (`~30 RPS`) throughput budget is explicitly specified.
- [x] **01..03 <-> 04 & DESIGN Consistency:** All 11 screens (`SCR-001..011`) and 3 layout shells (`SHELL-01..03`) cover every capability without orphans (including public `/privacy` & `/terms` for Google OAuth verification, `/account/recovery` for `PendingErasure`, anonymized KPI panel on `SCR-008`, device-local `localStorage` graphics quality, static derived soil `pH` badge, zero responsive gap across `>=1280px` / `1024–1279px` / `<1024px`, and synchronized DOM slot proxies for `<canvas>` keyboard/`axe-core` compliance).
- [x] **IEEE 29148 8-Criterion Check:** Every objective, global rule, entity lifecycle, API error code, screen contract, and NFR budget is *Necessary, Unambiguous, Complete, Singular, Feasible, Verifiable, Consistent,* and *Traceable*.
- [x] **Zero Blocking Assumptions:** `ASM-PROJ-001` (beta KPI targets) and `ASM-PROJ-002` (`Fastify 5` + `Drizzle ORM`) are `confirmed`. Only three non-blocking external/content assumptions remain open with explicit resolution gates: `ASM-PROJ-003` (6–8 species agronomic table citations before `EPIC-03`/`06` seed), `ASM-PROJ-004` (external legal counsel sign-off before public marketing), and `ASM-PROJ-005` (cloud vendor selection at `/command-devops`).

## 3. Root Traceability Matrix (RTM)

| Business Objective | BR-GLOBAL / ASM-PROJ | Epic ID | Core Entities / Screens | Verification Tier |
| --- | --- | --- | --- | --- |
| `OBJ-001` (`>=50%` mature completion & `>=60%` diagnosis recovery) | `BR-GLOBAL-004`, `BR-GLOBAL-005`, `BR-GLOBAL-006`, `ASM-PROJ-001`, `ASM-PROJ-003` | `EPIC-03`, `EPIC-04`, `EPIC-05`, `EPIC-06` | `PlantSpecies`, `PlantInstance`, `DiagnosisReport`, `CareScenario` / `SCR-003`, `SCR-004`, `SCR-005`, `SCR-008` | Unit (`sim-engine`) + Integration + E2E |
| `OBJ-002` (`>=50%` players active in `>=2` environment types) | `BR-GLOBAL-003`, `BR-GLOBAL-004`, `BR-GLOBAL-005`, `ASM-PROJ-001` | `EPIC-02`, `EPIC-03` | `SpaceTemplate`, `GrowingSpace`, `PlantInstance` / `SCR-002`, `SCR-003`, `SCR-008` | Unit + Integration + E2E |
| `OBJ-003` (`>=40%` scenario completion & `>=2` almanac/badge unlocks) | `BR-GLOBAL-006`, `BR-GLOBAL-007`, `ASM-PROJ-001` | `EPIC-04`, `EPIC-05` | `DiagnosisReport`, `AlmanacEntry`, `AlmanacProgress`, `MasteryBadge`, `CareScenario`, `ScenarioAttempt`, `GrowingSpace` / `SCR-004`, `SCR-005`, `SCR-006`, `SCR-008` | Unit + Integration + E2E |
| `OBJ-004` (`30–60 FPS`, `<4s` load, `100 CCU` `<300ms` p95, all-ages privacy & `<=30d` erasure) | `BR-GLOBAL-001`, `BR-GLOBAL-002`, `BR-GLOBAL-008`, `BR-GLOBAL-009`, `BR-GLOBAL-010`, `ASM-PROJ-002`, `ASM-PROJ-004`, `ASM-PROJ-005` | `EPIC-01`, `EPIC-06`, `EPIC-07` | `User`, `AuthSession`, `AuditLog`, `GrowingSpace` / `SCR-001`, `SCR-003`, `SCR-007`, `SCR-008`, `SCR-009`, `SCR-010`, `SCR-011` (`+ pnpm admin:*` CLI) | Static + Integration + Contract + E2E/A11y/Perf |

## 4. Gate 0 Sign-Off & Revision History

Never edit signed-off foundation content silently; record post-sign-off changes
via a version bump and `CHANGELOG.md` entry (`AGENTS.md` §5).

- **Gate 0 Status:** `SIGNED-OFF v1.1`
- **Signed off by:** `Project Owner, 2026-12-31`
- **Revision History:**
  - `v1.0 (2026-12-31)`: Initial Phase 0 5-document foundation compilation.
  - `v1.1 (2026-12-31)`: Adversarial Gate 0 hardening — resolved ERD/FK/UK & audit immutability conflicts, locked Command-Batch Replay + integer basis points + session-active clock, locked `Fastify 5 + Drizzle ORM` (`ADR-001..003` `Accepted`), added Next.js same-origin BFF + DB sessions + CSRF guard, added `/privacy`, `/terms`, `< 16` Parental Consent Gate (`NĐ 13/2023/NĐ-CP` & COPPA) and 14-day erasure recovery (`SCR-010`), closed responsive/WebGL a11y gaps, and locked beta KPI targets (`CHANGELOG.md`).
- **Next action:** `/command-generate-backlog`
