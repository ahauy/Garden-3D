# ADR-ARCH-001: Architecture Blueprint Decision

## Status

Accepted

## Date

2026-12-31

## Context

**Project**: GreenSpace 3D
**Tech Stack**: TypeScript 5.x (Node.js 22 LTS, strict mode), Fastify 5, Next.js 15 + React 19 + React Three Fiber, PostgreSQL 16+ + Drizzle ORM
**Feature / Scope**: `l1-data-core` (initial greenfield monorepo blueprint)

The project requires an enforced monorepo folder structure and dependency direction so client 3D rendering, deterministic botanical simulation, shared Zod contracts, and PostgreSQL persistence never leak across boundaries (`docs/foundation/03-architecture-and-contracts.md` §2, `ADR-001..003`).

| Option | Pattern | Characteristic |
| --- | --- | --- |
| A | C4 Layered | Horizontal layers across a single app |
| B | Hexagonal / Ports & Adapters | Pure domain core isolated from frameworks and I/O |
| C | Feature-Based Monorepo + Hexagonal Core | Feature-scoped `apps/{web,api}` consuming a pure Hexagonal `packages/sim-engine` and shared `packages/contracts` |

## Decision

**Selected Blueprint**: **C + B Hybrid — Monorepo with Feature-Based Apps (`apps/web`, `apps/api`), Hexagonal Pure Core (`packages/sim-engine`), and Shared Contracts (`packages/contracts`)**

**Rationale**: Aligns directly with `ADR-001` and `ADR-002`: `packages/sim-engine` stays 100% pure TypeScript with zero framework/ORM/DOM dependencies so both browser Web Workers and Fastify Command-Batch Replay run identical integer basis-point code, while `packages/contracts` centralizes Zod envelopes and `ERR_<DOMAIN>_###` governance.

## Folder Root

```text
greenspace-3d/
├── apps/
│   ├── api/
│   │   ├── drizzle/
│   │   ├── src/
│   │   │   ├── infrastructure/
│   │   │   │   ├── audit/
│   │   │   │   └── db/schema/
│   │   │   ├── domain/        (L2+)
│   │   │   ├── application/   (L2+)
│   │   │   └── http/          (L2+)
│   │   └── test/{unit,integration}/
│   └── web/                   (L3+)
└── packages/
    ├── contracts/
    │   ├── src/
    │   └── test/
    └── sim-engine/
        ├── src/
        └── test/
```

## Seam Contracts

1. `packages/sim-engine` MUST have zero runtime dependencies and MUST NOT import `react`, `three`, `@react-three/*`, `next`, `fastify`, `drizzle-orm`, `pg`, DOM globals, or `Math.random()`.
2. `packages/contracts` MUST depend only on `zod` (never importing `apps/api` or `apps/web`).
3. `apps/api` and `apps/web` consume `@greenspace/contracts` and `@greenspace/sim-engine`, never importing from each other.

## Consequences

### Positive
- Enforces bit-exact client/server simulation purity (`ADR-002`) via ESLint `no-restricted-imports` and unit boundary checks.
- Eliminates DTO duplication between Fastify 5 and Next.js 15 BFF (`ADR-001`).

### Negative / Trade-offs
- Workspace package boundaries require explicit exports in `packages/*/src/index.ts`.

### Alternatives Considered
- **Single Next.js monolith**: Rejected in `ADR-001` due to tight coupling of background purge jobs and API persistence to frontend serverless runtime.
- **Pure C4 horizontal layers across repo root**: Weakens isolation of `packages/sim-engine` zero-dependency guarantee.

## Enforcement

- [x] Boundary linter (`eslint.config.mjs` `no-restricted-imports`) configured for `packages/sim-engine` and `packages/contracts`
- [x] `codebase-design` seam rules referenced in `plan.md` and `slice-plan.md`
- [x] Module Map updated in `CONTEXT.md`
