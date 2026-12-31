# Traceability Matrix — L2 Backend Core (`l2-backend-core`)

| Shard Task | Story | Requirement | Business Rule | Foundation / ADR Source | Planned Verification |
| --- | --- | --- | --- | --- | --- |
| `L2-T01` | `US-L2-001` | `REQ-L2-001` | `BR-L2-001` | `03-architecture-and-contracts.md` §2–3, `ADR-001` | Integration & contract tests (`server`, CORS, `request_id`) |
| `L2-T01` | `US-L2-001` | `REQ-L2-002` | `BR-L2-001` | `03-architecture-and-contracts.md` §2–3 | Integration tests (`GET /api/v1/health` 200 & 503 `ERR_SYS_001`) |
| `L2-T01` | `US-L2-001` | `REQ-L2-003` | `BR-L2-002` | `03-architecture-and-contracts.md` §3 | Contract/integration tests (Zod error -> `ErrorEnvelopeSchema`) |
| `L2-T02` | `US-L2-002` | `REQ-L2-004` | `BR-L2-003` | `BR-GLOBAL-001`, `ADR-003` | PG 16 integration tests (missing/expired/revoked -> `401 ERR_AUTH_001`) |
| `L2-T02` | `US-L2-002` | `REQ-L2-005` | `BR-L2-004`, `BR-L2-006` | `BR-GLOBAL-001`, `BR-GLOBAL-002`, `BR-GLOBAL-010` | PG 16 integration tests (`403 ERR_AUTH_003/004` + `audit_logs`, BOLA helper) |
| `L2-T02` | `US-L2-002` | `REQ-L2-006` | `BR-L2-005`, `BR-L2-006` | `03-architecture-and-contracts.md` §3, `ADR-003` | PG 16 integration tests (CSRF mismatch -> `403 ERR_AUTH_005` + `audit_logs`) |
| `L2-T03` | `US-L2-003` | `REQ-L2-007` | `BR-L2-007` | `03-architecture-and-contracts.md` §3 | Integration/unit tests (duplicate `POST` replay, 24h TTL, `409` body conflict) |
| `L2-T03` | `US-L2-003` | `REQ-L2-008` | `BR-L2-008` | `03-architecture-and-contracts.md` §3 | Unit/integration tests (`120`/`10`/`30` req/min -> `429 ERR_RATE_001` + `Retry-After`) |
| `L2-T03` | `US-L2-003` | `REQ-L2-009` | `BR-L2-009` | `02-domain-and-data.md` §4 | Unit tests (email `u***@domain`, redacted tokens/cookies/display_name) |
