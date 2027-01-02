# Gate 3 Code Review Report — `US-AUTH-02` (`profile-erasure-recovery-and-purge`)

- **Reviewer:** Independent Read-Only `Code Reviewer` Subagent (`research`)
- **Rounds:** `2`
- **Final Verdict:** `APPROVE` (`Critical: 0`, `High: 0`, `Medium: 0`, `Low: 1` non-blocking note)

## Round 1 Findings & Remediation

1. **High #1 (`apps/api/package.json` `job:purge-erasure`):** Updated script to bundle `src/jobs/purge-erasure.ts` via `esbuild` to `dist/jobs/purge-erasure.mjs` and run with `node`; verified live boot without `ERR_MODULE_NOT_FOUND`.
2. **Medium #2 (`ErasureConfirmDialog.tsx`):** Bound `keydown` on `window` for global `Escape` and out-of-dialog `Tab`/`Shift+Tab` trapping, and separated focus management from the `keydown` effect.
3. **Medium #3 (`apps/web/src/lib/idempotency.ts`):** Extracted shared RFC 4122 v4 `createIdempotencyKey()` (`crypto.randomUUID` + `crypto.getRandomValues` fallback).
4. **Medium #4 (`SettingsView.tsx`, `AccountRecoveryView.tsx`):** Routed `ErrorState` `onAction` by `actionKind` and harmonized `401` / `403 ERR_AUTH_004` handling.
5. **Medium #5 (`account-erasure-service.ts`):** Clamped `effectiveBatchSize` against shared `MAX_PURGE_BATCH_SIZE = 500`.
6. **Medium #6 (`me.ts`, `server.ts`, `spec.md`):** Documented `allowPendingErasure: true` idempotency-replay ordering on `POST /api/v1/me/erasure-request` and added `recordAuthorizationDenied(ERR_AUTH_004)` on non-replay `pending_erasure` requests.
7. **Low #7–#11 & `WorkbenchShell.tsx`:** Extracted `purgeBatch`, split `me.ts` route helpers, extracted `GraphicsPreferenceSection` with native radio inputs, added container padding & `focus-visible` outlines, hardened JSON parsing, aligned `spec.md` §4, and replaced ASCII nav glyphs in `WorkbenchShell.tsx` with `aria-hidden="true"` SVGs for `0` `axe-core` violations.
