# Implementation Plan — `US-AUTH-01` (`landing-consent-and-signin`)

- **Feature Slug:** `landing-consent-and-signin`
- **Status:** `APPROVED (Automated Gate 2 Consistency Check, 2027-01-02)`
- **Spec:** `.specify/features/landing-consent-and-signin/spec.md`

## 1. Vertical Slice Architecture

Two cohesive sequential slices aligned to the repository boundaries:

| Slice | Owns (Disjoint Files) | Covers |
| --- | --- | --- |
| **Slice 1 — Contracts, PG16 Auth Tables, Auth.js v5 Drizzle Adapter, `/api/auth/*` & `GET /api/v1/me`** | `packages/contracts/src/auth.ts`, `packages/contracts/src/index.ts`, `apps/api/package.json`, `apps/api/drizzle/0002_us_auth_01_auth_tables.sql`, `apps/api/drizzle/meta/_journal.json`, `apps/api/src/infrastructure/db/schema/core.ts`, `apps/api/src/infrastructure/db/repositories/auth-session-repository.ts`, `apps/api/src/domain/auth/parental-consent.ts`, `apps/api/src/infrastructure/auth/drizzle-adapter.ts`, `apps/api/src/infrastructure/auth/providers.ts`, `apps/api/src/http/routes/auth.ts`, `apps/api/src/http/routes/me.ts`, `apps/api/src/server.ts`, `apps/api/test/unit/us-auth-01.unit.test.ts`, `apps/api/test/integration/us-auth-01.integration.test.ts` | `REQ-AUTH-001`..`REQ-AUTH-005` |
| **Slice 2 — Web Same-Origin `/api/auth/*` BFF Proxy, Route Guard Middleware, `SCR-001`, `SCR-011`, `/spaces` Landing & E2E/a11y** | `apps/web/src/middleware.ts`, `apps/web/src/app/api/auth/[...nextauth]/route.ts`, `apps/web/src/app/page.tsx`, `apps/web/src/app/HomeShellView.tsx`, `apps/web/src/components/auth/LandingAuthView.tsx`, `apps/web/src/app/privacy/page.tsx`, `apps/web/src/app/terms/page.tsx`, `apps/web/src/components/legal/LegalDocumentView.tsx`, `apps/web/src/app/spaces/page.tsx`, `apps/web/src/components/spaces/SpacesAuthLanding.tsx`, `apps/web/src/i18n/messages/en-US.json`, `apps/web/src/i18n/messages/vi-VN.json`, `apps/web/test/unit/us-auth-01-web.test.tsx`, `apps/web/e2e/auth-and-legal.spec.ts` | `REQ-AUTH-006`..`REQ-AUTH-008` |

## 2. Dependencies & Sequencing

1. Install confirmed Gate 0 dependency `@auth/core` in `apps/api` (`pnpm --filter @greenspace/api add @auth/core`).
2. Execute Slice 1 (TDD Red -> Green -> Verify: unit, contract, and ephemeral PG16 integration tests).
3. Execute Slice 2 (TDD Red -> Green -> Verify: web unit/RTL tests, i18n parity check, Next.js build, and Playwright E2E + `axe-core` across all viewports in `vi-VN` and `en-US`).
4. Run dual-pass Code Review (Gate 3: Pass A standards/security, Pass B spec fidelity, Pass C lean, Pass D UI design-taste) and resolve any findings to 0 Critical.
5. Publish `docs/features/landing-consent-and-signin/README.md`, update `docs/features/README.md`, `CONTEXT.md`, and backlog shards (`[x]`), and close metrics (Gate 4).

## 3. Consistency Check (Pre-Gate-2)

- **Orphan REQs:** `0` (`REQ-AUTH-001..008` all mapped to slices and tasks).
- **Contradictions:** `0` (verified `eslint.config.mjs`, existing L1–L4 tests, `DESIGN.md`, `ADR-003`).
- **File Ownership:** Disjoint across Slice 1 and Slice 2.
