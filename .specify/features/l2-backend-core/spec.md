# Technical Specification — L2 Backend Core (`l2-backend-core`)

- **Feature / Layer:** `L2` (`l2-backend-core`)
- **Baseline:** [baseline.md](./baseline.md) (`SIGNED-OFF v1.0`)
- **Date:** `2026-12-31`

## 1. Module Layout & Dependency Direction (`apps/api/src/`)

```text
apps/api/src/
  server.ts                                   # Fastify 5 factory (createApiServer) + CORS + plugin wiring
  http/
    types.ts                                  # RouteConfig extensions & AuthenticatedUser request typing
    plugins/
      envelope.ts                             # ApiError, sendSuccess, Zod/global error & 404 formatters
      auth-guard.ts                           # Session resolution, 401/403 PendingErasure/RBAC, assertResourceOwner
      csrf-guard.ts                           # Mutating Origin/Host guard (403 ERR_AUTH_005 + AuditLog)
      idempotency.ts                          # 24h UUID Idempotency-Key cache & replay (409 ERR_SIM_002)
      rate-limit.ts                           # Sliding-window rate limiter (120/10/30 req/min -> 429 ERR_RATE_001)
    routes/
      health.ts                               # GET /api/v1/health (200 ok | 503 ERR_SYS_001)
  infrastructure/
    logging/
      logger.ts                               # PII-masked Pino JSON logger (email u***@domain, secret redaction)
    db/
      repositories/
        health-repository.ts                  # HealthProbePort + createPgHealthProbe (SELECT 1, 3s timeout)
        auth-session-repository.ts            # AuthSessionRepository + createDrizzleAuthSessionRepository
        audit-log-repository.ts               # AuditLogRepository + createDrizzleAuditLogRepository
        index.ts
```

- **Strict Hexagonal Boundary:** `apps/api/src/http/**` NEVER imports `drizzle-orm` or `pg`; all DB calls go through injected port interfaces from `infrastructure/db/repositories/`.

## 2. Core Contracts & Interfaces

### 2.1 `HealthResponse` (`GET /api/v1/health`)
- **200 OK**: `{ data: { status: "ok" }, meta: { request_id: string, next_cursor: null } }`
- **503 Service Unavailable**: `{ error: { code: "ERR_SYS_001", message: string, details: [], request_id: string } }`

### 2.2 `RouteConfig` Extensions (`FastifyContextConfig`)
```ts
export type RateLimitTier = 'sync' | 'auth_erasure' | 'public';

export interface ApiRouteConfig {
  readonly public?: boolean;
  readonly allowPendingErasure?: boolean;
  readonly requiredRole?: 'admin';
  readonly skipCsrf?: boolean;
  readonly idempotency?: 'required' | 'optional' | 'disabled';
  readonly rateLimitTier?: RateLimitTier;
  readonly validationErrorCode?: ErrorCode;
}
```

### 2.3 Request Pipeline Order
1. **Correlation & CORS**: Generate/validate `request_id`; apply explicit `allowedOrigins` CORS headers (never `*` with credentials); handle `OPTIONS` preflight.
2. **Soft Session Resolution**: Parse `__Secure-authjs.session-token` or `authjs.session-token` cookie, SHA-256 hash, query `AuthSessionRepository` (`expires_at > now`), attach immutable `request.authUser` if found.
3. **Sliding-Window Rate Limiter**: Key `user:<id>` (authenticated) or `ip:<ip>` (unauthenticated); caps `sync=120/min`, `auth_erasure=10/min`, `public=30/min`; emit `429 ERR_RATE_001` + `Retry-After`.
4. **CSRF Guard**: For `POST`/`PATCH`/`DELETE`/`PUT` (unless `skipCsrf`), require `Origin` in `allowedOrigins` and `Host` in `allowedHosts` (when set); on failure append `AuthorizationDenied` to `audit_logs` and return `403 ERR_AUTH_005`.
5. **Auth & RBAC Enforcement**:
   - Non-public route without `authUser` -> `401 ERR_AUTH_001`.
   - `authUser.status === 'pending_erasure'` on non-recovery route -> append `AuthorizationDenied` + `403 ERR_AUTH_004`.
   - `/api/v1/admin/*` or `requiredRole === 'admin'` with `authUser.role !== 'admin'` -> append `AuthorizationDenied` + `403 ERR_AUTH_003`.
6. **Idempotency-Key (`POST`)**: Validate UUID v4/v7 header; scope `(actorId|'anon', method, url, key)`; replay cached `<500` response within 24h (`86_400_000 ms`); return `409 ERR_SIM_002` on body hash mismatch or concurrent in-flight collision.
7. **Zod Validation & Envelope Formatting**: `fastify-type-provider-zod` validates params/query/body; `envelope.ts` formats all errors strictly per `@greenspace/contracts` `ErrorEnvelopeSchema`.

### 2.4 PII-Masked Pino Logger
- Redacts keys (case-insensitive, nested): `sessionToken`, `session_token`, `session_token_hash`, `cookie`, `set-cookie`, `authorization`, `password`, `secret`, `token`, `access_token`, `refresh_token`, `apiKey`, `api_key`, `display_name`, `displayName`.
- Masks all email strings (`user@domain.tld` -> `u***@domain.tld`) in both structured fields and log message strings without mutating caller inputs.
