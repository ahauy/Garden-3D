# ADR-001: Adopt Unified TypeScript Web 3D & Node.js/PostgreSQL Stack

- **Status:** Accepted
- **Date:** 2026-12-31 (Gate 0 v1.1)
- **Deciders:** Project Owner
- **Technical context:** Phase 0 Foundation (`GreenSpace 3D`) requires semi-realistic botanical 3D rendering in web browsers, deterministic simulation shared across client and server, relational persistence for multi-space player saves and bilingual Admin catalogs, and clean CI/CD deployment.

## Context

`GreenSpace 3D` runs interactive 3D gardens in browsers while persisting player spaces, diagnosis histories, and Admin-managed botanical catalogs on a backend server. Using two different programming languages for client simulation and server validation would duplicate botanical formulas and create behavioral drift.

## Decision

Adopt a unified **TypeScript** monorepo stack:
- **Frontend, 3D & Same-Origin BFF:** Next.js 15+ (App Router, proxying `/api/v1/*` to `apps/api`) + React 19 + Three.js via React Three Fiber (`@react-three/fiber`, `@react-three/drei`) with a synchronized semantic DOM slot overlay for WCAG AA keyboard/screen-reader accessibility.
- **Backend API:** Node.js 22 LTS + **Fastify 5** TypeScript REST API using native Zod schema type providers shared from `packages/contracts`.
- **Database & ORM:** Managed **PostgreSQL 16+** with **Drizzle ORM** for explicit SQL control over optimistic locking (`version`), basis-point integer constraints, and append-only `audit_logs`.
- **Shared Core:** `packages/sim-engine` and `packages/contracts` consumed directly by both `apps/web` and `apps/api`.
- **Delivery & Admin Ops:** GitHub Actions + Docker across `Local`, `Staging`, and `Production`, plus audited server CLI scripts (`pnpm admin:*`) for Admin role bootstrap and support erasure.

## Consequences

- **Positive:** Single language across 3D UI, botanical simulation, Zod DTO contracts, and Fastify/Drizzle API; zero formula duplication; lightweight backend startup and explicit SQL control; same-origin BFF rewrite eliminates cross-origin cookie fragility.
- **Negative:** Requires disciplined WebGL bundle/memory budgeting and a `16`-plant per-space cap to keep mid-range laptops at `>= 30–60 FPS` and `< 4s` cold load.

### Alternatives considered

1. **Next.js Fullstack Route Handlers only** — Simpler initial repo, but couples long-lived API/background purge jobs tightly to serverless frontend deployments.
2. **Vite + Babylon.js** — Rich built-in game engine, but heavier bundle overhead and weaker integration with React data-rich dashboard HUD and SSR landing/SEO.
3. **Supabase BaaS direct client sync** — Fast prototyping, but weakens server-side deterministic simulation replay validation and custom Admin audit governance.

## Related

- `CONTEXT.md` entry: `Sim Engine`
- Foundation doc: `docs/foundation/03-architecture-and-contracts.md`
