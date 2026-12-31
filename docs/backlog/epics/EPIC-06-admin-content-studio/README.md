---
epic_id: "EPIC-06"
slug: "admin-content-studio"
status: "todo"
moscow: "Must"
priority: "P1"
traces_to:
  goals:
    - "OBJ-001"
    - "OBJ-004"
  business_rules:
    - "BR-GLOBAL-001"
    - "BR-GLOBAL-008"
    - "BR-GLOBAL-010"
  personas:
    - "Botanical Content Admin (Admin)"
---

# `EPIC-06` — `Admin Botanical Content Studio, Anonymized KPIs & Audited CLI Governance`

> Target path: `docs/backlog/epics/EPIC-06-admin-content-studio/README.md`.

## 1. Epic Outcome & Traceability

- **Confirmed User / Business Outcome:** Botanical `Admin` authors can create, validate, publish, and soft-archive bilingual (`vi-VN`/`en-US`) `PlantSpecies`, `SpaceTemplate`, `AlmanacEntry`, and `CareScenario` records, inspect anonymized learning KPIs (`OBJ-001..003`) on `SCR-008`, and audit every mutation via `SCR-009`, while operator role bootstrap and support erasure run cleanly through audited CLI scripts (`pnpm admin:*`).
- **Target KPI:** `OBJ-001` (scientifically validated catalog parameters), `OBJ-004` (`100%` audit coverage on catalog/role/erasure actions, `0` player PII exposed in Admin UI/logs).
- **Traced Goals:** `OBJ-001`, `OBJ-004`
- **Traced Global Rules:** `BR-GLOBAL-001`, `BR-GLOBAL-008`, `BR-GLOBAL-010`
- **Target Personas:** Botanical Content Admin
- **Foundation References:** `docs/foundation/01-product-foundation.md` §3–4 & §6, `02-domain-and-data.md` §1–5 & §6, `03-architecture-and-contracts.md` §2–3, `04-ux-and-screens.md` (`SCR-008`, `SCR-009`), `DESIGN.md`

## 2. Scope Fences

| Category | Confirmed Boundary | Evidence / ASM |
| --- | --- | --- |
| In-Scope | `pnpm admin:*` operator CLI (`grant-role`, `revoke-role`, `request-erasure`), `SCR-009` immutable `AuditLog` viewer, `SCR-008` bilingual catalog CRUD/publish/archive (`ERR_CATALOG_001/002`), and `GET /api/v1/admin/metrics` anonymized KPI strip | Gate 0 `SIGNED-OFF v1.1` |
| Out-of-Scope | Web UI User-Management CRM screen for browsing individual player emails/saves (`Won't-Have` per Ponytail), hard-deleting catalog rows | `01-product-foundation.md` §4, `BR-GLOBAL-008` |

## 3. Story Table

| Story ID | Title | Status | Effort | Priority | Depends-On | Shard |
| --- | --- | --- | --- | --- | --- | --- |
| `US-ADM-01` | Audited `pnpm admin:*` operator CLI & immutable `AuditLog` viewer | `[ ]` | `M` | `P1` | `L2, L3, US-AUTH-01` | `US-ADM-01-operator-cli-and-immutable-audit-viewer.md` |
| `US-ADM-02` | Bilingual Catalog Studio & anonymized learning KPI panel | `[ ]` | `L` | `P1` | `US-ADM-01, US-EDU-01, US-SCN-02` | `US-ADM-02-bilingual-catalog-studio-and-kpi-panel.md` |
