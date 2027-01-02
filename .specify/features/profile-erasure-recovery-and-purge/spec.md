# Technical Specification — `US-AUTH-02` (`profile-erasure-recovery-and-purge`)

- **Feature Slug:** `profile-erasure-recovery-and-purge`
- **Traces To:** `REQ-ERASURE-001..006`, `BR-GLOBAL-001`, `BR-GLOBAL-002`, `BR-GLOBAL-009`, `BR-GLOBAL-010`, `ADR-003`, `DESIGN.md`

## 1. Shared Contracts (`packages/contracts/src/auth.ts`)

- **`UpdateMeRequestSchema`**: `z.object({ display_name: DisplayNameSchema.optional(), locale: LocaleCodeSchema.optional() }).strict().refine((d) => d.display_name !== undefined || d.locale !== undefined)` — rejects unknown keys (e.g. `graphics_quality`, `role`, `email`, `status`).
- **`ErasureActionRequestSchema`**: `z.object({}).strict().optional()` (or `{}` empty JSON body).
- **`PROTECTED_PAGE_PREFIXES`**: add `'/account'` so `/account/recovery` redirects unauthenticated visitors to `/` in `middleware.ts`.

## 2. Backend Data, Domain & Service (`apps/api`)

- **Drizzle Account Repository (`apps/api/src/infrastructure/db/repositories/account-erasure-repository.ts`)**:
  - `updateProfile(userId, patch)`: updates only `displayName` / `locale` on `users` where `id = userId AND status = 'active'`; returns `UserProfileRecord | null`.
  - `requestErasureTx({ userId, actorRole, keepSessionTokenHash, now, purgeAfterAt, auditHmacSecret, correlationId })`: inside `db.transaction`:
    1. Conditional `UPDATE users SET status = 'pending_erasure', deletion_requested_at = now, purge_after_at = purgeAfterAt WHERE id = userId AND status = 'active' RETURNING ...`
    2. `DELETE FROM auth_sessions WHERE user_id = userId AND session_token_hash <> keepSessionTokenHash` (or delete all other sessions if `keepSessionTokenHash` provided)
    3. `INSERT INTO audit_logs` (`actor_ref = createAuditPseudonym(userId)`, `actor_role`, `entity_type = 'User'`, `entity_ref = createAuditPseudonym(userId)`, `action = 'AccountErasureRequested'`, `masked_diff = { deletion_requested_at, purge_after_at }`, `correlation_id`)
  - `cancelErasureTx({ userId, actorRole, now, auditHmacSecret, correlationId })`: inside `db.transaction`:
    1. Conditional `UPDATE users SET status = 'active', deletion_requested_at = NULL, purge_after_at = NULL WHERE id = userId AND status = 'pending_erasure' AND (purge_after_at IS NULL OR purge_after_at > now) RETURNING ...`
    2. `INSERT INTO audit_logs` (`action = 'AccountErasureCancelled'`, `masked_diff = { cancelled_at }`, zero PII)
  - `selectDueErasureAccounts(now, limit)`: `SELECT id, email, deletion_requested_at, purge_after_at FROM users WHERE status = 'pending_erasure' AND purge_after_at <= now ORDER BY purge_after_at ASC LIMIT limit`.
  - `hardDeleteUserTx({ userId, email, deletionRequestedAt, purgeAfterAt, now, auditHmacSecret, correlationId })`: inside `db.transaction`:
    1. `DELETE FROM auth_verification_tokens WHERE identifier = lower(email)`
    2. `DELETE FROM users WHERE id = userId AND status = 'pending_erasure' AND purge_after_at <= now RETURNING id` (cascades `auth_sessions`, `auth_accounts`, `growing_spaces`, `plant_instances`, `diagnosis_reports`, `almanac_progress`, `mastery_badges`, `scenario_attempts`)
    3. If deleted: `INSERT INTO audit_logs` (`actor_ref = 'system:purge-job'`, `actor_role = 'system_cli'`, `entity_type = 'User'`, `entity_ref = createAuditPseudonym(userId)`, `action = 'AccountErasurePurged'`, `masked_diff = { deletion_requested_at, purge_after_at, purged_at }`, `correlation_id`)
- **Domain Service (`apps/api/src/domain/auth/account-erasure-service.ts`)**:
  - `GRACE_WINDOW_DAYS = 14` (`14 * 24 * 60 * 60 * 1000` ms), `MAX_SLA_DAYS = 30`.
  - `updateOwnProfile`, `requestOwnErasure`, `cancelOwnErasure`, `purgeDueAccounts({ now, batchSize, correlationId })` (idempotent loop over batches until exhausted).
- **Scheduled Job Entrypoint (`apps/api/src/jobs/purge-erasure.ts`)**:
  - Runnable standalone via `pnpm --filter @greenspace/api job:purge-erasure` using `DATABASE_URL` + `AUDIT_HMAC_SECRET`.

## 3. API Routes (`apps/api/src/http/routes/me.ts`)

| Route | Method | Auth / Guards | Response / Errors |
| --- | --- | --- | --- |
| `/api/v1/me` | `GET` | Session (`active` & `pending_erasure`) / `sync` | `200 MeProfile`, `401 ERR_AUTH_001` (`Cache-Control: no-store`) |
| `/api/v1/me` | `PATCH` | Session (`active` only; `pending_erasure` -> `403 ERR_AUTH_004`) / CSRF / `sync` | `200 MeProfile`, `422 ERR_SPACE_002` (invalid/extra fields), `401`/`403` (`Cache-Control: no-store`) |
| `/api/v1/me/erasure-request` | `POST` | Session (`allowPendingErasure: true` for idempotency replay; non-replay `pending_erasure` audited & rejected with `403 ERR_AUTH_004`) / CSRF / `Idempotency-Key` required / `auth_erasure` (`10 req/min`) | `200 MeProfile` (`status: pending_erasure`), `401`/`403`/`422`/`429` (`Cache-Control: no-store`) |
| `/api/v1/me/erasure-cancel` | `POST` | Session (`allowPendingErasure: true`) / CSRF / `Idempotency-Key` required / `auth_erasure` (`10 req/min`) | `200 MeProfile` (`status: active`), `403 ERR_AUTH_004` if grace window expired or not pending, `401`/`422`/`429` (`Cache-Control: no-store`) |

## 4. Web UI (`apps/web`)

- **`SCR-007` (`/settings`)**: `WorkbenchShell` (`SHELL-02`, `activeNav="settings"`), loads `GET /api/v1/me` (redirects `401` -> `/`, `pending_erasure` -> `/account/recovery`), profile form (`display_name` + `locale`, `PATCH /api/v1/me` syncing `I18nProvider`), device-local graphics selector (`useGraphicsPreference()` in `localStorage` only), two-step erasure confirmation modal (`role="dialog"`, `aria-modal="true"`, keyboard focus trap + `Escape` restore focus + confirmation checkbox -> `POST /api/v1/me/erasure-request` with `Idempotency-Key` -> `/account/recovery`), all 4 UX states.
- **`SCR-010` (`/account/recovery`)**: `PublicEntryShell` (`SHELL-01`), loads `GET /api/v1/me` (redirects `401` -> `/`; for `active` accounts renders `EmptyState` with link to `/spaces`), shows localized `purge_after_at` date & days remaining (`tabular-nums`), **Cancel Erasure & Restore Account** CTA (`POST /api/v1/me/erasure-cancel` with `Idempotency-Key` -> `/spaces`), explicit **Sign Out** button (`POST /api/auth/signout` with error handling), all 4 UX states.
- **`SpacesAuthLanding.tsx`**: redirect `status === 'pending_erasure'` to `/account/recovery`.
