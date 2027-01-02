# Feature Intake — `US-AUTH-01` (`landing-consent-and-signin`)

- **Story ID:** `US-AUTH-01` (`EPIC-01`)
- **Slug:** `landing-consent-and-signin`
- **Lane:** `Full` (Triggers: `T3` auth/RBAC/PII, `T1` diff > 250 lines / > 8 files, `T4` public auth & `/api/v1/me` contracts)
- **Source:** `docs/backlog/epics/EPIC-01-auth-and-privacy/US-AUTH-01-landing-consent-and-signin.md`
- **Inherited Gate 0 Baseline:** `docs/foundation/01..05` (`SIGNED-OFF v1.1`), `DESIGN.md` (`SIGNED-OFF v1.1`), `adr/ADR-003-auth-and-minimal-pii-all-ages.md`
- **Dependencies:** `L2` (`[x]`), `L3` (`[x]`) — clear.
- **Open Assumptions:** None (`ASM-PROJ-004` external legal review is pre-marketing only and non-blocking for implementation).

## Scope Delta

- **In Scope:**
  - Auth.js v5 Drizzle adapter (`@auth/core/adapters`) backed by PostgreSQL `users`, `auth_sessions`, `auth_accounts`, and `auth_verification_tokens` (additive migration + `greenspace_app` grants).
  - PII log-masking (`u***@domain`) across auth callbacks, verification flows, and immediate `auth_sessions` revocation on explicit sign-out.
  - Public route allowlist (`/`, `/privacy`, `/terms`, `/api/auth/*`, `/api/v1/health`) and protected route redirects (`/spaces`, `/scenarios`, `/almanac`, `/settings`, `/admin/*` -> `/`) + `401 ERR_AUTH_001` on `/api/v1/*`.
  - Parental Consent Gate (`BR-GLOBAL-009`) enforcing `self_16_plus` or (`guardian_consented` + Parent/Guardian email + explicit guardian consent checkbox) with `400 ERR_AUTH_002` rejection and zero DB persistence on failure.
  - `/api/auth/*` Email Magic Link & Google OAuth (`5s` timeout, Email fallback; Email provider `5s` timeout + 2x retry -> `503 ERR_SYS_001`), plus `GET /api/v1/me` session introspection via same-origin Next.js BFF.
  - `SCR-001` (`/`) inside `SHELL-01` with `DESIGN.md` tokens, locale switch (`vi-VN`/`en-US`), Parental Consent Gate, and 4 UX states (`Empty`/`Loading`/`Error`/`Success`).
  - Static public `SCR-011` (`/privacy` and `/terms`) in `vi-VN` and `en-US` covering Vietnam Decree `13/2023/NĐ-CP` Art. 20, COPPA, minimal PII, and 14-day grace / `<= 30`-day hard-delete erasure policy.
  - Authenticated `/spaces` landing shell (`SHELL-02`) verifying post-sign-in destination (`AC-3`) and sign-out flow.
- **Explicit Won't-Have (Deferred to Other Stories):**
  - Profile editing, 14-day `PendingErasure` recovery screen (`SCR-010`), and 30-day purge background job (`US-AUTH-02`).
  - Full sandbox `GrowingSpace` CRUD & space hub cards (`US-SPC-01`, `US-SPC-02`).
  - Admin operator CLI and Audit Log viewer (`US-ADM-01`).
