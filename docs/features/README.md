# Feature & Platform Layer Documentation Index — GreenSpace 3D

> Indexed per Full-lane Gate 4 (`technical-documentation`). `[x]` / `DEV_COMPLETE` denotes verified engineering completion against confirmed acceptance criteria, not a production deployment claim.

| ID / Slug | Title | Layer / Epic | Status | Documentation | Spec & Baseline |
| --- | --- | --- | --- | --- | --- |
| `L1` (`l1-data-core`) | Data Core — Monorepo Workspace, Shared Zod Contracts, Pure `sim-engine` Boundary & 13-Table Drizzle PG16 Schema + Immutable `audit_logs` | `00-platform-layers` | `DEV_COMPLETE` (`2026-12-31`) | [README.md](./l1-data-core/README.md) | [baseline.md](../../.specify/features/l1-data-core/baseline.md) · [spec.md](../../.specify/features/l1-data-core/spec.md) |
| `L2` (`l2-backend-core`) | Backend Core — Fastify 5 Server, Zod Envelopes, `/api/v1/health`, DB Session/RBAC/BOLA/CSRF Guards, 24h Idempotency, Rate Limits & Masked Pino Logger | `00-platform-layers` | `DEV_COMPLETE` (`2026-12-31`) | [README.md](./l2-backend-core/README.md) | [baseline.md](../../.specify/features/l2-backend-core/baseline.md) · [spec.md](../../.specify/features/l2-backend-core/spec.md) |
| `L3` (`l3-frontend-shell`) | Frontend Shell — Next.js 15 App Router, Same-Origin `/api/v1/*` BFF Proxy, `DESIGN.md` Tokens, `vi-VN`/`en-US` i18n Parity, Responsive `SHELL-01..03`, 4-State UX & Device Graphics Store | `00-platform-layers` | `DEV_COMPLETE` (`2026-12-31`) | [README.md](./l3-frontend-shell/README.md) | [baseline.md](../../.specify/features/l3-frontend-shell/baseline.md) · [spec.md](../../.specify/features/l3-frontend-shell/spec.md) |
