---
layer_id: "L3"
layer: "frontend-shell"
status: "done"
depends_on:
  - "L2"
blocks:
  - "L4"
  - "US-AUTH-01"
  - "US-WB3-01"
  - "US-EDU-01"
  - "US-EDU-02"
  - "US-ADM-01"
traces_to:
  - "docs/foundation/03-architecture-and-contracts.md"
  - "docs/foundation/04-ux-and-screens.md"
  - "DESIGN.md"
  - "adr/ADR-001-web-3d-typescript-stack.md"
  - "adr/ADR-003-auth-and-minimal-pii-all-ages.md"
---

# `L3` — `Frontend Shell`

> Target path: `docs/backlog/00-platform-layers/L3-frontend-shell.md`.
> Establishes the Next.js 15 App Router app, same-origin `/api/v1/*` BFF rewrite,
> `DESIGN.md` tokens, bilingual i18n, 3 layout shells across 3 responsive bands,
> 4-State UX primitives, and device-local graphics store.

## 1. Layer Objective & Scope Fence

- **Objective:** Build the anti-slop botanical frontend shell (`apps/web`) implementing `DESIGN.md` tokens, Three Dials (`3 / 3 / 7`), `vi-VN`/`en-US` localization, `SHELL-01..03` across `>=1280px`, `1024–1279px`, and `<1024px`, and same-origin BFF API proxying.
- **In-Scope:** `apps/web` Next.js 15 + React 19 setup, `/api/v1/*` BFF rewrite to `apps/api`, `:root` CSS tokens & typography (`Newsreader`, `Plus Jakarta Sans`, `JetBrains Mono` `tabular-nums`), `next-intl` (or typed App Router dictionary) `vi-VN`/`en-US` loader + key-parity script, `SHELL-01..03`, global `Empty`/`Loading`/`Error`/`Success` primitives, stable-outer-anchor hover wrapper, `prefers-reduced-motion` hook, and `localStorage` graphics quality store.
- **Out-of-Scope:** R3F 3D meshes/lighting (`US-WB3-01`), Auth sign-in forms (`US-AUTH-01`), and feature data views (`US-SPC-*`, `US-EDU-*`, `US-SCN-*`, `US-ADM-*`).

## 2. Atomic Layer Tasks

- [x] **L3-T01**: Bootstrap Next.js 15 (`apps/web`), same-origin `/api/v1/*` BFF proxy, and `DESIGN.md` tokens & typography
  - **Owned paths:** `apps/web/package.json`, `apps/web/next.config.ts`, `apps/web/src/styles/tokens.css`, `apps/web/src/app/layout.tsx`
  - **Observable exit evidence:** `pnpm --filter web build` and `pnpm typecheck` succeed; CSS tokens match `DESIGN.md` §3–§4 hex values, `1px` hairlines (`#D8D4C8`), Vietnamese diacritics, and `tabular-nums`; `/api/v1/health` resolves same-origin through `apps/web` to `apps/api`.
  - **Depends-on:** `L2`
  - **Notes / Open decisions:** `DESIGN.md` §1–§6 (zero gradients, zero heavy glassmorphism, stable outer hover anchors).

- [x] **L3-T02**: Implement bilingual i18n (`vi-VN` primary, `en-US` secondary) and responsive `SHELL-01`, `SHELL-02`, `SHELL-03`
  - **Owned paths:** `apps/web/src/i18n/**`, `apps/web/src/components/shells/**`
  - **Observable exit evidence:** i18n parity check fails CI if any key is missing between `vi-VN` and `en-US`; `SHELL-02` renders full split workbench at `>=1280px`, `64px` collapsed rail + `300px` panel at `1024–1279px` (zero horizontal scroll), and bottom drawer with `>=44x44px` targets at `<1024px`.
  - **Depends-on:** `L3-T01`
  - **Notes / Open decisions:** `04-ux-and-screens.md` §1 & §4.

- [x] **L3-T03**: Build global 4-State UX components, `ERR_<DOMAIN>_###` localized mapper, `prefers-reduced-motion` hook, and `localStorage` graphics store
  - **Owned paths:** `apps/web/src/components/ux-states/**`, `apps/web/src/lib/graphics-prefs.ts`, `apps/web/src/lib/reduced-motion.ts`
  - **Observable exit evidence:** Component unit tests verify `Empty`, `Loading` (`aria-busy`), `Error` (localized recovery for all 13 `ERR_*` codes without raw stack traces), `Success`, reduced-motion transition suppression, and isolated `localStorage` persistence for `High | Balanced | Low | 2D Fallback`.
  - **Depends-on:** `L3-T02`
  - **Notes / Open decisions:** `04-ux-and-screens.md` §4, `DESIGN.md` §5.

## 3. Layer Exit Evidence (`DEV_COMPLETE`)

Record only observed results before marking `status: done` here and `[x]` in
`docs/backlog/README.md`:

- **Lane & Trigger:** `Full (T1 diff > 250 lines / > 8 files; T4 new @greenspace/web app, BFF rewrite contract, shells & UX primitives)`
- **Verification Executed:** `pnpm i18n:check` (`84` keys matched), `pnpm lint` (PASS, `0` errors), `pnpm typecheck` (PASS across all workspace packages), `pnpm --filter @greenspace/web build` (PASS, Next.js 15.5.31 static + middleware build), `pnpm test` (PASS: `test:unit`, `test:web` 6 files / 38 tests, `test:contract`, `test:integration`), plus live same-origin `GET /api/v1/health` BFF proxy verification.
- **Review / Self-Check:** Gate 3 Adversarial Review (Passes A/B/C/D, Round 2/3): `APPROVE` (`0` Critical, `0` High, `0` Medium, `0` Low open; built CSS `@layer components` < `@layer utilities` verified).
- **Artifacts / Touched Paths:** `apps/web/**`, `eslint.config.mjs`, `package.json`, `.gitignore`, `CONTEXT.md`, `.specify/features/l3-frontend-shell/**`, `docs/features/l3-frontend-shell/README.md`, `docs/features/README.md`, `docs/backlog/00-platform-layers/L3-frontend-shell.md`, `docs/backlog/README.md`.
