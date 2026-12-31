# Technical Specification — L3 Frontend Shell (`l3-frontend-shell`)

- **Feature / Layer:** `L3` (`l3-frontend-shell`)
- **Baseline:** `.specify/features/l3-frontend-shell/baseline.md` (`SIGNED-OFF v1.0`)
- **Design Read:** `Reading this as: a semi-realistic botanical product-app shell for learners of all ages (Desktop-first), using DESIGN.md warm herbarium tokens, Three Dials (3 / 3 / 7), and 1px hairline structure.`

## 1. Workspace & Package Architecture

- **Package:** `apps/web` (`name: "@greenspace/web"`, `"private": true`, `"type": "module"`)
- **Dependencies:** `next@^15.2.4`, `react@^19.0.0`, `react-dom@^19.0.0`, `@greenspace/contracts: workspace:*`, `@greenspace/sim-engine: workspace:*`
- **Styling:** Tailwind CSS v4 (`tailwindcss`, `@tailwindcss/postcss`, `postcss`) + `apps/web/src/styles/tokens.css` imported by `apps/web/src/app/globals.css`
- **ESLint Boundary (`eslint.config.mjs`):**
  - Ignore `**/.next/**`, `**/next-env.d.ts`.
  - Forbid imports of `fastify`, `fastify/*`, `drizzle-orm`, `drizzle-orm/*`, `pg`, `@greenspace/api` inside `apps/web/**`.

## 2. Same-Origin BFF Proxy Contract (`REQ-L3-001`, `REQ-L3-002`)

- **Helper (`apps/web/src/lib/bff-config.ts`):**
  - `DEFAULT_API_UPSTREAM_URL = 'http://127.0.0.1:4000'`
  - `resolveApiUpstreamUrl(env?: Readonly<Record<string, string | undefined>>): string` — validates `http:`/`https:` URL via `new URL()`, strips trailing slash, rejects invalid/non-HTTP protocols with explicit error.
  - `buildApiRewrites(env?: ...)` — returns `[{ source: '/api/v1/:path*', destination: '${upstream}/api/v1/:path*' }]`.
- **Next Config (`apps/web/next.config.ts`):**
  - `transpilePackages: ['@greenspace/contracts', '@greenspace/sim-engine']`
  - `async rewrites() { return buildApiRewrites(process.env); }`

## 3. Design Tokens & Typography Contract (`REQ-L3-003`)

- **`apps/web/src/styles/tokens.css`:**
  - Defines all 12 `DESIGN.md` §3 `:root` custom properties verbatim (`--bg-canvas: #F7F6F2`, `--bg-surface: #FFFFFF`, `--bg-subtle: #EFECE4`, `--border-hairline: 1px solid #D8D4C8`, `--border-hairline-color: #D8D4C8`, `--text-primary: #1A261F`, `--text-muted: #4E5E54`, `--accent-primary: #245B43`, `--accent-subtle: #E6F1EC`, `--status-success: #236B42`, `--status-warning: #9A5B00`, `--status-error: #B42318`, `--status-info: #1D5B8C`).
  - Defines motion tokens (`--motion-fast: 120ms`, `--motion-drawer: 200ms`, `--motion-ease: cubic-bezier(0.2, 0, 0, 1)`) and `@media (prefers-reduced-motion: reduce)` override setting durations to `0ms`.
  - Defines `.tabular-nums { font-variant-numeric: tabular-nums; }` and `.stable-hover-anchor` / `.stable-hover-inner` hover-physics rules (no Y-axis transform on hover target).
- **`apps/web/src/app/layout.tsx`:**
  - Loads `Newsreader` (`--font-display`, weight `600`, subsets `['latin', 'vietnamese']`), `Plus_Jakarta_Sans` (`--font-body`, weights `['400', '500', '600']`, subsets `['latin', 'vietnamese']`), and `JetBrains_Mono` (`--font-mono`, weight `500`, subsets `['latin', 'vietnamese']`) via `next/font/google` with fallback stacks (`Georgia, serif`, `system-ui, sans-serif`, `ui-monospace, monospace`).
  - Wraps app in `I18nProvider` (default `vi-VN`) with clean `#F7F6F2` canvas and `#1A261F` ink.

## 4. Bilingual i18n & Key Parity (`REQ-L3-004`)

- **Paths:**
  - `apps/web/src/i18n/messages/vi-VN.json`
  - `apps/web/src/i18n/messages/en-US.json`
  - `apps/web/src/i18n/parity.ts` — pure `checkI18nParity(primary, secondary)` returning `{ ok, missingInSecondary, missingInPrimary, emptyInPrimary, emptyInSecondary }`.
  - `apps/web/src/i18n/index.ts` — `SUPPORTED_LOCALES`, `DEFAULT_LOCALE`, `Locale`, `MessageKey`, `getMessages(locale)`, `translate(locale, key, params?)`, `formatBasisPointsPercent(bp, locale)`, `formatSoilPh(ph, locale)`, `formatTemperatureC(celsius, locale)`, `formatShortDate(date, locale)`.
  - `apps/web/src/i18n/context.tsx` — `'use client'` `I18nProvider` & `useI18n()`.
  - `apps/web/scripts/check-i18n-parity.mjs` — standalone Node 22 CLI script comparing `vi-VN.json` and `en-US.json`, exiting `1` with actionable diff on mismatch and `0` on full parity. Exposed via root `pnpm i18n:check`.

## 5. Responsive Layout Shells (`REQ-L3-005`)

- **`apps/web/src/components/shells/PublicEntryShell.tsx` (`SHELL-01`):**
  - `<header>` with brand mark + locale switcher (`vi-VN`/`en-US`), `<main>` centered card (`border-[var(--border-hairline-color)] bg-[var(--bg-surface)]`), `<footer>` links to `/privacy` and `/terms`.
- **`apps/web/src/components/shells/WorkbenchShell.tsx` (`SHELL-02`):**
  - Outer container `min-h-screen w-full overflow-x-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]`.
  - `<header>` top utility bar (`h-14`, `1px` bottom hairline) hosting brand, space switcher slot, simulation clock slot (`tabular-nums`), graphics tier badge, and locale toggle.
  - Desktop/Compact body (`flex min-w-0 flex-1`):
    - `<nav aria-label=...>` left rail: hidden `<1024px`, `lg:flex lg:w-[64px] xl:w-[220px]` (`1px` right hairline, icon-only at `1024–1279px` with `title`/`aria-label`, icon+label at `>=1280px`).
    - `<main className="min-w-0 flex-1">` central 3D/2D canvas viewport.
    - `<aside aria-label=...>` docked right telemetry panel: hidden `<1024px`, `lg:flex lg:w-[300px] xl:w-[360px]` (`1px` left hairline, solid `#FFFFFF` surface, collapsible at `1024–1279px`).
  - Mobile/Tablet Portrait (`<1024px`, `lg:hidden`):
    - Bottom navigation bar (`<nav>`) with `min-h-[44px] min-w-[44px]` interactive targets.
    - Collapsible bottom-sheet telemetry drawer toggled via `aria-expanded` button (`min-h-[44px] min-w-[44px]`), closing cleanly on `Escape` and restoring focus to the toggle button.
- **`apps/web/src/components/shells/AdminStudioShell.tsx` (`SHELL-03`):**
  - `<header>` admin top bar (brand + Admin badge + return-to-workbench link + locale toggle), `<nav>` studio sections (Catalog tabs, Audit Log), anonymized KPI strip (`tabular-nums`), and dense `<main>` + optional `<aside>` editor split.

## 6. Global 4-State UX, 13-Code Error Mapper, Hover Anchor, Reduced Motion & Graphics Store (`REQ-L3-006..009`)

- **`apps/web/src/components/ux-states/error-mapper.ts`:**
  - Imports `ERROR_CODES`, `ERROR_HTTP_STATUS`, `type ErrorCode` from `@greenspace/contracts`.
  - Typed exhaustive `Record<ErrorCode, ...>` mapping all 13 error codes (`ERR_AUTH_001..005`, `ERR_SPACE_001..002`, `ERR_SIM_001..002`, `ERR_CATALOG_001..002`, `ERR_RATE_001`, `ERR_SYS_001`) to recovery action kind (`'sign_in' | 'retry' | 'reload' | 'navigate_spaces' | 'cancel_erasure' | 'switch_2d' | 'fix_input'`) and i18n keys (`vi-VN` & `en-US`).
  - `mapApiErrorToRecovery(error, locale)` accepts `{ code?, requestId?, status? }` or `unknown`; NEVER forwards raw `Error.message` or `Error.stack` to user-visible copy.
- **`apps/web/src/components/ux-states/`:**
  - `EmptyState.tsx`, `LoadingState.tsx` (`aria-busy="true"`, `aria-live="polite"`, fixed skeleton bars), `ErrorState.tsx` (`role="alert"`, localized copy, monospace code & `requestId`, recovery CTA), `SuccessState.tsx` (`role="status"`, `aria-live="polite"`, paired icon+text + optional `tabular-nums` stat), `StableHoverAnchor.tsx`.
- **`apps/web/src/lib/reduced-motion.ts`:**
  - `REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'`
  - `getMotionDurationMs(baseMs: number, reducedMotion: boolean): number`
  - `useReducedMotion(): boolean` (React 19 `useSyncExternalStore` with `() => false` server snapshot).
- **`apps/web/src/lib/graphics-prefs.ts`:**
  - `GRAPHICS_STORAGE_KEY = 'greenspace.graphics.v1'`
  - `GRAPHICS_QUALITY_TIERS = ['high', 'balanced', 'low', '2d-fallback'] as const`
  - `DEFAULT_GRAPHICS_TIER = 'balanced'`
  - `parseGraphicsTier`, `readGraphicsPreference`, `writeGraphicsPreference`, `resetGraphicsPreference`, `subscribeGraphicsPreference`, and `useGraphicsPreference()`.
