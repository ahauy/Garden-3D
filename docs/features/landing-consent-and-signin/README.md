# Feature Guide — Public Landing, Parental Consent Gate & Sign-In (`US-AUTH-01`)

- **Story ID:** `US-AUTH-01` (`EPIC-01`)
- **Status:** `DEV_COMPLETE` (`2027-01-02`)
- **Spec & Baseline:** [baseline.md](../../../.specify/features/landing-consent-and-signin/baseline.md) · [spec.md](../../../.specify/features/landing-consent-and-signin/spec.md) · [review-report.md](../../../.specify/features/landing-consent-and-signin/implementation/review-report.md)
- **ADR:** [ADR-003](../../../adr/ADR-003-auth-and-minimal-pii-all-ages.md)

## Overview

Implements mandatory Email Magic Link and Google OAuth 2.0 authentication with PostgreSQL DB-backed sessions, Vietnam Decree `13/2023/NĐ-CP` Art. 20 & COPPA `< 16` Parental Consent Gate, strict minimal PII storage, immediate sign-out session revocation, bilingual (`vi-VN`/`en-US`) `SCR-001` (`/`), static public `SCR-011` (`/privacy`, `/terms`), protected route redirects, and `GET /api/v1/me` session introspection.

## Key Modules

- **`packages/contracts/src/auth.ts`**: Zod schemas (`AgeGateModeSchema`, `DisplayNameSchema`, `EmailAuthRequestSchema`, `GoogleAuthStartRequestSchema`, `MeProfileSchema`) and `BR-GLOBAL-001` page-route classifiers (`isPublicPageRoute`, `isProtectedPageRoute`).
- **`apps/api/drizzle/0002_us_auth_01_auth_tables.sql`**: Additive PostgreSQL migration creating `auth_accounts` and `auth_verification_tokens` with `ON DELETE CASCADE` and `greenspace_app` role grants.
- **`apps/api/src/domain/auth/parental-consent.ts`**: Pure `BR-GLOBAL-009` attestation validator rejecting missing `age_gate_mode` or unchecked `< 16` guardian consent with `400 ERR_AUTH_002`.
- **`apps/api/src/infrastructure/auth/drizzle-adapter.ts`**: Auth.js v5 `Adapter` wired to Drizzle `users`, `auth_sessions`, `auth_accounts`, and `auth_verification_tokens` with SHA-256 token hashing and masked Pino logs.
- **`apps/api/src/infrastructure/auth/providers.ts`**: HTTP Email transport (`5s` timeout, `2x` retry on `429`/`5xx`/network -> `503 ERR_SYS_001`) and Google OAuth PKCE client (`5s` shared total timeout deadline -> Email fallback).
- **`apps/api/src/http/routes/auth.ts` & `me.ts`**: `/api/auth/*` endpoints (`providers`, `email/request`, `email/verify`, `google/start`, `google/callback`, `signout`) with `HttpOnly; Secure; SameSite=Lax` cookies, HMAC-signed `gs_oauth_state`, `Cache-Control: no-store`, and `GET /api/v1/me`.
- **`apps/web/src/lib/auth-proxy.ts` & `apps/web/src/app/api/auth/[...nextauth]/route.ts`**: Same-origin BFF `/api/auth/*` proxy preserving `Set-Cookie` and `Location` redirects without importing DB packages into `apps/web`.
- **`apps/web/src/middleware.ts`**: Preserves `/api/v1/*` proxy & traversal guard while redirecting unauthenticated requests on `/spaces`, `/scenarios`, `/almanac`, `/settings`, and `/admin/*` to `/`.
- **`apps/web/src/components/auth/{LandingAuthView,ParentalConsentFieldset}.tsx`**: `SCR-001` inside `PublicEntryShell` (`SHELL-01`) with `DESIGN.md` warm parchment tokens and all 4 UX states.
- **`apps/web/src/components/legal/LegalDocumentView.tsx` & `apps/web/src/app/{privacy,terms}/page.tsx`**: Static bilingual `SCR-011` legal disclosures.
- **`apps/web/src/components/spaces/SpacesAuthLanding.tsx` & `apps/web/src/app/spaces/page.tsx`**: Authenticated `/spaces` landing shell verifying `GET /api/v1/me` and explicit sign-out error handling.

## Verification

- `pnpm test` (`unit`, `web`, `contract`, `integration` with live PG16): all suites passing.
- `pnpm test:e2e`: 12/12 Playwright + `@axe-core/playwright` checks passing across `1440x900`, `1152x800`, and `390x844` in `vi-VN` and `en-US`.
- `pnpm i18n:check && pnpm lint && pnpm build:web && pnpm typecheck`: clean (`139` matched i18n keys).
