# Domain Model & Business Rules — L2 Backend Core (`l2-backend-core`)

> Delta model for `L2`. Inherits global actors, RBAC, and `BR-GLOBAL-001..010` from `docs/foundation/02-domain-and-data.md` and `03-architecture-and-contracts.md`.

## 1. HTTP Security & Governance Pipeline Order

```mermaid
flowchart LR
  Req["Incoming Request"] --> ReqId["Request ID + Masked Pino Logger"]
  ReqId --> Cors["CORS Allowlist (No * + Creds)"]
  Cors --> Auth["DB Session Guard (auth_sessions + users)"]
  Auth --> Rate["Sliding-Window Rate Limiter (user / IP)"]
  Rate --> Csrf["CSRF Origin/Host Guard (Mutating Methods)"]
  Csrf --> Rbac["PendingErasure & Role Guard"]
  Rbac --> Idem["Idempotency-Key Guard (POST, 24h TTL)"]
  Idem --> Handler["Zod-Validated Route Handler"]
  Handler --> Env["Envelope & Deterministic Error Formatter"]
```

## 2. L2 Business Rules (`BR-L2-###`)

| ID | Rule Statement | Traces To |
| --- | --- | --- |
| `BR-L2-001` | Every HTTP response wraps success payloads in `{ data, meta: { request_id, next_cursor } }` and error payloads in `{ error: { code, message, details, request_id } }` conforming strictly to `@greenspace/contracts`. `GET /api/v1/health` probes PostgreSQL readiness (`200` on success, `503 ERR_SYS_001` on DB failure). | `03-architecture-and-contracts.md` §3, `ADR-001` |
| `BR-L2-002` | Zod validation errors map deterministically to a valid `ErrorCode` from `@greenspace/contracts` (route-configured `validationErrorCode`, falling back by path: `/api/v1/admin` -> `ERR_CATALOG_001`, `/api/v1/spaces/*/sync` -> `ERR_SIM_001`, `/api/auth` -> `ERR_AUTH_002`, default -> `ERR_SPACE_002` with HTTP `422`) and field-level `details[]` without leaking stack traces or internals. | `03-architecture-and-contracts.md` §3 |
| `BR-L2-003` | Non-public routes extract the Auth.js session cookie (`__Secure-authjs.session-token` or `authjs.session-token`), compute its SHA-256 hex digest (`session_token_hash`), and load the active `auth_sessions` + `users` record (`expires_at > now`) via an infrastructure repository port. Missing, malformed, expired, or revoked sessions return `401 ERR_AUTH_001`. | `BR-GLOBAL-001`, `ADR-003` |
| `BR-L2-004` | Authenticated users with `status === 'pending_erasure'` receive `403 ERR_AUTH_004` on all routes except `GET /api/v1/me`, `POST /api/v1/me/erasure-cancel`, and explicitly allowlisted recovery/sign-out routes. Non-`admin` users calling `/api/v1/admin/*` (or `requiredRole: 'admin'`) receive `403 ERR_AUTH_003`. BOLA ownership checks (`assertOwnership`) reject cross-user access (`403 ERR_AUTH_003` or `404 ERR_SPACE_001` when existence-hiding is requested). | `BR-GLOBAL-001`, `BR-GLOBAL-002` |
| `BR-L2-005` | Mutating requests (`POST`, `PATCH`, `DELETE`, `PUT`) enforce strict CSRF `Origin` and `Host` verification against configured allowlists; missing or mismatched headers fail closed with `403 ERR_AUTH_005`. CORS never emits wildcard `*` with credentials. | `03-architecture-and-contracts.md` §3, `ADR-003` |
| `BR-L2-006` | Every `403` authorization denial (`ERR_AUTH_003`, `ERR_AUTH_004`, `ERR_AUTH_005`) appends an immutable `AuthorizationDenied` row into `audit_logs` via the repository port using write-time `createAuditPseudonym(user.id)` (or `'anon'` if unauthenticated, with `actor_role: 'player'`), `masked_diff: { route, method, error_code }`, and `correlation_id: request_id`. | `BR-GLOBAL-010`, `02-domain-and-data.md` §5 |
| `BR-L2-007` | Non-idempotent `POST` routes enforce UUID v4/v7 `Idempotency-Key` caching for 24h (`86_400_000 ms`) scoped by `(actorScope, method, url, key)`. Identical replay returns the cached status/body without re-executing the handler; mismatched payload hash or concurrent in-flight collision returns `409 ERR_SIM_002`; 5xx responses are never cached. | `03-architecture-and-contracts.md` §3 |
| `BR-L2-008` | Sliding-window rate limiting (60s window) enforces per-user (or per-IP when unauthenticated) limits: `120 req/min` (`sync`/authenticated gameplay), `10 req/min` (`auth_erasure`), `30 req/min` (`public`). Exceeding limits returns `429 ERR_RATE_001` with integer `Retry-After >= 1`. | `03-architecture-and-contracts.md` §3 |
| `BR-L2-009` | Structured Pino JSON logs propagate `request_id`, mask all email addresses to `<firstChar>***@<domain>`, and completely redact session tokens, cookies, authorization headers, secrets, passwords, and `display_name` without mutating caller objects. | `02-domain-and-data.md` §4, `03-architecture-and-contracts.md` §5 |

## 3. Repository & Hexagonal Boundaries

- `apps/api/src/http/**` MUST NOT import Drizzle tables or execute SQL directly; all DB access goes through injected ports in `apps/api/src/infrastructure/db/repositories/`.
- In-memory `IdempotencyStore` and `RateLimitStore` implement narrow ports sized for the single MVP API instance (`03-architecture-and-contracts.md` §5) with `ponytail:` upgrade comments for multi-instance Redis/PostgreSQL backing.
