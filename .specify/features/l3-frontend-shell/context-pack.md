# Context Pack — `l3-frontend-shell`

**Phase written:** `2` · **Updated:** `2026-12-31` · **Lane:** `Full`

---

## 1. Scope

Build `@greenspace/web` (`apps/web`): Next.js 15 App Router + React 19 + Tailwind CSS v4 frontend shell, same-origin `/api/v1/*` BFF rewrite to `apps/api`, `DESIGN.md` `:root` tokens and Vietnamese-capable typography (`Newsreader`, `Plus Jakarta Sans`, `JetBrains Mono`, `tabular-nums`), typed `vi-VN`/`en-US` i18n with CI parity script, responsive semantic `SHELL-01..03` across `>=1280px`/`1024–1279px`/`<1024px`, global 4-state UX primitives (`Empty`, `Loading`, `Error` mapping all 13 `ERROR_CODES`, `Success`), `StableHoverAnchor`, `useReducedMotion`, and `localStorage` graphics quality store. Out of scope: R3F 3D scene (`US-WB3-01`), Auth forms (`US-AUTH-01`), WebGL probe (`US-WB3-03`), feature screens.

## 2. Ids in play

| Id | Type | One-line meaning |
| --- | --- | --- |
| `BR-L3-001`..`009` | business rules | BFF rewrite, `DESIGN.md` tokens/typography, bilingual parity, `SHELL-01..03` 3 bands, 4-state UX + 13 `ERR_*`, hover anchor, reduced motion, `localStorage` graphics |
| `REQ-L3-001`..`009` | requirements | Verifiable frontend shell contracts mapping 1-to-1 to `L3-T01..T03` |
| `US-L3-001`..`003` | stories | `L3-T01` bootstrap/tokens/BFF, `L3-T02` i18n & shells, `L3-T03` 4-state UX, reduced motion & graphics store |

## 3. Acceptance criteria

- [ ] `US-L3-001` — `pnpm --filter @greenspace/web build` & `pnpm typecheck` pass; `tokens.css` matches all 12 `DESIGN.md` hex values + `1px` hairlines + `tabular-nums`; `/api/v1/health` resolves same-origin to `apps/api`.
- [ ] `US-L3-002` — `pnpm i18n:check` fails on missing/empty keys and passes on parity; `SHELL-01..03` render semantic landmarks and `SHELL-02` encodes `220px/360px` (`>=1280px`), `64px/300px` zero-overflow (`1024–1279px`), and bottom drawer `>=44x44px` (`<1024px`).
- [ ] `US-L3-003` — Unit/component tests verify `Empty`, `Loading` (`aria-busy`), `Error` (all 13 `ERROR_CODES` in `vi-VN`/`en-US`, no stack traces), `Success`, `StableHoverAnchor`, `useReducedMotion`, and `localStorage` persistence for `high | balanced | low | 2d-fallback`.

## 4. Contracts

| Surface | Shape | Notes |
| --- | --- | --- |
| BFF Rewrite | `/api/v1/:path*` -> `${API_UPSTREAM_URL}/api/v1/:path*` | Default `http://127.0.0.1:4000`, validated HTTP(S) |
| Error Mapper | `Record<ErrorCode, LocalizedErrorMeta>` (`13` codes) | Imports `ERROR_CODES` from `@greenspace/contracts` |
| Graphics Store | `localStorage['greenspace.graphics.v1']` -> `'high' \| 'balanced' \| 'low' \| '2d-fallback'` | Default `'balanced'`; never sent to server `User` row |

## 5. Files to touch

| Path | Why |
| --- | --- |
| `apps/web/**` | Next.js 15 app, styles, i18n, shells, UX states, libs, parity script, tests |
| `eslint.config.mjs`, `package.json` | Ignore `.next`, forbid backend imports in `apps/web`, wire `i18n:check`/`test:web`/`build:web` |
| `CONTEXT.md`, `docs/features/l3-frontend-shell/README.md`, `docs/features/README.md` | Gate 4 docs & module map update |
| `docs/backlog/00-platform-layers/L3-frontend-shell.md`, `docs/backlog/README.md` | Closeout `[x]` / `status: done` |

## 6. Open questions / assumptions

None (`0` open `ASM-`).

## 7. Do not re-derive

- Three Dials `3 / 3 / 7`; zero unrequested gradients, zero heavy glassmorphism, `1px solid #D8D4C8` hairlines.
- Hover listeners stay on stationary outer anchors (`120ms cubic-bezier(0.2, 0, 0, 1)`).
- Primary locale is `vi-VN`, secondary is `en-US`; graphics quality is strictly device-local `localStorage`.
