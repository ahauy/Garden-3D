# Intake & Lane Escalation — L3 Frontend Shell (`l3-frontend-shell`)

- **Item:** `L3` — Frontend Shell (`docs/backlog/00-platform-layers/L3-frontend-shell.md`)
- **Date:** `2026-12-31`
- **Lane:** `Full`
- **Escalation Triggers:**
  - `T1`: Expected diff exceeds `250` lines and `8` files (new Next.js 15 app workspace, tokens, i18n, 3 responsive layout shells, 4-state UX primitives, hooks/stores, scripts, and tests).
  - `T4`: Introduces new application package (`@greenspace/web`), same-origin `/api/v1/*` BFF rewrite contract, layout shell contracts (`SHELL-01..03`), and shared frontend UX/storage primitives.
- **Dependencies Verified:** `L1` (`done`), `L2` (`done`).
- **Inherited Evidence (Reused Without Re-Elicitation):**
  - `docs/foundation/03-architecture-and-contracts.md` (`SIGNED-OFF v1.1`)
  - `docs/foundation/04-ux-and-screens.md` (`SIGNED-OFF v1.1`)
  - `DESIGN.md` (`SIGNED-OFF v1.1`)
  - `adr/ADR-001-web-3d-typescript-stack.md`
  - `adr/ADR-003-auth-and-minimal-pii-all-ages.md`
  - `packages/contracts/src/errors.ts` (13 canonical `ERR_<DOMAIN>_###` codes)
- **Open Business Assumptions (`ASM-`):** `0` (all stack, visual token, responsive breakpoint, error code, i18n, and `localStorage` graphics rules are settled in signed-off Gate 0 documents).
