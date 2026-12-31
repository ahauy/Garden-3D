# Tasks — L3 Frontend Shell (`l3-frontend-shell`)

- **Status:** `APPROVED`
- **Date:** `2026-12-31`

## Slice 1 — Bootstrap, Same-Origin BFF Proxy & `DESIGN.md` Tokens (`L3-T01`)

- [x] `T-L3-01` Create `apps/web` workspace manifests (`package.json`, `tsconfig.json`, `postcss.config.mjs`, `vitest.config.ts`) and update root `eslint.config.mjs` & `package.json` scripts (`REQ-L3-001`)
- [x] `T-L3-02` Implement `apps/web/src/lib/bff-config.ts` and `apps/web/next.config.ts` same-origin `/api/v1/:path*` rewrite with unit + live Fastify `/api/v1/health` proxy tests (`REQ-L3-002`)
- [x] `T-L3-03` Implement `apps/web/src/styles/tokens.css`, `apps/web/src/app/globals.css`, `apps/web/src/app/layout.tsx`, and `apps/web/src/app/page.tsx` with `DESIGN.md` §3–§5 tokens, typography, and `tabular-nums` + token contract test (`REQ-L3-003`)

## Slice 2 — Bilingual i18n & Responsive `SHELL-01..03` (`L3-T02`)

- [x] `T-L3-04` Author `apps/web/src/i18n/` (`vi-VN.json`, `en-US.json`, `parity.ts`, `index.ts`, `context.tsx`) and `apps/web/scripts/check-i18n-parity.mjs` + parity & formatter unit tests (`REQ-L3-004`)
- [x] `T-L3-05` Implement `PublicEntryShell` (`SHELL-01`), `WorkbenchShell` (`SHELL-02` 3 responsive bands + mobile bottom drawer), and `AdminStudioShell` (`SHELL-03`) + component & responsive layout tests (`REQ-L3-005`)

## Slice 3 — 4-State UX Primitives, Error Mapper, Reduced Motion & Graphics Store (`L3-T03`)

- [x] `T-L3-06` Implement `apps/web/src/lib/reduced-motion.ts` (`useReducedMotion`, `getMotionDurationMs`) and `apps/web/src/lib/graphics-prefs.ts` (`localStorage` store + `useGraphicsPreference`) + unit tests (`REQ-L3-008`, `REQ-L3-009`)
- [x] `T-L3-07` Implement `apps/web/src/components/ux-states/` (`error-mapper.ts` for all 13 `ERROR_CODES`, `StableHoverAnchor`, `EmptyState`, `LoadingState`, `ErrorState`, `SuccessState`) + exhaustive unit & component tests (`REQ-L3-006`, `REQ-L3-007`)
- [x] `T-L3-08` Run full verification suite (`pnpm lint`, `pnpm typecheck`, `pnpm i18n:check`, `pnpm test`, `pnpm --filter @greenspace/web build`, live `/api/v1/health` BFF proxy check)
