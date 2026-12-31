# L2 — Backend Core (`l2-backend-core`)

> **Status**: `DEV_COMPLETE` (Gate 1..4 passed, `2026-12-31`) · **Shard**: [L2-backend-core.md](../../backlog/00-platform-layers/L2-backend-core.md) · **Spec**: [spec.md](../../../.specify/features/l2-backend-core/spec.md)

## 1. What & Why

`L2 — Backend Core` delivers the hardened Fastify 5 HTTP foundation for **GreenSpace 3D** before feature routes mount:
1. **Fastify 5 Server & Canonical Envelopes (`L2-T01`)**: `createApiServer` with `fastify-type-provider-zod`, safe `request_id` correlation (`LogController({ requestIdLogLabel: 'request_id' })` + `X-Request-Id` header), strict origin-allowlist CORS (zero `*` wildcard with credentials), deterministic Zod validation & error mapping strictly conforming to `@greenspace/contracts`, and `GET /api/v1/health` (`200 ok` | `503 ERR_SYS_001`).
2. **PostgreSQL Session, `PendingErasure`, RBAC/BOLA & CSRF Guards (`L2-T02`)**: Hexagonal Drizzle repositories (`auth-session-repository.ts`, `audit-log-repository.ts`, `health-repository.ts`), Auth.js v5 cookie SHA-256 lookup (`401 ERR_AUTH_001`), `pending_erasure` gameplay lock (`403 ERR_AUTH_004` while allowing `GET /api/v1/me` and `POST /api/v1/me/erasure-cancel`), `/api/v1/admin/*` RBAC + `assertResourceOwner` BOLA helper (`403 ERR_AUTH_003`), strict mutating `Origin`/`Host` CSRF verification (`403 ERR_AUTH_005`), and write-time HMAC `AuthorizationDenied` `audit_logs` appends on every `403` denial.
3. **Idempotency, Sliding-Window Rate Limiter & Masked Pino Logger (`L2-T03`)**: 24h UUID v4/v7 `Idempotency-Key` replay cache (`409 ERR_SIM_002` on payload mismatch or in-flight lock; skips caching `>= 500`), per-user/IP sliding-window rate limits (`120` sync / `10` auth-erasure / `30` public req/min -> `429 ERR_RATE_001` + `Retry-After`), and structured JSON Pino logging masking emails to `u***@domain` and redacting tokens, cookies, secrets, and `display_name`.

## 2. Verification Commands

```bash
pnpm lint
pnpm typecheck
pnpm test:unit
pnpm test:contract
pnpm test:integration
```

- `apps/api/test/integration/l2-backend-core.integration.test.ts` runs against a real ephemeral PostgreSQL 16 cluster under non-superuser runtime role `greenspace_app`.

## 3. Architecture & Module Seams

| Path | Responsibility | Key Exports |
| --- | --- | --- |
| [apps/api/src/server.ts](../../../apps/api/src/server.ts) | Fastify 5 factory, CORS allowlist + preflight audit, ordered security pipeline | `createApiServer`, `createDatabaseRepositories`, `CreateApiServerOptions`, `ApiServerInstance` |
| [apps/api/src/http/plugins/envelope.ts](../../../apps/api/src/http/plugins/envelope.ts) | Canonical success/error envelopes, `ApiError`, Zod/404/503 mapping | `ApiError`, `sendSuccess`, `buildSuccessEnvelope`, `buildErrorEnvelope`, `registerEnvelopePlugin` |
| [apps/api/src/http/routes/health.ts](../../../apps/api/src/http/routes/health.ts) | Public DB readiness probe endpoint (`200` / `503 ERR_SYS_001`) | `registerHealthRoute` |
| [apps/api/src/http/plugins/auth-guard.ts](../../../apps/api/src/http/plugins/auth-guard.ts) | Cookie extraction, SHA-256 session resolver, `PendingErasure`/Admin RBAC, BOLA helper, `AuthorizationDenied` audit | `registerSessionResolver`, `registerAuthEnforcement`, `assertResourceOwner`, `hashSessionToken`, `extractSessionToken`, `recordAuthorizationDenied` |
| [apps/api/src/http/plugins/csrf-guard.ts](../../../apps/api/src/http/plugins/csrf-guard.ts) | Shared origin normalization & mutating `Origin`/`Host` guard (`403 ERR_AUTH_005`) | `registerCsrfGuard`, `normalizeOrigin`, `buildAllowedOriginSet` |
| [apps/api/src/http/plugins/idempotency.ts](../../../apps/api/src/http/plugins/idempotency.ts) | 24h UUID v4/v7 `Idempotency-Key` middleware + bounded in-memory port | `registerIdempotencyPlugin`, `createInMemoryIdempotencyStore`, `isValidIdempotencyKey`, `IDEMPOTENCY_TTL_MS` |
| [apps/api/src/http/plugins/rate-limit.ts](../../../apps/api/src/http/plugins/rate-limit.ts) | Sliding-window rate limiter (`120`/`10`/`30` req/min -> `429 ERR_RATE_001` + `Retry-After`) | `registerRateLimitPlugin`, `createSlidingWindowRateLimitStore`, `DEFAULT_RATE_LIMITS`, `resolveRateLimitTier` |
| [apps/api/src/infrastructure/logging/logger.ts](../../../apps/api/src/infrastructure/logging/logger.ts) | PII-masked Pino JSON logger preserving allowlisted `req`/`res`/`err` serializers | `createApiLogger`, `maskEmail`, `maskSensitiveString`, `sanitizeLogValue` |
| [apps/api/src/infrastructure/db/repositories/index.ts](../../../apps/api/src/infrastructure/db/repositories/index.ts) | Hexagonal Drizzle/pg ports (health probe, active sessions, `audit_logs`) | `createPgHealthProbe`, `createDrizzleAuthSessionRepository`, `createDrizzleAuditLogRepository`, `AuthenticatedUser` |

## 4. Operational Notes & Upgrade Ceilings

- **Single-Instance MVP Stores (`ponytail:`)**: In-memory `IdempotencyStore` and `SlidingWindowRateLimitStore` bound memory at `10,000` active entries/buckets with expired sweeps + FIFO eviction; upgrade behind their existing port interfaces to Redis (`SET NX PX` / `ZSET` Lua) or PostgreSQL when horizontally scaling beyond 1 API instance.
