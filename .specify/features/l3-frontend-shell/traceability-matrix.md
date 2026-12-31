# Traceability Matrix — L3 Frontend Shell (`l3-frontend-shell`)

| Source / Foundation | Business Rule | Requirement | Backlog Task | Planned Test Coverage |
| --- | --- | --- | --- | --- |
| `03-architecture-and-contracts.md` §2–§3, `ADR-001`, `ADR-003` | `BR-L3-001` | `REQ-L3-001`, `REQ-L3-002` | `L3-T01` | Next.js build, `tsc --noEmit`, BFF rewrite unit + live Fastify `/api/v1/health` proxy test |
| `DESIGN.md` §2–§4, §6 | `BR-L3-002`, `BR-L3-003` | `REQ-L3-003` | `L3-T01` | CSS token hex/hairline/tabular-nums contract test + anti-slop lint/review |
| `04-ux-and-screens.md` §4 | `BR-L3-004` | `REQ-L3-004` | `L3-T02` | `i18n-parity` unit + CLI script test + `Intl` formatter unit tests |
| `04-ux-and-screens.md` §1 & §4 | `BR-L3-005` | `REQ-L3-005` | `L3-T02` | `SHELL-01`, `SHELL-02`, `SHELL-03` component & responsive class/drawer/touch-target tests |
| `03-architecture-and-contracts.md` §3, `04-ux-and-screens.md` §4 | `BR-L3-006` | `REQ-L3-006`, `REQ-L3-007` | `L3-T03` | 4-state component tests + exhaustive 13-code `vi-VN`/`en-US` error mapper & redaction tests |
| `DESIGN.md` §5 | `BR-L3-007`, `BR-L3-008` | `REQ-L3-006`, `REQ-L3-008` | `L3-T03` | `StableHoverAnchor` DOM structure test + `useReducedMotion` `matchMedia` tests |
| `04-ux-and-screens.md` §4 | `BR-L3-009` | `REQ-L3-009` | `L3-T03` | `graphics-prefs` `localStorage` persistence, corruption recovery, fallback, and hook tests |
