# Intake — L2 Backend Core (`l2-backend-core`)

- **Source Shard:** `docs/backlog/00-platform-layers/L2-backend-core.md`
- **Lane:** `Full` (`T1` > 8 files / > 250 lines, `T3` auth/RBAC/CSRF/PII masking, `T4` new HTTP API server & guard contracts)
- **Inherited Foundation:** `docs/foundation/01..05` (`SIGNED-OFF v1.1`), `adr/ADR-001-web-3d-typescript-stack.md`, `adr/ADR-003-auth-and-minimal-pii-all-ages.md`, `L1` (`done`)
- **Date:** `2026-12-31`

## Scope Delta

- **AS-IS:** `apps/api` contains only Drizzle PostgreSQL 16 schema/migrations (`L1`) and `createAuditPseudonym` HMAC helper. Zero Fastify server, HTTP envelopes, health probe, auth/RBAC/CSRF guards, idempotency cache, rate limiter, or masked Pino logger exist.
- **TO-BE:** Hardened Fastify 5 HTTP foundation in `apps/api` with Zod type provider, canonical `@greenspace/contracts` envelopes/error mapping, `/api/v1/health`, PostgreSQL `auth_sessions` + `PendingErasure` + RBAC + BOLA helpers + `AuthorizationDenied` audit logging, strict CSRF `Origin`/`Host` guard, 24h `Idempotency-Key` middleware, sliding-window rate limiter (`120`/`10`/`30` req/min), and PII-masked Pino logger.
- **Out-of-Scope:** OAuth/Email sign-in UI (`US-AUTH-01`), growing-space/simulation routes (`US-SPC-01`, `US-SIM-02`), Admin catalog CRUD (`US-ADM-02`), and distributed multi-node Redis store (single MVP API instance per `03-architecture-and-contracts.md` §5).
