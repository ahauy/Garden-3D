---
project: "GreenSpace 3D"
tech-stack:
  language: "TypeScript 5.x (Node.js 22 LTS, strict mode)"
  backend: "Fastify 5 + Shared packages/sim-engine & packages/contracts + Auth.js v5 DB Sessions"
  frontend: "Next.js 15 (App Router + Same-Origin /api/v1/* BFF) + React 19 + Three.js / React Three Fiber + Tailwind CSS"
  database: "PostgreSQL 16+ + Drizzle ORM (append-only audit_logs with REVOKE UPDATE/DELETE)"
  infra: "Docker + GitHub Actions (cloud hosting vendors deferred to /command-devops per ASM-PROJ-005)"
  test: "Vitest (unit, integration, contract) + Playwright + @axe-core/playwright"
git-mode: "team"
foundation-gate0: "SIGNED-OFF v1.1"
schema-version: "2.0"
---

# Product Backlog Index — GreenSpace 3D

> Target path: `docs/backlog/README.md` (`< 150` lines; detailed tasks live in shard files).
> `[x]` marks `DEV_COMPLETE` against confirmed AC — never a production deployment claim.
> Release evidence lives in `docs/releases/<version>.md`.

**Status Legend:** `[ ]` todo (`status: todo`); `[/]` in progress (`in_progress`);
`[!]` blocked / missing decision (`blocked`); `[~]` confirmed deferred (`deferred`);
`[x]` `DEV_COMPLETE` with passing verification (`done`).

## 1. Scope & Foundation Pointer

- **Foundation Suite:** `docs/foundation/01-product-foundation.md`..`05-quality-and-gate0.md` (`SIGNED-OFF v1.1`)
- **Visual System:** `DESIGN.md` (`SIGNED-OFF v1.1`) & `CONTEXT.md`
- **Explicit Won't-Have / Non-Goals:** See `docs/foundation/01-product-foundation.md` §4 (no multiplayer/chat, no monetization/IAP, no native mobile apps, no camera AI/IoT, no Web User-CRM screen, no arcade/idle offline timers).
- **Open Backlog Assumptions:**
  - `ASM-BACKLOG-01` (inherits `ASM-PROJ-003`): Exact 6–8 MVP plant species roster, horticultural citations, and basis-point agronomic threshold tables must be confirmed before executing `US-SIM-03` (`status: blocked` / `[!]`).

## 2. MoSCoW & RICE Epic Summary

| Epic | Outcome | MoSCoW | RICE (Inputs & Score) | Priority | Shard |
| --- | --- | --- | --- | --- | --- |
| `EPIC-01` | Email/Google Auth (BFF + DB sessions + CSRF), `/privacy` & `/terms`, `< 16` Parental Consent Gate, 14d grace / `<= 30d` erasure | `Must` | `unavailable` | `P0` | `epics/EPIC-01-auth-and-privacy/README.md` |
| `EPIC-02` | Personal Sandbox Growing Spaces Hub across 4 environment types (`<= 8` active spaces, `<= 16` plants/space, archive/reset) | `Must` | `unavailable` | `P0` | `epics/EPIC-02-growing-spaces-hub/README.md` |
| `EPIC-03` | Pure TS integer basis-point `sim-engine`, session-active clock, Web Worker Fast-Forward, Command-Batch Replay & MVP seed pack | `Must` | `unavailable` | `P0` | `epics/EPIC-03-deterministic-sim-engine/README.md` |
| `EPIC-04` | Localized episode-scoped Diagnosis Reports (`outcome` tracking) plus idempotent Botanical Almanac & Mastery Badges | `Must` | `unavailable` | `P0` | `epics/EPIC-04-diagnosis-almanac-badges/README.md` |
| `EPIC-05` | Guided Care Scenarios (`allowed_species_ids[]` rescue & matching challenges in isolated scenario spaces) | `Must` | `unavailable` | `P1` | `epics/EPIC-05-guided-care-scenarios/README.md` |
| `EPIC-06` | Admin Botanical Catalog Studio (`SCR-008` + anonymized KPIs) & audited `pnpm admin:*` CLI + `AuditLog` viewer (`SCR-009`) | `Must` | `unavailable` | `P1` | `epics/EPIC-06-admin-content-studio/README.md` |
| `EPIC-07` | Semi-realistic R3F 3D renderer, DOM slot a11y proxy, 3-band responsive telemetry HUD, and `localStorage` `2D Fallback Mode` | `Must` | `unavailable` | `P0` | `epics/EPIC-07-3d-workbench-and-hud/README.md` |

## 3. Dependency DAG

```text
L1-data-core -> L2-backend-core -> L3-frontend-shell -> L4-infra-and-quality
L1-data-core -> US-SIM-01 -> US-SIM-02 (also requires L2, US-SPC-01)
L2-backend-core + L3-frontend-shell -> US-AUTH-01 -> { US-AUTH-02, US-SPC-01 -> US-SPC-02, US-ADM-01 }
US-SIM-02 + L3 -> { US-WB3-01 -> US-WB3-02 -> US-WB3-03 (requires L4), US-EDU-01, US-EDU-02 }
US-SIM-02 + US-EDU-01 -> US-SCN-01 -> US-SCN-02 (requires US-EDU-02) -> US-ADM-02 (requires US-ADM-01, US-EDU-01)
US-SIM-01 + [ASM-BACKLOG-01] -> US-SIM-03 [!]
```

## 4. Ordered Execution Queue

### Platform Layers (`00-platform-layers/`)

- [x] **L1** — `00-platform-layers/L1-data-core.md` (`depends_on: none`)
- [ ] **L2** — `00-platform-layers/L2-backend-core.md` (`depends_on: L1`)
- [ ] **L3** — `00-platform-layers/L3-frontend-shell.md` (`depends_on: L2`)
- [ ] **L4** — `00-platform-layers/L4-infra-and-quality.md` (`depends_on: L1, L2, L3`)

### Feature Stories (`epics/EPIC-*/`)

- [ ] **US-SIM-01** — Pure basis-point botanical `sim-engine` core (`epics/EPIC-03-deterministic-sim-engine/US-SIM-01-pure-basis-point-botanical-engine.md`, `depends_on: L1`)
- [ ] **US-AUTH-01** — Public landing, `/privacy` & `/terms`, Parental Consent Gate & sign-in (`epics/EPIC-01-auth-and-privacy/US-AUTH-01-landing-consent-and-signin.md`, `depends_on: L2, L3`)
- [ ] **US-AUTH-02** — Profile prefs, 14-day `PendingErasure` recovery & 30-day purge job (`epics/EPIC-01-auth-and-privacy/US-AUTH-02-profile-erasure-recovery-and-purge.md`, `depends_on: US-AUTH-01`)
- [ ] **US-SPC-01** — Create & switch personal sandbox `GrowingSpace`s across 4 environments (`epics/EPIC-02-growing-spaces-hub/US-SPC-01-create-and-switch-sandbox-spaces.md`, `depends_on: US-AUTH-01`)
- [ ] **US-SPC-02** — Space health/clock summary cards, soft-archive & space reset (`epics/EPIC-02-growing-spaces-hub/US-SPC-02-space-summary-archive-and-reset.md`, `depends_on: US-SPC-01`)
- [ ] **US-SIM-02** — Session-active clock, Web Worker Fast-Forward & Command-Batch Replay sync (`epics/EPIC-03-deterministic-sim-engine/US-SIM-02-session-clock-fast-forward-and-replay-sync.md`, `depends_on: L2, US-SIM-01, US-SPC-01`)
- [ ] **US-WB3-01** — R3F 3D environments, botanical plant cues & DOM slot keyboard/a11y proxy (`epics/EPIC-07-3d-workbench-and-hud/US-WB3-01-r3f-3d-environments-plant-cues-and-dom-a11y.md`, `depends_on: L3, US-SIM-02`)
- [ ] **US-WB3-02** — Data-rich telemetry HUD & responsive 3-band care controls (`epics/EPIC-07-3d-workbench-and-hud/US-WB3-02-telemetry-hud-and-responsive-care-controls.md`, `depends_on: US-WB3-01`)
- [ ] **US-WB3-03** — WebGL capability probe, device-local quality tiers & `2D Fallback Mode` (`epics/EPIC-07-3d-workbench-and-hud/US-WB3-03-webgl-probe-quality-tiers-and-2d-fallback.md`, `depends_on: US-WB3-02, L4`)
- [ ] **US-EDU-01** — Episode-scoped localized Diagnosis Reports & guided rescue/replant (`epics/EPIC-04-diagnosis-almanac-badges/US-EDU-01-episode-diagnosis-and-guided-rescue.md`, `depends_on: US-SIM-02, L3`)
- [ ] **US-EDU-02** — Idempotent Botanical Almanac unlocks & Mastery Badges gallery (`epics/EPIC-04-diagnosis-almanac-badges/US-EDU-02-botanical-almanac-and-mastery-badges.md`, `depends_on: US-SIM-02, L3`)
- [ ] **US-SCN-01** — Browse & launch Guided Care Scenarios in isolated scenario spaces (`epics/EPIC-05-guided-care-scenarios/US-SCN-01-browse-and-launch-care-scenarios.md`, `depends_on: US-SIM-02, US-EDU-01`)
- [ ] **US-SCN-02** — Evaluate scenario win/fail outcomes & award scenario badges (`epics/EPIC-05-guided-care-scenarios/US-SCN-02-evaluate-scenario-outcomes-and-rewards.md`, `depends_on: US-SCN-01, US-EDU-02`)
- [ ] **US-ADM-01** — Audited `pnpm admin:*` operator CLI & immutable `AuditLog` viewer (`epics/EPIC-06-admin-content-studio/US-ADM-01-operator-cli-and-immutable-audit-viewer.md`, `depends_on: L2, L3, US-AUTH-01`)
- [ ] **US-ADM-02** — Bilingual Catalog Studio & anonymized learning KPI panel (`epics/EPIC-06-admin-content-studio/US-ADM-02-bilingual-catalog-studio-and-kpi-panel.md`, `depends_on: US-ADM-01, US-EDU-01, US-SCN-02`)
- [!] **US-SIM-03** — Author & seed verified 6–8 MVP plant species & space templates (`epics/EPIC-03-deterministic-sim-engine/US-SIM-03-seed-mvp-species-and-space-templates.md`, blocked by `ASM-BACKLOG-01`)

## 5. Definition of Done & Selected Release

- **Fast lane (default):** BA checkpoint in chat, one context, passing tests + self-check, zero unresolved `Critical`.
- **Full lane (any T1–T7 trigger):** Gate 1 baseline + Gate 2 plan/tasks, scoped slices, dual-pass `code-reviewer`, feature README indexed.
- **Lane rule:** Effort/context-budget labels never exempt any layer or story from `AGENTS.md` §2 T1–T7 checks. Git writes require explicit user approval.
- **Selected Release Pointer:** `docs/releases/<version>.md` (created only when a specific release is selected for `RELEASE_READY` / `PRODUCTION_VERIFIED`).
