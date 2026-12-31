# Domain & Frontend Shell Boundary Model — L3 Frontend Shell (`l3-frontend-shell`)

## 1. Scope Delta (AS-IS → TO-BE)

- **AS-IS:** Monorepo has `packages/sim-engine`, `packages/contracts`, and `apps/api` (`L1`, `L2` done). No `apps/web` package exists yet.
- **TO-BE:** `apps/web` (`@greenspace/web`) provides the Next.js 15 App Router + React 19 + Tailwind CSS shell, same-origin `/api/v1/*` BFF rewrite to `apps/api`, `DESIGN.md` semantic tokens and typography, bilingual `vi-VN`/`en-US` typed dictionaries with CI key-parity validation, responsive `SHELL-01..03`, global 4-state UX primitives with 13-code localized error mapping, stable-outer-anchor hover wrapper, `prefers-reduced-motion` hook, and isolated `localStorage` graphics tier store.

## 2. Business Rules (`BR-L3-001..009`)

| Rule ID | Statement | Traces To |
| --- | --- | --- |
| `BR-L3-001` | Browser API calls target same-origin `/api/v1/*` on `apps/web`, rewritten server-side to `API_UPSTREAM_URL` (default `http://127.0.0.1:4000`); `apps/web` never imports `drizzle-orm` or `pg` directly. | `03-architecture-and-contracts.md` §2–§3, `ADR-003` |
| `BR-L3-002` | `:root` CSS tokens match `DESIGN.md` §3 exact hex palette, `1px solid #D8D4C8` hairlines, Three Dials (`3/3/7`), and zero unrequested gradients or heavy glassmorphism. | `DESIGN.md` §2–§3, §6 |
| `BR-L3-003` | Typography loads `Newsreader` (Display), `Plus Jakarta Sans` (Body), and `JetBrains Mono` (Mono) with Vietnamese diacritic support and `tabular-nums` on numeric/telemetry readouts. | `DESIGN.md` §4 |
| `BR-L3-004` | Bilingual i18n supports `vi-VN` (default) and `en-US` with typed keys, `Intl` formatting helpers, and an automated key-parity script that exits non-zero on missing or empty keys. | `04-ux-and-screens.md` §4, `L3-T02` |
| `BR-L3-005` | `SHELL-01`, `SHELL-02`, and `SHELL-03` render semantic landmarks (`header`, `nav`, `main`, `aside`); `SHELL-02` renders `220px` rail + `360px` panel at `>=1280px`, `64px` collapsed rail + `300px` panel at `1024–1279px` (zero horizontal overflow), and bottom nav + collapsible bottom drawer with `>=44x44px` targets at `<1024px`. | `04-ux-and-screens.md` §1 & §4 |
| `BR-L3-006` | Global `Empty`, `Loading` (`aria-busy`, `aria-live="polite"`), `Error`, and `Success` primitives cover all 4 UX states; `Error` maps every `ErrorCode` in `ERROR_CODES` (`13` codes) to localized recovery copy and action without exposing raw stack traces. | `03-architecture-and-contracts.md` §3, `04-ux-and-screens.md` §4 |
| `BR-L3-007` | Stable-outer-anchor hover wrapper binds pointer hover on a non-translating outer element and transitions only inner visual properties at `120ms cubic-bezier(0.2, 0, 0, 1)`. | `DESIGN.md` §5 |
| `BR-L3-008` | `useReducedMotion` detects `(prefers-reduced-motion: reduce)` safely across SSR and CSR and suppresses non-essential transitions when enabled. | `DESIGN.md` §5, `04-ux-and-screens.md` §4 |
| `BR-L3-009` | Graphics quality tier (`high`, `balanced`, `low`, `2d-fallback` — labelled `High | Balanced | Low | 2D Fallback`) persists strictly in browser `localStorage` (`greenspace.graphics.v1`), defaults safely to `balanced` on missing/corrupt storage, and is never persisted in the backend `User` row. | `04-ux-and-screens.md` §4, `L3-T03` |

## 3. Dependency & Module Boundaries

- `apps/web` depends ONLY on `@greenspace/contracts`, `@greenspace/sim-engine`, Next.js 15, React 19, and Tailwind CSS.
- ESLint enforces zero imports of `apps/api`, `fastify`, `drizzle-orm`, or `pg` inside `apps/web`.
- Out-of-scope for `L3`: R3F 3D scene (`US-WB3-01`), Auth.js sign-in forms (`US-AUTH-01`), WebGL GPU capability probe (`US-WB3-03`), and domain feature screens (`US-SPC-*`, `US-EDU-*`, `US-SCN-*`, `US-ADM-*`).
