# Gate 3 Code Review Report — `US-AUTH-01` (`landing-consent-and-signin`)

- **Reviewer:** Independent Read-Only `Code Reviewer` Subagent (`research`)
- **Rounds:** `2`
- **Final Verdict:** `APPROVE` (`Critical: 0`, `High: 0`, `Medium: 0`, `Low: 1` accepted)

## Round 1 Findings & Remediation

1. **Critical #1 (`logger.ts`):** Redacted `token`, `code`, `state`, and `email` query params, `%40`-encoded inline emails, and `gs_oauth_state=` cookie values in `maskSensitiveString`. Verified via unit & PG16 integration assertions.
2. **High #2 (`auth.ts`, `server.ts`):** Resolved `publicBaseUrl` exclusively from explicit config / `AUTH_URL` / `allowedOrigins[0]` (eliminating untrusted `Host` usage) and bound `redirectUri` inside HMAC-signed `SignedOAuthStatePayload`.
3. **High #3 (`SpacesAuthLanding.tsx`):** Added explicit `res.ok` check and error handling on sign-out so failed sign-outs keep the user on `/spaces` with `ErrorState` retry instead of silently redirecting.
4. **Medium #4 (`me.ts`, `auth.ts`):** Added `Cache-Control: no-store` on `GET /api/v1/me` and all `/api/auth/*` responses.
5. **Medium #5 (`auth-proxy.ts`):** Forwarded `x-forwarded-for` and dropped `host` header override.
6. **Medium #6 & Low #11 (`providers.ts`):** Enforced single 5s total OAuth deadline across token + userinfo fetches, wrapped JSON parsing safely, and restricted email retries to `429`/`5xx`/network errors.
7. **Medium #7 (`drizzle/meta/0002_snapshot.json`):** Regenerated authentic Drizzle migration `0002` + snapshot via `drizzle-kit generate`.
8. **Medium #8 (`auth.ts`, `providers.ts`, `auth-proxy.ts`, `LandingAuthView.tsx`, `ParentalConsentFieldset.tsx`):** Decomposed handlers and extracted `ParentalConsentFieldset` to reduce function lengths and nesting depth.
9. **Medium #9 & Low #13–14 (`LandingAuthView.tsx`, `LegalDocumentView.tsx`, `SpacesAuthLanding.tsx`, `en-US.json`, `vi-VN.json`):** Added `w-full` on Google `.stable-hover-anchor`, removed `.stable-hover-inner` from primary CTA in `LegalDocumentView`, updated `<h2>` to `20px/1.25`, and localized `age_gate_mode` display labels.
10. **Low #12 (`auth-session-repository.ts`, `apps/api/package.json`, `drizzle-adapter.ts`):** Removed unused `deleteByTokenHash`, moved `@auth/core` to `devDependencies`, and reused `DisplayNameSchema` in `updateUser`.

## Accepted Low Risk

- **Low #10 (`auth.ts`):** Omitting `age_gate_mode` on `POST /api/auth/email/request` differentiates unregistered (`400 ERR_AUTH_002`) vs existing (`200`) emails — accepted for `AC-2` registration enforcement while allowing returning-user sign-in, mitigated by `auth_erasure` (`10 req/min`) rate limiting.
