# Implementation Plan — L3 Frontend Shell (`l3-frontend-shell`)

- **Status:** `APPROVED` (Auto-approved: pre-Gate-2 consistency check passed — `0` orphan REQs, `0` contradictions, disjoint slice files)
- **Approved Date:** `2026-12-31`

## 1. Vertical Slice Architecture

Execution is split into 3 dependency-ordered slices matching `L3-T01..T03`:

1. **SLICE-L3-01 (`L3-T01` — Bootstrap, BFF Proxy & Tokens):**
   - Create `apps/web/package.json`, `tsconfig.json`, `postcss.config.mjs`, `next.config.ts`, `vitest.config.ts`, `src/lib/bff-config.ts`, `src/styles/tokens.css`, `src/app/globals.css`, `src/app/layout.tsx`, `src/app/page.tsx`.
   - Wire ESLint boundary in root `eslint.config.mjs` and root `package.json` scripts (`i18n:check`, `test:web`, `build:web`).
   - Install workspace deps via `pnpm install` (only Gate 0 confirmed packages + Vitest/RTL test devDeps).
   - Verify: `bff-config` + `tokens` unit tests, live Fastify `/api/v1/health` proxy verification, `pnpm typecheck`, `pnpm --filter @greenspace/web build`.

2. **SLICE-L3-02 (`L3-T02` — Bilingual i18n & Responsive `SHELL-01..03`):**
   - Create `apps/web/src/i18n/{messages/vi-VN.json,messages/en-US.json,parity.ts,index.ts,context.tsx}` and `apps/web/scripts/check-i18n-parity.mjs`.
   - Create `apps/web/src/components/shells/{PublicEntryShell.tsx,WorkbenchShell.tsx,AdminStudioShell.tsx,index.ts}`.
   - Verify: `i18n` + `parity` + `shells` unit/component tests and `pnpm i18n:check`.

3. **SLICE-L3-03 (`L3-T03` — 4-State UX, 13-Code Error Mapper, Reduced Motion & `localStorage` Graphics Store):**
   - Create `apps/web/src/lib/{reduced-motion.ts,graphics-prefs.ts}`.
   - Create `apps/web/src/components/ux-states/{error-mapper.ts,StableHoverAnchor.tsx,EmptyState.tsx,LoadingState.tsx,ErrorState.tsx,SuccessState.tsx,index.ts}`.
   - Wire `apps/web/src/app/page.tsx` cleanly using `PublicEntryShell` + `I18nProvider` (neutral shell smoke view, zero fake data or unrequested marketing copy).
   - Verify: exhaustive 13-code `vi-VN`/`en-US` error mapper tests, 4-state & `StableHoverAnchor` component tests, reduced-motion tests, `localStorage` graphics store tests, plus full `pnpm lint`, `pnpm typecheck`, `pnpm i18n:check`, `pnpm test`, and `pnpm --filter @greenspace/web build`.

## 2. Pre-Gate-2 Consistency Check

- **Orphan REQs:** `0` (`REQ-L3-001..009` all map to tasks in `tasks.md` and tests in `test-plan.md`).
- **Contradictions:** `0` (all tokens, breakpoints, error codes, and boundaries match `DESIGN.md`, `03-architecture-and-contracts.md`, `04-ux-and-screens.md`, and `packages/contracts`).
- **Disjoint Ownership:** `SLICE-L3-01` (`config/styles/app`), `SLICE-L3-02` (`i18n/shells/scripts`), `SLICE-L3-03` (`lib/ux-states`).
