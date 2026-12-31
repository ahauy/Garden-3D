---
epic_id: "EPIC-01"
slug: "auth-and-privacy"
status: "todo"
moscow: "Must"
priority: "P0"
traces_to:
  goals:
    - "OBJ-004"
  business_rules:
    - "BR-GLOBAL-001"
    - "BR-GLOBAL-002"
    - "BR-GLOBAL-009"
    - "BR-GLOBAL-010"
  personas:
    - "Everyday Beginner Learner (Youth / Adult)"
    - "Young Learner / Family Player (Child < 16 with Parent/Guardian Consent)"
    - "Botanical Content Admin (Admin)"
---

# `EPIC-01` — `Authentication, All-Ages Privacy & Account Erasure`

> Target path: `docs/backlog/epics/EPIC-01-auth-and-privacy/README.md`.

## 1. Epic Outcome & Traceability

- **Confirmed User / Business Outcome:** Secure Email and Google OAuth authentication via same-origin Next.js BFF and PostgreSQL-backed sessions, public `/privacy` & `/terms` pages for Google OAuth verification, `< 16` Parental Consent Gate (`NĐ 13/2023/NĐ-CP` & COPPA), minimal PII (`email` + `display_name`), and self-service 14-day grace / `<= 30-day` hard-delete erasure.
- **Target KPI:** `OBJ-004` (`0` unmasked PII leaks, `100%` erasure completion within `<= 30` calendar days).
- **Traced Goals:** `OBJ-004`
- **Traced Global Rules:** `BR-GLOBAL-001`, `BR-GLOBAL-002`, `BR-GLOBAL-009`, `BR-GLOBAL-010`
- **Target Personas:** Everyday Beginner Learner, Young Learner / Family Player, Botanical Content Admin
- **Foundation References:** `docs/foundation/01-product-foundation.md`, `02-domain-and-data.md`, `03-architecture-and-contracts.md`, `04-ux-and-screens.md`, `adr/ADR-003-auth-and-minimal-pii-all-ages.md`

## 2. Scope Fences

| Category | Confirmed Boundary | Evidence / ASM |
| --- | --- | --- |
| In-Scope | Email & Google OAuth sign-in (`SCR-001`), public `/privacy` & `/terms` (`SCR-011`), `>= 16` self / `< 16` guardian consent gate, profile settings (`SCR-007`), 14-day `PendingErasure` recovery (`SCR-010`), and `<= 30-day` hard-delete purge job | Gate 0 `SIGNED-OFF v1.1`, `ADR-003` |
| Out-of-Scope | Anonymous guest sandbox saves, collecting DOB/phone/address/avatars, social profiles/chat, or Web UI Admin user-management CRM | `01-product-foundation.md` §4 (`Won't-Have`) |

## 3. Story Table

| Story ID | Title | Status | Effort | Priority | Depends-On | Shard |
| --- | --- | --- | --- | --- | --- | --- |
| `US-AUTH-01` | Public landing, `/privacy` & `/terms`, Parental Consent Gate & Email/Google sign-in | `[ ]` | `M` | `P0` | `L2, L3` | `US-AUTH-01-landing-consent-and-signin.md` |
| `US-AUTH-02` | Profile prefs, 14-day `PendingErasure` recovery & `<= 30-day` hard-delete purge job | `[ ]` | `M` | `P0` | `US-AUTH-01` | `US-AUTH-02-profile-erasure-recovery-and-purge.md` |
