# Implementation Report — `SLICE-L2-03` (`l2-backend-core`)

- **Feature:** `l2-backend-core` (`US-L2-003` / `L2-T03`)
- **Requirements Covered:** `REQ-L2-007`, `REQ-L2-008` (`BR-L2-007`, `BR-L2-008`)
- **Status:** `DONE` (unit tests, typecheck, and lint green)

## Files Created

1. `apps/api/src/http/plugins/idempotency.ts`
   - Exports: `IDEMPOTENCY_TTL_MS` (`86_400_000`), `isValidIdempotencyKey`, `IdempotencyStore`, `IdempotencyCachedResponse`, `IdempotencyBeginResult`, `InMemoryIdempotencyStoreOptions`, `IdempotencyPluginOptions`, `createInMemoryIdempotencyStore`, `registerIdempotencyPlugin`.
   - Enforces UUID v4/v7 `Idempotency-Key` validation on `POST` routes where `config.idempotency === 'required'` (422 via `resolveValidationErrorCode`) or when the header is present (unless `config.idempotency === 'disabled'`).
   - Scopes keys by `(authUser?.id ?? 'anon', method, url, key)` with canonical SHA-256 hashing of `request.body`.
   - Replays completed `<500` responses with `Idempotency-Replayed: true` without re-executing handlers, rejects mismatched payload hashes or concurrent in-flight collisions with `409 ERR_SIM_002`, and releases locks without caching on `>=500` responses or thrown errors.
   - Includes `ponytail:` comment documenting single-instance in-memory ceiling and upgrade path to Redis `SET NX PX` or PostgreSQL `idempotency_keys`.

2. `apps/api/src/http/plugins/rate-limit.ts`
   - Exports: `DEFAULT_RATE_LIMITS` (`sync: 120/60s`, `auth_erasure: 10/60s`, `public: 30/60s`), `RateLimitPolicy`, `RateLimitDecision`, `RateLimitStore`, `SlidingWindowRateLimitStoreOptions`, `RateLimitPluginOptions`, `createSlidingWindowRateLimitStore`, `resolveRateLimitTier`, `registerRateLimitPlugin`.
   - Keys buckets by `user:${authUser.id}` (authenticated) or `ip:${request.ip}` (unauthenticated) scoped per tier, skips `OPTIONS`, sets `X-RateLimit-Limit` / `X-RateLimit-Remaining`, and returns `429 ERR_RATE_001` with integer `Retry-After >= 1` when exceeded.
   - Includes `ponytail:` comment documenting single-instance in-memory ceiling and upgrade path to Redis ZSET Lua sliding window.

3. `apps/api/test/unit/idempotency-and-rate-limit.unit.test.ts`
   - 9 unit tests (TDD red -> green) covering UUID v4/v7 validation, required/optional/disabled/non-POST behavior, 24h TTL expiry, duplicate replay (`Idempotency-Replayed: true`), actor/URL isolation, `409 ERR_SIM_002` payload mismatch & concurrent in-flight collision, 5xx & thrown error non-caching, `<500` error caching, `120`/`10`/`30` sliding-window tier enforcement, per-user/IP isolation, and sliding-window eviction with exact `Retry-After`.

## Standards & Boundary Check

- Zero `drizzle-orm` or `pg` imports in `apps/api/src/http/**`.
- Immutability preserved (no mutation of caller requests/options or stored records/timestamp arrays; `WeakMap` tracks active locks without mutating `FastifyRequest`).
- All functions `< 50` lines, nesting `< 3`, zero `any`.

## Verification

- `pnpm vitest run --config vitest.config.ts apps/api/test/unit/idempotency-and-rate-limit.unit.test.ts` -> **PASS** (1 file, 9/9 tests passed)
- `pnpm typecheck` -> **PASS** (`@greenspace/contracts`, `@greenspace/sim-engine`, `@greenspace/api` all clean)
- `pnpm exec eslint apps/api/src/http/plugins/idempotency.ts apps/api/src/http/plugins/rate-limit.ts apps/api/test/unit/idempotency-and-rate-limit.unit.test.ts` -> **PASS** (0 errors, 0 warnings)
