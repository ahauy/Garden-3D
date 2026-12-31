# Slice 3 Implementation Report — `SLICE-L3-03`

- **Feature / Layer:** `l3-frontend-shell` (`L3-T03`, `REQ-L3-006..009`)
- **Date:** `2026-12-31`
- **Status:** `PASS`

## Files Created (Owned Scope Only)

- `apps/web/src/lib/reduced-motion.ts` — `REDUCED_MOTION_QUERY`, `getMotionDurationMs`, SSR-safe `useReducedMotion` via React 19 `useSyncExternalStore`.
- `apps/web/src/lib/graphics-prefs.ts` — defensive device-local `localStorage` store (`greenspace.graphics.v1`, `'high' | 'balanced' | 'low' | '2d-fallback'`, default `'balanced'`), `parseGraphicsTier`, `readGraphicsPreference`, `writeGraphicsPreference`, `resetGraphicsPreference`, `subscribeGraphicsPreference`, and `useGraphicsPreference`.
- `apps/web/src/components/ux-states/error-mapper.ts` — exhaustive `Record<ErrorCode, ErrorCodeMeta>` importing `ERROR_CODES` & `ERROR_HTTP_STATUS` from `@greenspace/contracts`, mapping all 13 codes to existing `vi-VN`/`en-US` i18n keys and recovery actions; unwraps `ErrorEnvelope` and never forwards raw `Error.message` or `Error.stack`.
- `apps/web/src/components/ux-states/StableHoverAnchor.tsx` — stationary `.stable-hover-anchor` outer wrapper + `.stable-hover-inner` surface (zero Y-axis translation/scale).
- `apps/web/src/components/ux-states/EmptyState.tsx` — localized empty state with `1px` hairline border, solid surface, and accessible `min-h-[44px]` CTA.
- `apps/web/src/components/ux-states/LoadingState.tsx` — `role="status"`, `aria-busy="true"`, `aria-live="polite"`, fixed skeleton bars, optional `tabular-nums` progress bar, reduced-motion aware.
- `apps/web/src/components/ux-states/ErrorState.tsx` — `role="alert"`, paired icon + localized copy, monospace code/HTTP status/reference ID, recovery CTA, zero stack-trace leakage.
- `apps/web/src/components/ux-states/SuccessState.tsx` — `role="status"`, `aria-live="polite"`, paired icon + localized status badge, optional `tabular-nums` metric & CTA.
- `apps/web/src/components/ux-states/index.ts` — barrel exports.
- `apps/web/test/unit/hooks-and-prefs.test.tsx` — 8 unit/component/SSR tests for `reduced-motion` and `graphics-prefs`.
- `apps/web/test/unit/ux-states.test.tsx` — 8 unit/component tests covering all 13 `ERROR_CODES` in `vi-VN`/`en-US`, stack-leak prevention, 4 UX states, and `StableHoverAnchor`.

## Verification Results

- `pnpm --filter @greenspace/web exec vitest run --config vitest.config.ts test/unit/hooks-and-prefs.test.tsx test/unit/ux-states.test.tsx` — **PASS** (2 files, 16/16 tests passed)
- `pnpm --filter @greenspace/web typecheck` — **PASS** (0 errors)
- `pnpm exec eslint apps/web/src/lib/reduced-motion.ts apps/web/src/lib/graphics-prefs.ts apps/web/src/components/ux-states apps/web/test/unit/ux-states.test.tsx apps/web/test/unit/hooks-and-prefs.test.tsx` — **PASS** (0 errors, 0 warnings)
