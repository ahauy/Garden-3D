# Requirements Specification — L3 Frontend Shell (`l3-frontend-shell`)

## 1. Purpose & Scope

Deliver the `@greenspace/web` Next.js 15 App Router frontend shell implementing GreenSpace 3D's anti-slop botanical visual tokens (`DESIGN.md`), same-origin `/api/v1/*` BFF rewrite, `vi-VN`/`en-US` localization with automated key-parity verification, `SHELL-01..03` across three responsive viewport bands, global 4-state UX primitives with 13-code localized error recovery, stable-outer-anchor hover physics, `prefers-reduced-motion` hook, and device-local `localStorage` graphics tier storage.

Excludes R3F 3D meshes (`US-WB3-01`), Auth.js forms (`US-AUTH-01`), and feature data views (`US-SPC-*`, `US-EDU-*`, `US-SCN-*`, `US-ADM-*`).

## 2. Functional Requirements (`REQ-L3-001..009`)

| ID | Requirement | Verification |
| --- | --- | --- |
| `REQ-L3-001` | `apps/web` shall configure Next.js 15 App Router + React 19 + TypeScript strict mode (`@greenspace/web`) and build cleanly with `pnpm --filter @greenspace/web build` (and workspace filter `web`) and `pnpm typecheck`. | Build + typecheck |
| `REQ-L3-002` | `apps/web/next.config.ts` shall rewrite `/api/v1/:path*` same-origin to `${API_UPSTREAM_URL}/api/v1/:path*` (default `http://127.0.0.1:4000`, validated URL) so `/api/v1/health` resolves to `apps/api`. | Unit + proxy integration test against real Fastify `apps/api` |
| `REQ-L3-003` | `apps/web/src/styles/tokens.css` and `apps/web/src/app/layout.tsx` shall define all 12 `DESIGN.md` §3 CSS variables with exact hex values, `1px solid #D8D4C8` hairlines, `Newsreader`/`Plus Jakarta Sans`/`JetBrains Mono` typography with Vietnamese subsetting, and `tabular-nums` styling. | Token contract test + build check |
| `REQ-L3-004` | `apps/web/src/i18n/` shall provide `vi-VN` (default) and `en-US` typed message dictionaries, `Intl` formatting helpers (percent from basis points, pH, °C, date), and a runnable parity checker (`pnpm i18n:check`) that exits non-zero on missing, extra, or empty keys. | Unit tests + `pnpm i18n:check` |
| `REQ-L3-005` | `apps/web/src/components/shells/` shall implement `SHELL-01` (`PublicEntryShell`), `SHELL-02` (`WorkbenchShell`), and `SHELL-03` (`AdminStudioShell`) using semantic landmarks (`header`, `nav`, `main`, `aside`), zero gradients/glassmorphism, and 3 responsive bands on `SHELL-02` (`>=1280px`: `220px` rail + `360px` panel; `1024–1279px`: `64px` collapsed rail + `300px` panel with zero horizontal overflow; `<1024px`: bottom nav + collapsible bottom drawer with `>=44x44px` targets). | Component & responsive layout tests |
| `REQ-L3-006` | `apps/web/src/components/ux-states/` shall provide `EmptyState`, `LoadingState` (`aria-busy="true"`, `aria-live="polite"`, CLS-safe skeleton), `ErrorState`, `SuccessState`, and `StableHoverAnchor` (hover listener on stationary outer anchor, inner `120ms cubic-bezier(0.2, 0, 0, 1)` transition). | Component unit tests |
| `REQ-L3-007` | `apps/web/src/components/ux-states/error-mapper.ts` shall map all 13 `ERROR_CODES` from `@greenspace/contracts` (plus unknown fallback) to localized (`vi-VN`/`en-US`) title, recovery message, and typed recovery action without leaking raw stack traces or internal details. | Unit tests covering all 13 codes in both locales + stack-trace redaction test |
| `REQ-L3-008` | `apps/web/src/lib/reduced-motion.ts` shall expose `useReducedMotion()` and `getMotionDurationMs()` observing `(prefers-reduced-motion: reduce)` safely under SSR and CSR and returning `0` duration when reduced motion is active. | Unit tests with mocked `matchMedia` |
| `REQ-L3-009` | `apps/web/src/lib/graphics-prefs.ts` shall persist `GraphicsQualityTier` (`High`, `Balanced`, `Low`, `2D Fallback` via canonical ids `'high' | 'balanced' | 'low' | '2d-fallback'`) in browser `localStorage` (`greenspace.graphics.v1`), isolate corrupted/unavailable storage gracefully with default `'balanced'`, and subscribe cleanly via React hook (`useGraphicsPreference`). | Unit tests covering persistence, corruption, quota/unavailable storage, and cross-listener updates |

## 3. Stories & Acceptance Criteria (`US-L3-001..003`)

- **`US-L3-001` (`L3-T01` — Bootstrap Next.js 15, BFF Proxy & Design Tokens):**
  - Given `apps/web` is installed and configured in the pnpm monorepo, when running `pnpm --filter @greenspace/web build` and `pnpm typecheck`, then both pass with zero errors.
  - Given `apps/web/src/styles/tokens.css`, when inspected, then all 12 `DESIGN.md` §3 hex values, `1px` hairline border, `tabular-nums`, and Vietnamese-capable `Newsreader`/`Plus Jakarta Sans`/`JetBrains Mono` fonts are wired.
  - Given a running Fastify `apps/api` upstream, when `apps/web` proxies `/api/v1/health`, then the same-origin request resolves to `{ data: { status: "ok" }, meta: { request_id } }`.
- **`US-L3-002` (`L3-T02` — Bilingual i18n & Responsive `SHELL-01..03`):**
  - Given `vi-VN` and `en-US` dictionaries, when running the i18n parity check, then missing/extra/empty keys cause a non-zero exit and full parity exits `0`.
  - Given `SHELL-01`, `SHELL-02`, and `SHELL-03`, when rendered, then semantic landmarks exist and `SHELL-02` encodes the 3 responsive bands (`>=1280px` `220px`/`360px`, `1024–1279px` `64px`/`300px` zero horizontal overflow, `<1024px` bottom bar + collapsible bottom drawer with `>=44x44px` interactive controls).
- **`US-L3-003` (`L3-T03` — 4-State UX, 13-Code Error Mapper, Reduced Motion & `localStorage` Graphics Store):**
  - Given `EmptyState`, `LoadingState`, `ErrorState`, `SuccessState`, and `StableHoverAnchor`, when tested, then `aria-busy`, localized 13-code error recovery without stack traces, reduced-motion suppression, and `localStorage` graphics persistence (`High | Balanced | Low | 2D Fallback`) all pass deterministically.

## 4. Non-Functional & Boundary Constraints

- Strict TypeScript (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), ESLint boundary forbidding backend/DB imports in `apps/web`.
- WCAG AA contrast (`>= 4.5:1` text, `>= 3:1` UI), paired icon+text status labels (never color-only), keyboard-accessible controls (`>= 44x44px` mobile targets).
- Minimal dependencies (ponytail ladder): use Next.js 15, React 19, Tailwind CSS v4 (or Tailwind v3 + PostCSS if cleaner with Next 15—selected in Step 4b `plan.md`), typed native TS i18n dictionaries, and Vitest + React Testing Library (`jsdom`).
