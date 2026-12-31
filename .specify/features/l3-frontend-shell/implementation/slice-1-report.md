# Slice 1 Report — `SLICE-L3-01` (Bootstrap, BFF Proxy, Tokens & i18n)

- **Status:** `DONE`
- **Owned Files Created/Updated:** `apps/web/{package.json,tsconfig.json,postcss.config.mjs,next.config.ts,vitest.config.ts}`, `apps/web/src/lib/bff-config.ts`, `apps/web/src/styles/tokens.css`, `apps/web/src/app/{globals.css,layout.tsx,page.tsx}`, `apps/web/src/i18n/{messages/vi-VN.json,messages/en-US.json,parity.ts,index.ts,context.tsx}`, `apps/web/scripts/check-i18n-parity.mjs`, `apps/web/test/unit/{bff-and-tokens,i18n}.test.ts`, `eslint.config.mjs`, `package.json`.
- **Verification:** `pnpm i18n:check` (`82` keys matched), `pnpm test:web` (`2` files, `11` tests passed), `pnpm --filter @greenspace/web build` (`✓ Compiled successfully`), `pnpm typecheck` (`0` errors).
