# Context Pack — `landing-consent-and-signin`

**Phase written:** `2` · **Updated:** `2027-01-02` · **Lane:** `Full`

## 1. Scope

Implement `US-AUTH-01`: Auth.js v5 Drizzle adapter & additive PG16 auth tables, Parental Consent Gate (`BR-GLOBAL-009`), Email Magic Link + Google OAuth (`5s` timeout + fallback) `/api/auth/*` routes, `GET /api/v1/me`, immediate sign-out DB revocation, same-origin web `/api/auth/*` proxy, protected-route middleware redirects, `SCR-001` (`/`), static bilingual `SCR-011` (`/privacy`, `/terms`), and authenticated `/spaces` landing shell. Out of scope: `US-AUTH-02` profile edits/recovery/purge, `US-SPC-01` full spaces hub, `US-ADM-01` CLI/audit UI.

## 2. Ids in play

| Id | Type | One-line meaning |
| --- | --- | --- |
| `BR-GLOBAL-001` | business rule | Public allowlist (`/`, `/privacy`, `/terms`, `/api/auth/*`, `/api/v1/health`); auth + `PendingErasure` guards |
| `BR-GLOBAL-009` | business rule | Minimal PII + `< 16` Parental Consent Gate (`NĐ 13/2023/NĐ-CP` Art. 20 & COPPA) |
| `REQ-AUTH-001..005` | requirement | Drizzle Auth.js v5 adapter, Parental Consent, Email/Google auth, DB sessions, `GET /api/v1/me` |
| `REQ-AUTH-006..008` | requirement | Web `/api/auth/*` proxy, protected route redirects, `SCR-001` (`/`) & `SCR-011` (`/privacy`, `/terms`) |
| `US-AUTH-01` | user story | Authenticate via Email or Google OAuth with All-Ages Parental Consent Gate and Public Legal Pages |

## 3. Acceptance criteria

- [ ] `AC-1` — Public `/`, `/privacy`, `/terms` bilingual without auth; `/spaces`, `/scenarios`, `/almanac`, `/settings`, `/admin/*` redirect to `/`; `/api/v1/*` returns `401 ERR_AUTH_001`.
- [ ] `AC-2` — Registration without `self_16_plus` or (`< 16` guardian email + explicit checkbox) fails with `400 ERR_AUTH_002` and `0` persisted `users` rows.
- [ ] `AC-3` — Valid Email or Google sign-in persists minimal PII only, creates `auth_sessions` row + `HttpOnly; Secure; SameSite=Lax` cookie, lands on `/spaces`; sign-out revokes DB row immediately.
- [ ] `AC-4` — Google OAuth timeout (`> 5s`) or Email outage (`503 ERR_SYS_001`) renders localized fallback guidance on `SCR-001` with zero secret/stack leak.

## 4. Contracts

- `POST /api/auth/email/request`, `GET /api/auth/email/verify`, `POST /api/auth/google/start`, `GET /api/auth/google/callback`, `POST /api/auth/signout`, `GET /api/auth/providers`
- `GET /api/v1/me` -> `{ data: MeProfile, meta: { request_id, next_cursor: null } }`
- `auth_accounts`, `auth_verification_tokens` (additive migration `0002` + `greenspace_app` grants)

## 5. Files to touch

- Slice 1: `packages/contracts/src/{auth,index}.ts`, `apps/api/drizzle/0002_us_auth_01_auth_tables.sql`, `apps/api/drizzle/meta/_journal.json`, `apps/api/src/infrastructure/db/{schema/core,repositories/auth-session-repository}.ts`, `apps/api/src/domain/auth/parental-consent.ts`, `apps/api/src/infrastructure/auth/{drizzle-adapter,providers}.ts`, `apps/api/src/http/routes/{auth,me}.ts`, `apps/api/src/server.ts`, `apps/api/test/{unit,integration}/us-auth-01.*.test.ts`
- Slice 2: `apps/web/src/middleware.ts`, `apps/web/src/app/api/auth/[...nextauth]/route.ts`, `apps/web/src/app/{page,HomeShellView,privacy/page,terms/page,spaces/page}.tsx`, `apps/web/src/components/{auth/LandingAuthView,legal/LegalDocumentView,spaces/SpacesAuthLanding}.tsx`, `apps/web/src/i18n/messages/{en-US,vi-VN}.json`, `apps/web/test/unit/us-auth-01-web.test.tsx`, `apps/web/e2e/auth-and-legal.spec.ts`

## 6. Open questions / assumptions

None (`ASM-PROJ-004` is pre-marketing only).

## 7. Do not re-derive

- `apps/web` MUST NOT import `drizzle-orm`, `pg`, or `@greenspace/api` (`eslint.config.mjs`).
- Keep `buildApiRewrites` and `buildUpstreamApiUrl` compatible with L3 tests.
- Follow `DESIGN.md` warm parchment tokens (`#F7F6F2`, `#FFFFFF`, `1px solid #D8D4C8`, `#245B43`), zero gradients/glassmorphism.
