# Traceability Matrix — `US-AUTH-01` (`landing-consent-and-signin`)

| Requirement | Business Rule | Acceptance Criteria | Layer | Verification |
| --- | --- | --- | --- | --- |
| `REQ-AUTH-001` | `BR-AUTH-003`, `BR-AUTH-004` | `AC-3` | L1 Data | `apps/api/test/integration/us-auth-01.integration.test.ts` (PG16 migration, Drizzle Auth.js v5 adapter, PII log masking) |
| `REQ-AUTH-002` | `BR-AUTH-002`, `BR-GLOBAL-009` | `AC-2` | L2 Domain / L3 API | Unit + PG16 integration tests (`400 ERR_AUTH_002`, zero `users` rows persisted) |
| `REQ-AUTH-003` | `BR-AUTH-005` | `AC-3`, `AC-4` | L3 API | Unit + integration tests (token hash, single-use expiry -> `400 ERR_AUTH_002`, 2x retry -> `503 ERR_SYS_001`, zero secret leak) |
| `REQ-AUTH-004` | `BR-AUTH-005` | `AC-3`, `AC-4` | L3 API | Unit + integration tests (`5s` timeout abort, invalid state/code -> `400 ERR_AUTH_002`, Email fallback redirect) |
| `REQ-AUTH-005` | `BR-AUTH-003`, `BR-AUTH-004`, `BR-AUTH-006` | `AC-1`, `AC-3` | L3 API | Contract + integration tests (`GET /api/v1/me`, `HttpOnly; Secure; SameSite=Lax`, CSRF `Origin` guard, immediate sign-out revocation) |
| `REQ-AUTH-006` | `BR-AUTH-001`, `BR-GLOBAL-001` | `AC-1` | L3 BFF / L4 UI | Web unit + middleware tests + Playwright E2E redirect assertions |
| `REQ-AUTH-007` | `BR-AUTH-002`, `BR-AUTH-005` | `AC-1`, `AC-2`, `AC-3`, `AC-4` | L4 UI | Web unit tests (`RTL`) + Playwright E2E + `axe-core` (`vi-VN` & `en-US`) |
| `REQ-AUTH-008` | `BR-GLOBAL-001`, `BR-GLOBAL-009` | `AC-1` | L4 UI | Web unit tests + Playwright E2E + `axe-core` on `/privacy` and `/terms` (`vi-VN` & `en-US`) |
