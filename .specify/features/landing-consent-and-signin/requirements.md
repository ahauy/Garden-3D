# Requirements — `US-AUTH-01` (`landing-consent-and-signin`)

## 1. Objective & Actors

Enable `Guest` learners (`>= 16` self-registering or `< 16` with Parent/Guardian email and explicit consent) to read bilingual legal disclosures (`/privacy`, `/terms`), attest age/guardian consent, authenticate via Email Magic Link or Google OAuth with DB-backed sessions, introspect their session via `GET /api/v1/me`, and sign out with immediate DB revocation (`OBJ-004`, `BR-GLOBAL-001`, `BR-GLOBAL-009`, `ADR-003`).

## 2. Functional Requirements (`REQ-AUTH-###`)

- **`REQ-AUTH-001` (Auth.js v5 Drizzle Schema & Adapter):** Provide additive PostgreSQL tables `auth_accounts` and `auth_verification_tokens` (with `greenspace_app` grants) and wire an Auth.js v5 Drizzle adapter (`@auth/core/adapters`) to `users` and `auth_sessions` storing only SHA-256 `session_token_hash`, `expires_at`, and minimal PII (`email`, `display_name`, `locale`, `age_gate_mode`, `guardian_consent_at`), masking emails (`u***@domain`) in all logs.
- **`REQ-AUTH-002` (Parental Consent Gate Validation):** Enforce `BR-GLOBAL-009` on new user sign-up across Email and Google OAuth flows: require `age_gate_mode` (`self_16_plus` or `guardian_consented`), valid non-email `display_name`, and (for `guardian_consented`) Parent/Guardian email + `guardian_consent_accepted === true`. Reject violations with `400 ERR_AUTH_002` and persist zero `users` rows.
- **`REQ-AUTH-003` (Email Magic Link Auth & Retry/Fallback):** Expose `/api/auth/email/request` and `/api/auth/email/verify` (plus Auth.js v5 adapter integration) using single-use SHA-256 hashed verification tokens (`15m` TTL), `5s` email transport timeout with `2x` retry backoff, returning `503 ERR_SYS_001` on upstream failure and `400 ERR_AUTH_002` on expired/invalid/reused tokens, without leaking secrets or stack traces.
- **`REQ-AUTH-004` (Google OAuth 2.0 Flow & 5s Timeout Fallback):** Expose `/api/auth/google/start` and `/api/auth/google/callback` with signed CSRF `state` cookie, PKCE/code exchange with strict `5s` timeout (`5000ms`), fail-closed validation (`400 ERR_AUTH_002` on invalid callback/state or missing new-user consent), and localized fallback redirect to `/` offering Email sign-in or retry on timeout/outage.
- **`REQ-AUTH-005` (DB Session Cookie, Sign-Out Revocation & `GET /api/v1/me`):** Issue `HttpOnly; Secure; SameSite=Lax; Path=/` session cookie backed by `auth_sessions` row; expose `POST /api/auth/signout` (CSRF-checked, immediate DB deletion + cookie clear) and `GET /api/v1/me` returning the standard Zod success envelope for active and `pending_erasure` users or `401 ERR_AUTH_001` when unauthenticated/revoked.
- **`REQ-AUTH-006` (Public Allowlist & Protected Route Middleware):** Enforce `BR-GLOBAL-001` in `apps/web/src/middleware.ts` and same-origin BFF `/api/auth/*` proxy: allow `/`, `/privacy`, `/terms`, `/api/auth/*`, `/api/v1/health` without auth; redirect unauthenticated requests for `/spaces`, `/scenarios`, `/almanac`, `/settings`, and `/admin/*` to `/`.
- **`REQ-AUTH-007` (`SCR-001` Landing, Auth & Parental Consent Gate UI):** Implement `SCR-001` (`/`) inside `PublicEntryShell` (`SHELL-01`) with `DESIGN.md` warm parchment tokens, `vi-VN`/`en-US` locale toggle, Parental Consent Gate controls, Email Magic Link + Google OAuth actions, and explicit `Empty`/`Loading`/`Error`/`Success` UX states (including `ERR_AUTH_002` inline validation and Google/Email `ERR_SYS_001` fallback guidance), landing authenticated users on `/spaces`.
- **`REQ-AUTH-008` (`SCR-011` Static Bilingual Legal Pages):** Implement static public `/privacy` and `/terms` pages inside `PublicEntryShell` (`SHELL-01`) with full `vi-VN` and `en-US` disclosures of Vietnam Decree `13/2023/NĐ-CP` Art. 20, COPPA, minimal PII collected (zero DOB/phone/avatar), and 14-day `PendingErasure` grace / `<= 30`-day hard-delete SLA.

## 3. Acceptance Criteria

- **`AC-1`:** Unauthenticated `Guest` accesses `/`, `/privacy`, `/terms` in `vi-VN`/`en-US` without auth; `/spaces`, `/scenarios`, `/almanac`, `/settings`, `/admin/*` redirect to `/`; protected `/api/v1/*` returns `401 ERR_AUTH_001`.
- **`AC-2`:** Registration submitted without `self_16_plus` or (`< 16` Parent/Guardian email + explicit guardian consent checkbox) returns `400 ERR_AUTH_002` and persists zero `users` rows.
- **`AC-3`:** Valid `age_gate_mode` + Email or Google OAuth persists only `email`, `display_name`, `locale`, `age_gate_mode`, `guardian_consent_at` (zero DOB/phone/avatar), inserts `auth_sessions` row, sets `HttpOnly; Secure; SameSite=Lax` cookie, and navigates to `/spaces`. Sign-out deletes the `auth_sessions` row immediately.
- **`AC-4`:** Google OAuth timeout (`> 5s`) or Email provider failure (`503 ERR_SYS_001`) renders localized fallback guidance on `SCR-001` (offering Email sign-in or retry) without leaking provider secrets or stack traces.

## 4. Constraints & Exclusions

- `eslint.config.mjs` forbids `drizzle-orm`/`pg`/`@greenspace/api` inside `apps/web`; all DB/Drizzle Auth.js adapter operations live in `apps/api`, exposed same-origin via `apps/web/src/app/api/auth/[...nextauth]/route.ts` and `middleware.ts`.
- Preserve existing L1–L4 tests (`buildApiRewrites`, `buildUpstreamApiUrl`, `EXPECTED_TABLES`, `smoke-a11y.spec.ts`).
