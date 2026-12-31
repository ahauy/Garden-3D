# Test Plan — L2 Backend Core (`l2-backend-core`)

| ID | Suite | Case | Expected Result | Traces To |
| --- | --- | --- | --- | --- |
| `TC-L2-01` | Unit | Pino logger masks emails (`alice@example.com` -> `a***@example.com`) in objects & strings, redacts tokens/cookies/secrets/`display_name`, leaves input unmutated | Zero raw email/token/secret in JSON stream | `REQ-L2-009` |
| `TC-L2-02` | Unit | `IdempotencyStore` replays identical `POST` within 24h, expires after 24h via clock, returns `409 ERR_SIM_002` on payload mismatch or in-flight lock, skips caching 5xx | Handler runs once; conflicts rejected | `REQ-L2-007` |
| `TC-L2-03` | Unit | Sliding-window rate limiter enforces `120` (sync), `10` (auth_erasure), `30` (public) req/min and resets as timestamps slide past 60s | `429 ERR_RATE_001` + integer `Retry-After >= 1` | `REQ-L2-008` |
| `TC-L2-04` | Integration (PG16) | `GET /api/v1/health` with live Postgres vs failing probe | `200` canonical envelope / `503 ERR_SYS_001` | `REQ-L2-001`, `REQ-L2-002` |
| `TC-L2-05` | Integration (PG16) | Zod validation failure on typed routes (admin, sync, default) | Strict `ErrorEnvelopeSchema` + deterministic `ERR_*` code & `details[]` | `REQ-L2-003` |
| `TC-L2-06` | Integration (PG16) | Missing, expired, and deleted/revoked session cookies on protected route | `401 ERR_AUTH_001` | `REQ-L2-004` |
| `TC-L2-07` | Integration (PG16) | Player calling `/api/v1/admin/*` and cross-user BOLA helper | `403 ERR_AUTH_003` + `AuthorizationDenied` in `audit_logs` (HMAC `actor_ref`) | `REQ-L2-005` |
| `TC-L2-08` | Integration (PG16) | `pending_erasure` user calling gameplay vs `GET /api/v1/me` & `POST /api/v1/me/erasure-cancel` | Gameplay -> `403 ERR_AUTH_004` + `AuditLog`; recovery routes allowed | `REQ-L2-005` |
| `TC-L2-09` | Integration (PG16) | Missing or mismatched `Origin`/`Host` on `POST`/`PATCH`/`DELETE` | `403 ERR_AUTH_005` + `AuthorizationDenied` in `audit_logs` | `REQ-L2-006` |
| `TC-L2-10` | Integration (PG16) | Duplicate `POST` with `Idempotency-Key` & rate-limit enforcement through full Fastify pipeline | Single handler execution; `429 ERR_RATE_001` + `Retry-After` on overflow | `REQ-L2-007`, `REQ-L2-008` |
