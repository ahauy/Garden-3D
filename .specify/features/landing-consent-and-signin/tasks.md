# Tasks — `US-AUTH-01` (`landing-consent-and-signin`)

- **Status:** `COMPLETED (2027-01-02)`

## Slice 1 — Contracts, Data, Auth.js v5 Adapter & API Routes

- [x] `T-AUTH-01` (`L1/Contracts`): Add `packages/contracts/src/auth.ts` (Parental Consent, Email/Google DTOs, `MeProfileSchema`, public/protected route helpers) and export from `packages/contracts/src/index.ts`.
- [x] `T-AUTH-02` (`L1/Data`): Add `auth_accounts` & `auth_verification_tokens` to Drizzle schema + `0002_us_auth_01_auth_tables.sql` migration + `0002_snapshot.json` + `_journal.json` with `greenspace_app` grants; install `@auth/core` in `apps/api`.
- [x] `T-AUTH-03` (`L1/L2`): Implement `apps/api/src/domain/auth/parental-consent.ts`, `apps/api/src/infrastructure/auth/drizzle-adapter.ts` (Auth.js v5 `Adapter`, SHA-256 session/token hashes, minimal PII, masked Pino logging), and extend `AuthSessionRepository` (`findUserProfileById`).
- [x] `T-AUTH-04` (`L3/API`): Implement `apps/api/src/infrastructure/auth/providers.ts` (Email `5s` timeout + `2x` retry -> `503 ERR_SYS_001`; Google OAuth PKCE + `5s` total timeout -> Email fallback), `/api/auth/*` routes, `GET /api/v1/me`, and wire into `createApiServer`.
- [x] `T-AUTH-05` (`L5/API Tests`): Add unit, contract, and real PG16 integration tests covering `AC-1..4`, DB session creation/revocation, CSRF `Origin` checks, PII/token log masking, and mocked Google/Email provider outages.

## Slice 2 — Web BFF Proxy, Route Guards, `SCR-001`, `SCR-011` & E2E

- [x] `T-AUTH-06` (`L3/Web BFF`): Add same-origin `/api/auth/[...nextauth]/route.ts` + `apps/web/src/lib/auth-proxy.ts` and extend `apps/web/src/middleware.ts` to enforce `BR-GLOBAL-001` redirects on `/spaces`, `/scenarios`, `/almanac`, `/settings`, and `/admin/*` while keeping L3 `/api/v1/*` proxy contracts intact.
- [x] `T-AUTH-07` (`L4/i18n & UI`): Add `vi-VN` & `en-US` auth and legal copy (passing `pnpm i18n:check` with 139 keys), implement `SCR-001` (`/`) with Parental Consent Gate & 4 UX states, static `SCR-011` (`/privacy` & `/terms`), and authenticated `/spaces` landing shell with Sign Out.
- [x] `T-AUTH-08` (`L5/Web & E2E`): Add RTL/Vitest unit tests for `SCR-001`, `SCR-011`, `/spaces`, middleware, and `/api/auth/*` proxy, plus Playwright E2E + `axe-core` tests for `SCR-001`, `SCR-011`, redirects, and locale switching (`vi-VN` & `en-US`).
