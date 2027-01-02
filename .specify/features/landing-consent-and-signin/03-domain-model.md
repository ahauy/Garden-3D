# Domain Model — `US-AUTH-01` (`landing-consent-and-signin`)

## 1. AS-IS / TO-BE / GAP

| Dimension | AS-IS (`L1`–`L4`) | TO-BE (`US-AUTH-01`) | GAP |
| --- | --- | --- | --- |
| Schema & Adapter | `users` and `auth_sessions` tables exist; read-only `AuthSessionRepository` resolves `session_token_hash` | Additive `auth_accounts` + `auth_verification_tokens` tables; Auth.js v5 Drizzle adapter + write-side `AuthSessionRepository` (`create`, `deleteByTokenHash`, `findProfileById`) | Add migration `0002`, Drizzle schemas, adapter, and repository methods |
| Auth Endpoints | `/api/v1/health` only; CSRF + rate-limit + session guard plugins active | `/api/auth/*` (Email magic link request/verify, Google OAuth start/callback with 5s timeout, Sign-Out, session/providers) + `GET /api/v1/me` | Implement auth service, Fastify `/api/auth/*` & `/api/v1/me` routes, and Next.js `/api/auth/*` same-origin BFF proxy |
| Web Routes & UI | `/` shows shell placeholder; `/privacy`, `/terms`, `/spaces` missing; middleware only proxies `/api/v1/*` | `SCR-001` (`/`) auth + Parental Consent Gate, static `SCR-011` (`/privacy`, `/terms`), protected-route redirect middleware, authenticated `/spaces` landing | Implement middleware route guard, `SCR-001`, `SCR-011`, `/spaces` shell, bilingual copy, E2E + axe tests |

## 2. Authentication & Consent State Machine

```mermaid
stateDiagram-v2
  [*] --> Guest : visit_public_route
  Guest --> ValidationFailed : submit_missing_consent [400 ERR_AUTH_002; zero User row]
  Guest --> VerificationPending : submit_valid_email_magic_link [token_hash stored; email sent]
  Guest --> ProviderUnavailable : upstream_email_or_google_timeout [503 ERR_SYS_001 or Google fallback]
  VerificationPending --> Authenticated : verify_valid_magic_link [User created/loaded; auth_sessions row + cookie]
  VerificationPending --> ValidationFailed : verify_expired_or_reused_link [400 ERR_AUTH_002]
  Guest --> Authenticated : google_oauth_callback_ok [User created/loaded; auth_sessions row + cookie]
  Authenticated --> Guest : explicit_sign_out [DELETE auth_sessions; clear cookie]
```

## 3. Feature Business Rules (`BR-AUTH-###`)

| ID | Rule | Traces To |
| --- | --- | --- |
| `BR-AUTH-001` | Unauthenticated `Guest` requests are permitted only on `/`, `/privacy`, `/terms`, `/api/auth/*`, and `/api/v1/health`. Protected page routes (`/spaces`, `/scenarios`, `/almanac`, `/settings`, `/admin/*`) redirect unauthenticated users to `/`; protected `/api/v1/*` endpoints return `401 ERR_AUTH_001`. | `BR-GLOBAL-001`, `AC-1` |
| `BR-AUTH-002` | New user registration requires `age_gate_mode` in `('self_16_plus', 'guardian_consented')` and a sanitized non-email `display_name` (1..64 chars). When `age_gate_mode = 'guardian_consented'`, a valid Parent/Guardian email and explicit `guardian_consent_accepted === true` attestation are mandatory; `guardian_consent_at` is recorded as UTC timestamp. Missing or invalid attestation rejects with `400 ERR_AUTH_002` and persists zero `users` rows. | `BR-GLOBAL-009`, `ADR-003`, `AC-2` |
| `BR-AUTH-003` | Persisted `users` PII is strictly limited to lowercased `email`, sanitized `display_name`, `locale`, `age_gate_mode`, and `guardian_consent_at` (zero DOB, phone, address, or avatar URL). Sessions store only SHA-256 `session_token_hash` in `auth_sessions` and issue an `HttpOnly; Secure; SameSite=Lax` cookie (`authjs.session-token` / `__Secure-authjs.session-token`). | `BR-GLOBAL-009`, `ADR-003`, `AC-3` |
| `BR-AUTH-004` | Explicit sign-out (`POST /api/auth/signout`) enforces CSRF `Origin`/`Host` verification, immediately deletes the matching `auth_sessions` row by `session_token_hash`, clears the cookie, and masks all emails (`u***@domain`) in logs. | `BR-GLOBAL-001`, `ADR-003`, `AC-3` |
| `BR-AUTH-005` | Google OAuth token/profile exchange uses a strict `5s` timeout (`5000ms`), failing closed and returning localized fallback guidance offering Email sign-in or retry on `SCR-001`. Email delivery uses a `5s` timeout with `2x` exponential backoff retry and maps persistent failures to `503 ERR_SYS_001` without leaking provider keys or stack traces. Expired/invalid magic links or OAuth callbacks map to `400 ERR_AUTH_002`. | `03-architecture-and-contracts.md` §4, `AC-4` |
| `BR-AUTH-006` | `GET /api/v1/me` returns the authenticated user's minimal profile (`id`, `email`, `display_name`, `role`, `locale`, `age_gate_mode`, `guardian_consent_at`, `status`, `deletion_requested_at`, `purge_after_at`, `created_at`) for both `active` and `pending_erasure` accounts, and `401 ERR_AUTH_001` when unauthenticated or session revoked. | `BR-GLOBAL-001`, `AC-1`, `AC-3` |

## 4. Non-Functional Requirements

- **Security:** `HttpOnly; Secure; SameSite=Lax` cookie; SHA-256 hashed session & verification tokens; CSRF `Origin`/`Host` verification on mutating routes; `10 req/min` `auth_erasure` rate-limit tier on `/api/auth/*`; zero raw PII/secrets in logs or error payloads.
- **Accessibility & i18n:** `SCR-001` and `SCR-011` pass WCAG 2.1 AA (`axe-core` 0 critical/serious violations) in both `vi-VN` and `en-US` across desktop (`1440x900`), compact (`1152x800`), and mobile (`390x844`) viewports with zero horizontal overflow.
- **Visual System:** Strict `DESIGN.md` warm parchment palette (`#F7F6F2` canvas, `#FFFFFF` cards, `1px solid #D8D4C8` hairlines, `#245B43` primary accent), zero unrequested gradients or glassmorphism, `44x44px` minimum mobile touch targets.
