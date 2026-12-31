---
epic_id: "EPIC-02"
slug: "growing-spaces-hub"
status: "todo"
moscow: "Must"
priority: "P0"
traces_to:
  goals:
    - "OBJ-002"
  business_rules:
    - "BR-GLOBAL-002"
    - "BR-GLOBAL-003"
    - "BR-GLOBAL-008"
  personas:
    - "Everyday Beginner Learner (Youth / Adult)"
    - "Young Learner / Family Player (Child < 16 with Parent/Guardian Consent)"
---

# `EPIC-02` — `Multi-Space Personal Garden Hub`

> Target path: `docs/backlog/epics/EPIC-02-growing-spaces-hub/README.md`.

## 1. Epic Outcome & Traceability

- **Confirmed User / Business Outcome:** Authenticated learners can create, inspect health/clock summaries of, soft-archive, reset, and switch freely across up to `8` active personal sandbox `GrowingSpace`s spanning all 4 `SpaceEnvironmentType` contexts (`mini_rooftop`, `balcony`, `open_plot`, `greenhouse`), isolated from `ScenarioAttempt` spaces.
- **Target KPI:** `OBJ-002` (`>= 50%` of active players experimenting across `>= 2` of the 4 `SpaceEnvironmentType` contexts within 30 days).
- **Traced Goals:** `OBJ-002`
- **Traced Global Rules:** `BR-GLOBAL-002`, `BR-GLOBAL-003`, `BR-GLOBAL-008`
- **Target Personas:** Everyday Beginner Learner, Young Learner / Family Player
- **Foundation References:** `docs/foundation/01-product-foundation.md` §4 & §6, `02-domain-and-data.md` §1–2 & §6, `03-architecture-and-contracts.md` §3, `04-ux-and-screens.md` (`SCR-002`), `DESIGN.md`

## 2. Scope Fences

| Category | Confirmed Boundary | Evidence / ASM |
| --- | --- | --- |
| In-Scope | Sandbox `GrowingSpace` creation from published `SpaceTemplate`s (`<= 8` active cap), environment microclimate preview, space health/clock summary cards, soft-archive, and space reset on `SCR-002` | Gate 0 `SIGNED-OFF v1.1` (`BR-GLOBAL-003`) |
| Out-of-Scope | Visiting other players' spaces (`Won't-Have`), `ScenarioAttempt` launching (`EPIC-05`), and 3D canvas rendering (`EPIC-07`) | `01-product-foundation.md` §4 |

## 3. Story Table

| Story ID | Title | Status | Effort | Priority | Depends-On | Shard |
| --- | --- | --- | --- | --- | --- | --- |
| `US-SPC-01` | Create & switch personal sandbox `GrowingSpace`s across 4 environment types | `[ ]` | `M` | `P0` | `US-AUTH-01` | `US-SPC-01-create-and-switch-sandbox-spaces.md` |
| `US-SPC-02` | Space health/clock summary cards, soft-archive & space reset | `[ ]` | `S` | `P0` | `US-SPC-01` | `US-SPC-02-space-summary-archive-and-reset.md` |
