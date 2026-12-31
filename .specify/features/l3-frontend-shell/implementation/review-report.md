# Adversarial Code Review Report — L3 Frontend Shell (`l3-frontend-shell`) (Round 2/3 — Final)

**Verdict:** `APPROVE`
**Review Scope:** Incremental Diff (Round 2) verifying all Round 1 findings (`SEC-001`, `UI-001`, `UI-002`, `REL-001`, `REL-002`, `ARCH-001`, `ARCH-002`, `ARCH-003`, `UI-003`, `UI-004`, and Lean items) plus production CSS layer verification
**Reviewed Against:** `.specify/features/l3-frontend-shell/{context-pack.md,spec.md,requirements.md,03-domain-model.md}`, `DESIGN.md`, `docs/foundation/04-ux-and-screens.md`, `CONTEXT.md`
**Verification Executed (Read-Only):**
- `pnpm lint` — **PASS**
- `pnpm typecheck` — **PASS**
- `pnpm i18n:check` — **PASS** (`84` keys matched between `vi-VN` and `en-US`)
- `pnpm test:web` — **PASS** (`6` test files, `38` tests passed)
- `pnpm build:web` — **PASS** (Next.js 15.5.31 static + Edge middleware build)
- Built CSS cascade inspection (`apps/web/.next/static/css/ca31cea617e56092.css`) — **PASS**: `@layer properties`, `@layer theme`, `@layer base`, `@layer components` (offset `12881`), `.stable-hover-inner` (offset `13228`, inside `@layer components`), `@layer utilities` (offset `13640`).
**Visual Check Disclosure:** `Screenshot pass: skipped — no browser tool available`

---

## 1. Previous Findings Resolution Tracker (Round 2/3)

| Finding ID | Category | Previous Issue | Status | Verification Note |
| :--- | :--- | :--- | :---: | :--- |
| `[SEC-001]` | Security (`HIGH`) | BFF `buildUpstreamApiUrl` / `resolveApiUpstreamUrl` scheme-relative host override, traversal & unvalidated URL parts | `RESOLVED` | `bff-config.ts:27-36` rejects credentials/query/hash; `middleware.ts:6-67` validates `/api/v1` prefix, blocks `//`, `\`, `.`/`..` (raw & decoded), enforces origin/base-path invariants, and returns 400 envelope; regression tests in `bff-health-proxy.test.ts:91-114` & `bff-and-tokens.test.ts:34-41`. |
| `[UI-001]` | UI Design (`HIGH`) | Unlayered `.stable-hover-inner` clobbered Tailwind v4 `@layer utilities` active nav styling | `RESOLVED` | `tokens.css:59-102` wraps `.stable-hover-*` and helpers inside `@layer components`; verified in built `ca31cea617e56092.css` (`@layer components` @ 12881 -> `.stable-hover-inner` @ 13228 -> `@layer utilities` @ 13640). |
| `[UI-002]` | UI / Spec (`HIGH`) | Broken desktop `>=1280px` telemetry collapse button with contradictory `aria-expanded` | `RESOLVED` | `WorkbenchShell.tsx:163` adds `xl:hidden` on collapse toggle wrapper (matches `spec.md` §5 compact-band collapsible rule); verified in `shells.test.tsx:96`. |
| `[REL-001]` | Reliability (`MEDIUM`) | Duplicate `telemetryPanel` subtree mounted simultaneously when mobile drawer opens | `RESOLVED` | `WorkbenchShell.tsx:341` passes `isMobileDrawerOpen ? null : telemetryPanel` to desktop aside; verified single mount in `shells.test.tsx:130`. |
| `[REL-002]` | Reliability (`MEDIUM`) | `useGraphicsPreference` failed to update in-memory state when `localStorage` throws | `RESOLVED` | `graphics-prefs.ts:20,62-119` maintains `inMemoryFallbackTier` when storage is blocked/throws; verified in `hooks-and-prefs.test.tsx:276-304`. |
| `[ARCH-001]` | Architecture (`MEDIUM`) | ESLint backend-import boundary covered only `apps/web/src/**/*.{ts,tsx}` and omitted subpath/relative patterns | `RESOLVED` | `eslint.config.mjs:56-75` covers `apps/web/**/*.{ts,tsx,mjs}` and blocks `@greenspace/api/*`, `**/apps/api/**`, `pg/*`. |
| `[ARCH-002]` | Architecture (`MEDIUM`) | Raw `<a href>` links in `SHELL-01..03` caused full reloads resetting `I18nProvider` state | `RESOLVED` | `PublicEntryShell.tsx`, `WorkbenchShell.tsx`, `AdminStudioShell.tsx` use `next/link` for all internal routes. |
| `[ARCH-003]` | Architecture (`MEDIUM`) | `.next/` missing from `.gitignore` | `RESOLVED` | `.gitignore:7` ignores `.next/`. |
| `[UI-003]` | UI / A11y (`MEDIUM`) | `<html lang>` desync on locale switch, sub-44px mobile header link & mobile nav truncation overflow | `RESOLVED` | `i18n/context.tsx:33-37` syncs `document.documentElement.lang` (`shells.test.tsx:37-39`); `WorkbenchShell.tsx:61` adds `min-h-[44px]`; `WorkbenchShell.tsx:226,240` adds `min-w-0` and `max-w-full truncate`. |
| `[UI-004]` | UI / A11y (`LOW`) | Non-compositor `transition-[width]`, hardcoded English `sr-only` error labels & `SuccessState` conflict icon tone | `RESOLVED` | `LoadingState.tsx:65-67` uses `origin-left transition-transform` + `scaleX(...)`; `ErrorState.tsx:81,86` uses localized `ux.error.codeLabel`/`ux.error.httpStatusLabel`; `SuccessState.tsx:24-60,92-119` matches border/icon to badge kind. |
| `[LEAN-001]` | Lean (`LOW`) | Duplicate `ShellGraphicsTier` union & repeated locale-toggle button markup | `RESOLVED` | `WorkbenchShell.tsx:7,11` aliases `GraphicsQualityTier`; `LocaleSwitchButton.tsx` shared across all 3 shells. |
| `[LEAN-002]` | Lean (`LOW`) | Standalone `check-i18n-parity.mjs` duplicates `parity.ts` logic | `ACCEPTED / DEFERRED` | Intentionally kept standalone Node 22 `.mjs` CLI per `spec.md` §4 without TS loader coupling. |

---

## 2. Findings Severity Matrix (Current Open)

| Severity | Pass A (Standards / Security) | Pass B (Spec Fidelity) | Pass C (Lean) | Pass D (UI & A11y) | Total Open | Status |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **CRITICAL** | 0 | 0 | – | 0 | **0** | PASS |
| **HIGH** | 0 | 0 | – | 0 | **0** | PASS |
| **MEDIUM** | 0 | 0 | – | 0 | **0** | PASS |
| **LOW** | 0 | 0 | 0 *(1 deferred)* | 0 | **0** | PASS |

---

## 3. Open Findings Grouped by Category

- 🛡️ **`[SECURITY]`**: No open security issues.
- 🎯 **`[SPEC_FIDELITY]`**: Code satisfies `L3-T01..T03`, `REQ-L3-001..009`, `BR-L3-001..009`, `DESIGN.md`, and `04-ux-and-screens.md`.
- ⚡ **`[RELIABILITY]`**: No open reliability issues.
- 🏗️ **`[ARCHITECTURE]`**: No open architectural issues.
- 🎨 **`[UI_DESIGN]`**: UI pass clean (zero gradients/glassmorphism, 1px hairlines, `@layer components` verified before `@layer utilities`, stable outer hover anchor, compositor-only progress transform, reduced-motion, WCAG AA landmarks/lang/44px targets). `Screenshot pass: skipped — no browser tool available`.
- ✂️ **`[LEAN]`**: Lean already. Ship. (`check-i18n-parity.mjs` standalone script accepted per `spec.md` §4.)

---

## 4. Gate 3 Decision

**Gate 3: PASS (`APPROVE`)** — Zero Critical, High, Medium, or Low blocking findings remain. Ready to proceed to Gate 4 documentation (`CONTEXT.md`, feature README, backlog closeout).
