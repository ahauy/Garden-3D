# Technical Specification — `US-AUTH-01` (`landing-consent-and-signin`)

- **Feature Slug:** `landing-consent-and-signin`
- **Traces To:** `REQ-AUTH-001..008`, `BR-GLOBAL-001`, `BR-GLOBAL-009`, `ADR-003`, `DESIGN.md`

## 1. Architecture & Module Boundary

`eslint.config.mjs` enforces zero `drizzle-orm`/`pg`/`@greenspace/api` imports in `apps/web`. Therefore:

- **`packages/contracts`:** Shared Zod auth/profile schemas (`AgeGateModeSchema`, `DisplayNameSchema`, `EmailSignInRequestSchema`, `GoogleStartRequestSchema`, `MeProfileSchema`), `PUBLIC_PAGE_ROUTES`, `PROTECTED_PAGE_PREFIXES`, and route classifiers (`isPublicPageRoute`, `isProtectedPageRoute`).
- **`apps/api`:** Owns PostgreSQL schema + additive migration `0002_us_auth_01_auth_tables.sql`, `@auth/core` Auth.js v5 Drizzle adapter (`createDrizzleAuthAdapter`), `BR-GLOBAL-009` Parental Consent domain rules, Email & Google OAuth provider adapters (`5s` timeout, Email `2x` retry), Fastify `/api/auth/*` routes, and `GET /api/v1/me`.
- **`apps/web`:** Owns same-origin `/api/auth/[...nextauth]/route.ts` BFF proxy forwarding to `apps/api`, `middleware.ts` protected-route redirect guard (preserving existing `/api/v1/*` rewrite & tests), `SCR-001` (`/`), static bilingual `SCR-011` (`/privacy`, `/terms`), and authenticated `/spaces` landing shell.

## 2. Database Delta (`0002_us_auth_01_auth_tables.sql`)

Additive non-breaking tables (preserving all 13 L1 tables & `audit_logs` immutability):

- **`auth_accounts`**: `id` (uuid PK), `user_id` (uuid FK -> `users.id` ON DELETE CASCADE), `provider` (varchar 64), `provider_account_id` (varchar 255), `type` (varchar 32, default `'oauth'`), `created_at` (timestamptz). Unique `(provider, provider_account_id)`, index on `user_id`. Zero raw OAuth access/refresh tokens stored.
- **`auth_verification_tokens`**: `id` (uuid PK), `identifier` (varchar 254), `token_hash` (text UNIQUE), `expires_at` (timestamptz), `age_gate_mode` (`age_gate_mode` nullable), `guardian_consent_accepted` (boolean default false), `display_name` (varchar 64 nullable), `locale` (`locale_code` default `'vi-VN'`), `created_at` (timestamptz). Index on `identifier`.
- **Role Grants:** `GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "auth_accounts", "auth_verification_tokens" TO greenspace_app;`

## 3. API Contracts

| Endpoint | Method | Auth / CSRF / Rate | Request / Query | Response / Error Codes |
| --- | --- | --- | --- | --- |
| `/api/auth/providers` | `GET` | Public / no CSRF / `public` | — | `200 { data: { email: true, google: boolean }, meta }` |
| `/api/auth/email/request` | `POST` | Public / CSRF / `auth_erasure` | `{ email, display_name?, locale, age_gate_mode?, guardian_consent_accepted? }` | `200 { data: { status: 'verification_sent', masked_email }, meta }`; `400 ERR_AUTH_002` on invalid/missing consent; `503 ERR_SYS_001` on email failure |
| `/api/auth/email/verify` | `GET` | Public / GET / `auth_erasure` | `?email=...&token=...` | `302 /spaces` (HTML) or `200 { data: { authenticated: true, redirect_to: '/spaces' }, meta }` (JSON) + `Set-Cookie: HttpOnly; Secure; SameSite=Lax`; `400 ERR_AUTH_002` on expired/invalid/reused token |
| `/api/auth/google/start` | `POST` | Public / CSRF / `auth_erasure` | `{ display_name?, locale, age_gate_mode?, guardian_consent_accepted? }` | `200 { data: { authorization_url }, meta }` + signed state cookie; `400 ERR_AUTH_002` on invalid consent; `503 ERR_SYS_001` if provider disabled |
| `/api/auth/google/callback` | `GET` | Public / GET / `auth_erasure` | `?code=...&state=...` or `?error=...` | `302 /spaces` (HTML) or `200` (JSON) + session cookie; `400 ERR_AUTH_002` on bad state/code or missing new-user consent; `503 ERR_SYS_001` (or `302 /?authError=ERR_SYS_001&fallback=email`) on `> 5s` timeout/outage |
| `/api/auth/signout` | `POST` | Public / CSRF / `auth_erasure` | — | Deletes `auth_sessions` row by SHA-256 `session_token_hash`, clears session cookie, `200 { data: { signed_out: true }, meta }` |
| `/api/v1/me` | `GET` | Session (`active` & `pending_erasure`) / GET / `sync` | — | `200 { data: MeProfile, meta }`; `401 ERR_AUTH_001` if unauthenticated or revoked |

## 4. Cookie, Logging & Security Rules

- **Session Cookie:** `authjs.session-token` (or `__Secure-authjs.session-token` when HTTPS/secure prefix enabled) with `HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000`. Raw token never stored in DB; only `SHA-256` hex digest persisted in `auth_sessions.session_token_hash`.
- **PII Log Masking:** All auth callbacks, verification flows, and sign-out events log via `createApiLogger` + `maskEmail()` (`u***@domain`) and never emit tokens, cookies, `GOOGLE_CLIENT_SECRET`, or `AUTH_EMAIL_API_KEY`.
- **Minimal PII:** `users` stores only `email` (lowercased), `display_name` (sanitized non-email, 1..64 chars), `locale`, `age_gate_mode`, and `guardian_consent_at`. Zero DOB, phone, address, or avatar URL.

## 5. Web UI & Route Specification

- **Public Routes (`BR-GLOBAL-001`):** `/`, `/privacy`, `/terms`, `/api/auth/*`, `/api/v1/health`.
- **Protected Page Redirects (`middleware.ts`):** `/spaces`, `/scenarios`, `/almanac`, `/settings`, `/admin/*` redirect `307` to `/` when no session cookie is present.
- **`SCR-001` (`/`):** Uses `PublicEntryShell` (`SHELL-01`), `DESIGN.md` warm parchment tokens (`#F7F6F2` canvas, `#FFFFFF` card, `1px solid #D8D4C8`), locale toggle, Parental Consent Gate (`self_16_plus` vs `guardian_consented` + Parent/Guardian email + explicit consent checkbox), Email & Google buttons, and `Empty`/`Loading`/`Error`/`Success` UX states.
- **`SCR-011` (`/privacy`, `/terms`):** Static bilingual (`vi-VN`/`en-US`) pages inside `PublicEntryShell` covering Vietnam Decree `13/2023/NĐ-CP` Art. 20, COPPA, minimal PII, and 14d grace / `<= 30d` erasure SLA.
- **Authenticated `/spaces` Landing:** `WorkbenchShell` (`SHELL-02`) verifying `GET /api/v1/me`, showing authenticated learner greeting and explicit Sign Out button.
