# Test Plan — L3 Frontend Shell (`l3-frontend-shell`)

| Test File | Requirement(s) | Cases Covered |
| --- | --- | --- |
| `apps/web/test/unit/bff-and-tokens.test.ts` | `REQ-L3-002`, `REQ-L3-003` | Default & custom `API_UPSTREAM_URL` normalization, invalid/non-HTTP URL rejection, rewrite rule shape `/api/v1/:path*`, exact 12 `DESIGN.md` hex tokens, `1px solid #D8D4C8` hairline, `tabular-nums`, reduced-motion CSS block |
| `apps/web/test/unit/i18n.test.ts` | `REQ-L3-004` | Full parity between `vi-VN` & `en-US`, parity failure detection on missing/extra/empty keys, `Intl` basis-point percentage, `pH`, `°C`, and date formatting |
| `apps/web/test/unit/shells.test.tsx` | `REQ-L3-005` | Semantic landmarks (`header`, `nav`, `main`, `aside`) across `SHELL-01..03`; `SHELL-02` responsive classes (`xl:w-[220px]`, `xl:w-[360px]`, `lg:w-[64px]`, `lg:w-[300px]`, `overflow-x-hidden`); `<1024px` bottom nav & collapsible drawer toggle (`>=44x44px`, `Escape` focus restore); locale toggle |
| `apps/web/test/unit/ux-states.test.tsx` | `REQ-L3-006`, `REQ-L3-007` | Exhaustive mapping of all 13 `ERROR_CODES` in `vi-VN` and `en-US`; stack trace & internal message redaction; `EmptyState` single primary CTA; `LoadingState` `aria-busy="true"` & `aria-live="polite"`; `ErrorState` `role="alert"` & recovery callback; `SuccessState` paired icon+text; `StableHoverAnchor` non-translating outer anchor |
| `apps/web/test/unit/hooks-and-prefs.test.tsx` | `REQ-L3-008`, `REQ-L3-009` | `useReducedMotion` `matchMedia` change reaction & `getMotionDurationMs` returning `0`; `graphics-prefs` `localStorage` persistence for `high`/`balanced`/`low`/`2d-fallback`, corrupt JSON/string fallback, storage exception resilience, and hook reactivity |
| `apps/web/test/integration/bff-health-proxy.test.ts` | `REQ-L3-002` | Real Fastify `apps/api` server on ephemeral port + Next.js BFF rewrite resolving same-origin `GET /api/v1/health` -> `200 { data: { status: "ok" }, meta: { request_id } }` |
