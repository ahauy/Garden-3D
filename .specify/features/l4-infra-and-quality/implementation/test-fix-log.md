# TDD & Fix Log — `l4-infra-and-quality`

- **Date:** `2026-12-31`

| # | Phase / Trigger | Failure Observed | Fix Applied | Re-verification |
| --- | --- | --- | --- | --- |
| 1 | Slice 1 typecheck | `packages/contracts/test-fixtures/index.ts`: TS1117 duplicate object literal property `allowedSpeciesIds` when applying overrides | Destructured `allowedSpeciesIds` separately and assigned cloned array once | `pnpm typecheck` PASS |
| 2 | Slice 1 repeated integration | Fixed rows collided on persistent `DATABASE_URL` | `startIsolatedDatabase()` creates unique database per run and drops with `WITH (FORCE)`; seeds moved to synthetic fixture factories | `pnpm test:integration` ×2 with same `DATABASE_URL` PASS; `0` leftover databases |
| 3 | Slice 2 E2E (all 3 viewports) | axe serious `label-content-name-mismatch` (WCAG 2.5.3) on `LocaleSwitchButton` (`aria-label="Chuyển ngôn ngữ"` omitted visible "English"/"Tiếng Việt") | Accessible name changed to `${t('locale.switch')}: ${nextLocaleLabel}`; L3 unit role queries updated to `/^Chuyển ngôn ngữ:/` | `shells.test.tsx` 7/7 PASS; `pnpm test:e2e` 3/3 PASS |
| 4 | Review Round 1 `SEC-001` | Unmatched paths leaked raw path segments into telemetry labels | `resolveRouteLabel` returns `'<unmatched>'` instead of `normalizePathname(request.url)`; added no-leak test | `pnpm test:unit` PASS |
| 5 | Review Round 1 `REL-001` | `flush` timeout resolved but queued payloads kept sending and timers stayed alive | Queue cancellation on flush timeout clears queue, aborts active send, exits drain cycle; mirrored API/web; added tests asserting one call + aborted signal + no later calls | `pnpm test:unit` (69) / `pnpm test:web` (52) PASS |
| 6 | Review Round 1 `REL-002` | 4xx `ApiError` captured as telemetry errors, risking queue flooding | Skip capture when numeric `statusCode`/`status` < 500; added 401 probe test | `pnpm test:unit` PASS |
| 7 | Review Round 1 `LEAN-001`/`SPEC-001` | Duplicate telemetry core; status docs out of sync; Playwright repetition | `ponytail:` ceiling/upgrade comments in both cores; hoisted Playwright `browserName`/`headless`; closeout docs synced after round-2 approval | Round 2 review `APPROVE`; final verification PASS |
