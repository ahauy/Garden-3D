# Adversarial Code Review Report — L2 Backend Core (`l2-backend-core`)

## Round 1/3

**Verdict**: `CONDITIONAL APPROVE` (`0` Critical, `5` High, `4` Medium)

| Finding ID | Severity | Category | Summary |
| --- | --- | --- | --- |
| `[SEC-001]` | HIGH | Security | `public: true` short-circuit bypassed `/api/v1/admin/*` path RBAC check |
| `[SPEC-001]` | HIGH | Spec Fidelity | CORS preflight `403 ERR_AUTH_005` omitted `AuthorizationDenied` `AuditLog` |
| `[REL-001]` | HIGH | Reliability | Pino `logMethod`/`formatters.log` sanitized live `req`/`res` before serializers ran |
| `[REL-002]` | HIGH | Reliability | `health-repository.ts` `pool.query` promise lacked rejection handler on timeout race |
| `[REL-003]` | HIGH | Reliability | Unbounded `Map` growth in in-memory idempotency & rate-limit stores |
| `[SPEC-002]` | MEDIUM | Spec Fidelity | `idempotency.ts` unconditional `onError` released lock before `onSend` cached `<500` `ApiError` |
| `[SPEC-003]` | MEDIUM | Spec Fidelity | Fastify child logger emitted `reqId` instead of `request_id` + deprecated `disableRequestLogging` |
| `[ARCH-001]` | MEDIUM | Architecture | `auth-session-repository.ts` imported `AuthenticatedUser` from `http/types.ts` |
| `[ARCH-002]` | MEDIUM | Architecture | Divergent origin normalization between CORS (`server.ts`) and CSRF (`csrf-guard.ts`) |

## Round 2/3 (Incremental Verification)

**Verdict**: `APPROVE` (`0` Critical, `0` High, `0` Medium; Lean already. Ship.)

- All 9 Round 1 findings (`[SEC-001]`, `[SPEC-001]`, `[SPEC-002]`, `[SPEC-003]`, `[REL-001]`, `[REL-002]`, `[REL-003]`, `[ARCH-001]`, `[ARCH-002]`) and all 6 Lean cuts verified `RESOLVED` across the 12 touched files.
- Regression tests added for Fastify Pino `req.method`/`req.url`/`res.statusCode`/`request_id` logging (`logger.unit.test.ts`) and CORS preflight `403 ERR_AUTH_005` `AuthorizationDenied` `AuditLog` persistence (`l2-backend-core.integration.test.ts`).
