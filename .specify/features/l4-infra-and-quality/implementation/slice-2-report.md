# Slice 2 Report — `SLICE-L4-02` (`L4-T02`)

- **Date:** `2026-12-31`
- **Status:** `COMPLETE` (3/3 viewport projects pass; pre-existing a11y defect fixed)

## Implemented

- `apps/web/package.json`: added confirmed-stack devDependencies `@playwright/test ^1.66.1` and `@axe-core/playwright ^4.14.1`; added `test:e2e: playwright test`; `pnpm-lock.yaml` updated.
- `apps/web/playwright.config.ts`: `testDir: './e2e'`, `fullyParallel: false`, list reporter, CI-aware `forbidOnly`/`retries`, base URL `http://127.0.0.1:${E2E_PORT ?? 3210}` (validated fallback), `webServer` runs `pnpm exec next dev --hostname 127.0.0.1 --port <port>` with `url` readiness check and `120_000` timeout; 3 headless Chromium projects:
  - `desktop-1440x900` (`1440x900`)
  - `compact-1152x800` (`1152x800`)
  - `mobile-390x844` (`390x844`, `isMobile` + `hasTouch`)
- `apps/web/e2e/smoke-a11y.spec.ts`: navigates `/`, asserts visible `header`/`main`/`footer`, `html[lang="vi-VN"]`, `scrollWidth <= clientWidth`, zero page errors, and `AxeBuilder` with `wcag2a`/`wcag2aa`/`wcag21a`/`wcag21aa` tags reporting zero `critical`/`serious` violations with readable diagnostics.
- `apps/web/tsconfig.json`: includes `playwright.config.ts` and `e2e/**/*.ts` so `pnpm typecheck` covers E2E code.

## Defect found & fixed during slice

Initial E2E run failed all 3 projects with serious axe violation `label-content-name-mismatch` (WCAG 2.5.3) on `LocaleSwitchButton`: `aria-label="Chuyển ngôn ngữ"` omitted the visible button text (`English`/`Tiếng Việt`).

- `apps/web/src/components/shells/LocaleSwitchButton.tsx`: accessible name now `${t('locale.switch')}: ${nextLocaleLabel}`, containing the visible label.
- `apps/web/test/unit/shells.test.tsx`: 3 role-name queries updated to `/^Chuyển ngôn ngữ:/` (matching the new accessible name).

## Verification

| Command | Result | Evidence |
| --- | --- | --- |
| `pnpm --filter @greenspace/web exec vitest run --config vitest.config.ts test/unit/shells.test.tsx` | PASS | 7/7 tests |
| `pnpm --filter @greenspace/web test:e2e` | PASS | 3/3 projects (`desktop-1440x900`, `compact-1152x800`, `mobile-390x844`) in 4.8s; zero Critical/Serious axe violations |
| `pnpm typecheck` (reported by slice worker) | PASS | 4 workspace projects |
| `pnpm exec eslint apps/web/playwright.config.ts apps/web/e2e/smoke-a11y.spec.ts` | PASS | 0 errors |

> Environment note: `pnpm --filter @greenspace/web exec playwright install chromium` downloaded Chromium 1260 into the local Playwright cache for E2E execution; fresh CI/dev environments must run this install once (documented in feature README).
