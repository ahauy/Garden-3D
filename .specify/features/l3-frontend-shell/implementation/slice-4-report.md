# Slice 4 Report — `SLICE-L3-04` (Root Shell Integration & Live BFF Proxy)

- **Status:** `DONE`
- **Owned Files Created/Updated:** `apps/web/src/middleware.ts`, `apps/web/src/app/HomeShellView.tsx`, `apps/web/src/app/page.tsx`, `apps/web/next.config.ts` (`extensionAlias` for monorepo ESM `.js` imports), `apps/web/test/integration/bff-health-proxy.test.ts`.
- **Verification:** `pnpm i18n:check`, `pnpm test:web`, `pnpm --filter @greenspace/web build`, `pnpm typecheck`, `pnpm lint`, plus live end-to-end same-origin `apps/web` -> `apps/api` `/api/v1/health` verification.
