---
epic_id: "EPIC-04"
slug: "diagnosis-almanac-badges"
status: "todo"
moscow: "Must"
priority: "P0"
traces_to:
  goals:
    - "OBJ-001"
    - "OBJ-003"
  business_rules:
    - "BR-GLOBAL-002"
    - "BR-GLOBAL-006"
    - "BR-GLOBAL-007"
  personas:
    - "Everyday Beginner Learner (Youth / Adult)"
    - "Young Learner / Family Player (Child < 16 with Parent/Guardian Consent)"
---

# `EPIC-04` — `Episode-Scoped Diagnosis Reports, Botanical Almanac & Mastery Badges`

> Target path: `docs/backlog/epics/EPIC-04-diagnosis-almanac-badges/README.md`.

## 1. Epic Outcome & Traceability

- **Confirmed User / Business Outcome:** When plants enter `Stressed`, `Wilting`, or `Dead`, learners receive localized (`vi-VN`/`en-US`), non-spammy episode-scoped `DiagnosisReport`s explaining the botanical cause and guided rescue/replant steps (tracking `outcome` for `OBJ-001`), while healthy `Mature` milestones unlock `Botanical Almanac` articles and idempotent `MasteryBadge`s.
- **Target KPI:** `OBJ-001` (`>= 60%` post-diagnosis recovery rate across closed `StressEpisode`s), `OBJ-003` (`>= 2` `AlmanacEntry` / `MasteryBadge` unlocks among `>= 40%` of active players).
- **Traced Goals:** `OBJ-001`, `OBJ-003`
- **Traced Global Rules:** `BR-GLOBAL-002`, `BR-GLOBAL-006`, `BR-GLOBAL-007`
- **Target Personas:** Everyday Beginner Learner, Young Learner / Family Player
- **Foundation References:** `docs/foundation/01-product-foundation.md` §2 & §6, `02-domain-and-data.md` §2–3 & §6, `04-ux-and-screens.md` (`SCR-004`, `SCR-006`), `DESIGN.md`

## 2. Scope Fences

| Category | Confirmed Boundary | Evidence / ASM |
| --- | --- | --- |
| In-Scope | `StressEpisode` `DiagnosisReport` persistence (`open -> recovered | died | replanted`), `SCR-004` rescue/replant drawer, idempotent `AlmanacProgress` & `MasteryBadge` unlocks, and `SCR-006` gallery | Gate 0 `SIGNED-OFF v1.1` (`BR-GLOBAL-006`, `007`) |
| Out-of-Scope | Public leaderboards, social badge sharing (`Won't-Have`), or Admin article authoring UI (`EPIC-06`) | `01-product-foundation.md` §4 |

## 3. Story Table

| Story ID | Title | Status | Effort | Priority | Depends-On | Shard |
| --- | --- | --- | --- | --- | --- | --- |
| `US-EDU-01` | Episode-scoped localized Diagnosis Reports & guided rescue/replant | `[ ]` | `M` | `P0` | `US-SIM-02, L3` | `US-EDU-01-episode-diagnosis-and-guided-rescue.md` |
| `US-EDU-02` | Idempotent Botanical Almanac unlocks & Mastery Badges gallery | `[ ]` | `M` | `P0` | `US-SIM-02, L3` | `US-EDU-02-botanical-almanac-and-mastery-badges.md` |
