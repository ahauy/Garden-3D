# L3 — Frontend Shell (`l3-frontend-shell`)

> **Status**: `DEV_COMPLETE` (Gate 1..4 passed, `2026-12-31`) · **Shard**: [L3-frontend-shell.md](../../backlog/00-platform-layers/L3-frontend-shell.md) · **Spec**: [spec.md](../../../.specify/features/l3-frontend-shell/spec.md)

## 1. What & Why

`L3 — Frontend Shell` establishes the `@greenspace/web` Next.js 15 App Router + React 19 + Tailwind CSS v4 frontend foundation for **GreenSpace 3D** before feature screens and R3F 3D scenes mount:

1. **Next.js 15 Bootstrap, Same-Origin `/api/v1/*` BFF Proxy & `DESIGN.md` Tokens (`L3-T01`)**: Hardened BFF rewrite (`apps/web/next.config.ts` + runtime `apps/web/src/middleware.ts`) forwarding `/api/v1/*` same-origin to `API_UPSTREAM_URL` (default `http://127.0.0.1:4000`, rejecting credentials/query/hash/path-traversal/origin escape), all 12 `:root` palette/hairline tokens (`#F7F6F2`, `#FFFFFF`, `#EFECE4`, `1px solid #D8D4C8`, `#1A261F`, `#4E5E54`, `#245B43`, `#E6F1EC`, `#236B42`, `#9A5B00`, `#B42318`, `#1D5B8C`) in `apps/web/src/styles/tokens.css`, `@layer components` `.stable-hover-anchor` / `.stable-hover-inner` hover physics, Vietnamese-subsetted `Newsreader` / `Plus Jakarta Sans` / `JetBrains Mono` typography, and `tabular-nums` styling.
2. **Bilingual i18n (`vi-VN` / `en-US`) & Responsive `SHELL-01..03` (`L3-T02`)**: Typed `vi-VN` (primary default) and `en-US` message dictionaries (`84` keys), `Intl` formatting helpers, `I18nProvider` syncing `document.documentElement.lang`, CI parity script (`pnpm i18n:check`), and semantic layout shells `PublicEntryShell` (`SHELL-01`), `WorkbenchShell` (`SHELL-02`: `>=1280px` `220px`/`360px`, `1024–1279px` `64px` collapsed rail + collapsible `300px` panel with zero horizontal scroll, `<1024px` bottom nav + collapsible bottom drawer with `>=44x44px` targets and `Escape` focus restoration), and `AdminStudioShell` (`SHELL-03`).
3. **Global 4-State UX Primitives, 13-Code Error Mapper, Reduced Motion & `localStorage` Graphics Store (`L3-T03`)**: `EmptyState`, `LoadingState` (`aria-busy="true"`, `aria-live="polite"`, compositor-only `scaleX` progress bar), `ErrorState` (exhaustive localized mapping for all 13 `ERROR_CODES` from `@greenspace/contracts` with zero raw stack-trace exposure), `SuccessState` (paired badge icons & tones), `StableHoverAnchor`, SSR-safe `useReducedMotion()`, and defensive browser-local `localStorage` graphics tier store (`high` | `balanced` | `low` | `2d-fallback`, key `greenspace.graphics.v1`, with in-memory fallback when storage throws).

## 2. Verification Commands

```bash
pnpm i18n:check
pnpm lint
pnpm typecheck
pnpm --filter @greenspace/web build
pnpm test:web
pnpm test
```

## 3. Architecture & Module Seams

| Path | Responsibility | Key Exports |
| --- | --- | --- |
| [apps/web/src/lib/bff-config.ts](../../../apps/web/src/lib/bff-config.ts) | Validated `API_UPSTREAM_URL` resolver & Next.js `/api/v1/:path*` rewrite builder | `DEFAULT_API_UPSTREAM_URL`, `resolveApiUpstreamUrl`, `buildApiRewrites` |
| [apps/web/src/middleware.ts](../../../apps/web/src/middleware.ts) | Runtime `/api/v1/*` BFF rewrite with prefix/traversal/origin-boundary enforcement | `buildUpstreamApiUrl`, `middleware`, `config` |
| [apps/web/src/styles/tokens.css](../../../apps/web/src/styles/tokens.css) | `DESIGN.md` `:root` tokens, reduced-motion CSS override, `@layer components` hover anchor & typography utilities | CSS custom properties & `.stable-hover-anchor` / `.tabular-nums` |
| [apps/web/src/i18n/index.ts](../../../apps/web/src/i18n/index.ts) | Typed `vi-VN`/`en-US` dictionaries, interpolation, `Intl` telemetry formatters | `SUPPORTED_LOCALES`, `DEFAULT_LOCALE`, `getMessages`, `translate`, `formatBasisPointsPercent`, `formatSoilPh`, `formatTemperatureC` |
| [apps/web/src/i18n/context.tsx](../../../apps/web/src/i18n/context.tsx) | Client locale provider syncing `document.documentElement.lang` | `I18nProvider`, `useI18n` |
| [apps/web/scripts/check-i18n-parity.mjs](../../../apps/web/scripts/check-i18n-parity.mjs) | Standalone CI parity gate exiting `1` on missing/extra/empty locale keys | CLI script (`pnpm i18n:check`) |
| [apps/web/src/components/shells/index.ts](../../../apps/web/src/components/shells/index.ts) | Responsive semantic layout shells (`SHELL-01..03`) using `next/link` and shared `LocaleSwitchButton` | `PublicEntryShell`, `WorkbenchShell`, `AdminStudioShell` |
| [apps/web/src/components/ux-states/index.ts](../../../apps/web/src/components/ux-states/index.ts) | Global 4-state UX primitives, exhaustive 13-code localized error mapper & stable hover wrapper | `EmptyState`, `LoadingState`, `ErrorState`, `SuccessState`, `StableHoverAnchor`, `mapApiErrorToRecovery` |
| [apps/web/src/lib/reduced-motion.ts](../../../apps/web/src/lib/reduced-motion.ts) | SSR-safe `(prefers-reduced-motion: reduce)` store & duration helper | `REDUCED_MOTION_QUERY`, `useReducedMotion`, `getMotionDurationMs` |
| [apps/web/src/lib/graphics-prefs.ts](../../../apps/web/src/lib/graphics-prefs.ts) | Device-local `localStorage` graphics quality store with in-memory fallback | `GRAPHICS_STORAGE_KEY`, `GRAPHICS_QUALITY_TIERS`, `readGraphicsPreference`, `writeGraphicsPreference`, `resetGraphicsPreference`, `useGraphicsPreference` |

## 4. Operational Notes & Boundary Enforcement

- **Strict Frontend-Backend Isolation**: `eslint.config.mjs` forbids `@greenspace/api`, `fastify`, `drizzle-orm`, and `pg` across `apps/web/**/*.{ts,tsx,mjs}`.
- **Immutable Build Compatibility**: `apps/web/src/middleware.ts` reads `API_UPSTREAM_URL` dynamically per request so a single built container image targets local, staging, or production `apps/api` upstreams without rebuilds.
- **No Server Sync for Graphics Quality**: `greenspace.graphics.v1` lives exclusively in browser `localStorage` (falling back to session memory if storage is blocked), keeping weak-GPU `2D Fallback Mode` isolated per device.
