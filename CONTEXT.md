# CONTEXT.md — Shared Language (Ubiquitous Language)

> **Purpose:** A single "shared language" for human developers and AI agents. Agents read this file to decode project-specific jargon instead of guessing every time. This implements the Ubiquitous Language pattern (Eric Evans, _Domain-Driven Design_) — origin: `mattpocock/skills`.
>
> **Role in Framework:** `CONTEXT.md` serves as the "Data Plane" bridging the Control Plane (BA pipeline & governance) with execution. Whenever `domain-modeling` or an elicitation interview introduces or refines a domain concept, it must **update inline** this file. Nobody reinvents terminology across sessions.

## Usage Rules

1. **One-line concise definitions** for each term — do not replicate extensive documentation.
2. **Before / After** comparisons to demonstrate value: verbose phrase (Before) → concise shorthand (After).
3. **Naming consistency:** variables, functions, components, and files must strictly adhere to the terms established here.
4. **Update inline:** whenever a decision or definition surfaces during elicitation or domain modeling, add or update the entry immediately (link to the relevant ADR if it is an architectural decision).
5. **Soft immutability:** never delete terms already in use across the codebase; mark them as `deprecated → alias`.

## Glossary (GreenSpace 3D)

| Term | Short definition | Before (verbose) | After (concise) | Notes |
| --- | --- | --- | --- | --- |
| **Growing Space** (`GrowingSpace`) | A player-owned personal 3D gardening area instantiated from one of the 4 environment types | "khu vực trồng cây riêng của mỗi người chơi" | "**Growing Space**" | `BR-GLOBAL-003` |
| **Space Environment Type** (`SpaceEnvironmentType`) | One of 4 selectable physical contexts (`mini_rooftop`, `balcony`, `open_plot`, `greenhouse`) defining microclimate constraints | "4 loại bối cảnh sân thượng, ban công, mảnh đất, nhà kính" | "**Space Environment Type**" | `02-domain-and-data.md` |
| **Microclimate** | Environmental modifiers of a `GrowingSpace` (`temperature`, `humidity`, `weather_exposure`, sunlight angle) that interact with plant care | "điều kiện nắng, mưa, nhiệt độ, độ ẩm riêng của từng không gian" | "**Microclimate**" | `BR-GLOBAL-004` |
| **Five Care Factors** | Core horticultural inputs evaluated per tick in integer basis points (`0..10000`): `moisture`, `light`, `soil_type` (with derived static `pH`), `nutrients`, and `pest_pressure` | "5 yếu tố nước, ánh sáng, loại đất, phân bón và sâu bệnh" | "**Five Care Factors**" | `BR-GLOBAL-004` |
| **Sim Engine** (`sim-engine`) | Pure TypeScript deterministic botanical simulation core (integer basis-point math + seeded PRNG) shared between the 60fps browser client and backend replay validator | "động cơ tính toán sinh trưởng cây dùng chung giữa client và server" | "**Sim Engine**" | [ADR-002](adr/ADR-002-deterministic-shared-simulation-engine.md) |
| **Command-Batch Replay** (`CommandBatchReplay`) | Sync protocol where client sends ordered care/time commands from `expected_version` and server replays `sim-engine` against persisted `rng_state` | "cơ chế gửi danh sách thao tác để server chạy lại mô phỏng chống gian lận" | "**Command-Batch Replay**" | `BR-GLOBAL-005`, [ADR-002](adr/ADR-002-deterministic-shared-simulation-engine.md) |
| **Fast-Forward** | Player-triggered compressed-time advancement (`+6h` or `+24h`, max `<= 7 sim days`/batch) running deterministic `sim-engine` ticks immediately | "nút tua nhanh thời gian để xem cây lớn hoặc phản ứng ngay" | "**Fast-Forward**" | `BR-GLOBAL-005` |
| **Stress Episode** (`StressEpisode`) | A contiguous plant-stress cycle for one `primary_cause` tracked by a single `DiagnosisReport` (`open -> recovered | died | replanted`) without duplicate alert spam | "một đợt cây bị bệnh liên tục từ lúc phát triệu chứng đến khi hồi phục hoặc chết" | "**Stress Episode**" | `BR-GLOBAL-006`, `OBJ-001` |
| **Diagnosis Report** (`DiagnosisReport`) | Localized (`vi-VN`/`en-US`) episode-scoped cause-and-effect explanation, rescue guide, and resolution outcome emitted when a plant enters `Stressed`, `Wilting`, or `Dead` | "phiếu chẩn đoán giải thích vì sao cây bị yếu/héo/chết và cách cứu" | "**Diagnosis Report**" | `BR-GLOBAL-006` |
| **Botanical Almanac** (`AlmanacEntry`) | Unlockable encyclopedia entries documenting real care knowledge per `PlantSpecies` as players reach healthy milestones | "sổ tay kiến thức thực vật mở khóa dần khi chăm cây khỏe" | "**Botanical Almanac**" | `BR-GLOBAL-007` |
| **Mastery Badge** (`MasteryBadge`) | Idempotent achievement awarded when a player demonstrates healthy plant-care milestones or scenario mastery | "huy hiệu thành thạo chăm sóc cây trồng" | "**Mastery Badge**" | `BR-GLOBAL-007` |
| **Guided Care Scenario** (`CareScenario`) | Short, goal-oriented plant-care or species-selection challenge (`allowed_species_ids[]`) staged in an isolated scenario `GrowingSpace` | "nhiệm vụ hoặc tình huống thực hành chăm sóc cây ngắn" | "**Guided Care Scenario**" | `01-product-foundation.md`, `02-domain-and-data.md` |
| **Parental Consent Gate** | Registration gate where learners `>= 16` self-register and learners `< 16` register with a Parent/Guardian email and explicit guardian consent attestation | "cổng xác nhận tuổi và đồng ý của phụ huynh cho trẻ dưới 16 tuổi" | "**Parental Consent Gate**" | `BR-GLOBAL-009`, [ADR-003](adr/ADR-003-auth-and-minimal-pii-all-ages.md) |
| **2D Fallback Mode** | Device-local (`localStorage`) lightweight non-WebGL interactive representation of a `GrowingSpace` preserving full telemetry and care actions on weak GPUs | "chế độ hiển thị 2D khi thiết bị có WebGL yếu" | "**2D Fallback Mode**" | `04-ux-and-screens.md`, `DESIGN.md` |

### Examples (Illustrative, from mattpocock/skills)

| Before                                                                                                               | After                                                    |
| -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| "There's a problem when a lesson inside a section of a course is made 'real' (i.e. given a spot in the file system)" | "There's a problem with the **materialization cascade**" |

## Where to Look

- **Scan codebase** to identify existing implicit terms or jargon not yet cataloged here → add them to the table.
- **`adr/`** for load-bearing architectural decisions that require extensive rationale (link from the glossary where applicable).
- **`.specify/features/<slug>/`** for full business rules and finite state machines (this file is an index of ubiquitous language, not a substitute for formal SRS documents).

## Module Map

| Module | Responsibility | Public Interface | Depends On |
| --- | --- | --- | --- |
| `packages/sim-engine` (`@greenspace/sim-engine`) | Pure deterministic integer basis-point (`0..10000`) botanical simulation core: safe-integer BP math, SplitMix64 64-bit `BigInt` PRNG, 5-soil static `pH` lookup, 5-factor + `Microclimate` tick reducer, dual Health/Growth lifecycles, 7 care commands, and deduplicated `StressEpisode` events (`US-SIM-01`) | `packages/sim-engine/src/index.ts` (`stepSimulationBatch`, `BP_MIN`, `BP_MAX`, `BasisPoints`, `clampBasisPoints`, `addBasisPoints`, `scaleBasisPoints`, `normalizeRngState`, `nextRngValue`, `nextRngInt`, `SOIL_TYPES`, `SOIL_PROFILES`, `getSoilProfile`, `formatPhTenths`, `evaluateActiveCauses`, `selectDominantCause`, `stepLivingPlantTick`, `SimValidationError`) | *None* (zero runtime dependencies; `ADR-002`) |
| `packages/contracts` (`@greenspace/contracts`) | Shared Zod response/error envelopes, domain primitives, 13 `ERR_<DOMAIN>_###` codes + HTTP status map, auth/profile DTOs & `BR-GLOBAL-001` route classifiers (`US-AUTH-01`), and deterministic `.test`-only synthetic botanical/account fixture factories (`test-fixtures`) | `packages/contracts/src/index.ts`, `packages/contracts/src/auth.ts`, `packages/contracts/test-fixtures/index.ts` (`@greenspace/contracts/test-fixtures`) | `zod` |
| `apps/api` (`@greenspace/api`) | Fastify 5 HTTP core (Zod envelopes, `/api/v1/health`, `GET/PATCH /api/v1/me`, `POST /api/v1/me/erasure-{request,cancel}`, `/api/auth/*` Email Magic Link & Google OAuth PKCE + sign-out, Auth.js v5 Drizzle adapter, `BR-GLOBAL-009` Parental Consent & `AccountErasureService` + scheduled hard-delete purge job, DB session/RBAC/BOLA/CSRF guards, 24h idempotency, sliding-window rate limits, masked Pino logger, non-blocking bounded Sentry/OTel telemetry hooks), Drizzle PG16 15-table schema & migrations, `greenspace_app` role permissions, and write-time `HMAC-SHA256` audit helper | `apps/api/src/server.ts`, `apps/api/src/domain/auth/`, `apps/api/src/jobs/purge-erasure.ts`, `apps/api/src/http/{plugins,routes}/`, `apps/api/src/infrastructure/{auth,db,audit,logging,telemetry}/` (`L1`, `L2`, `L4`, `US-AUTH-01`, `US-AUTH-02`) | `@greenspace/contracts`, `@greenspace/sim-engine`, `fastify`, `fastify-type-provider-zod`, `pino`, `zod`, `drizzle-orm`, `pg` |
| `apps/web` (`@greenspace/web`) | Next.js 15 App Router + React 19 + Tailwind CSS v4 shell, same-origin `/api/v1/*` & `/api/auth/*` BFF proxies, protected-route redirect middleware (`BR-GLOBAL-001`), `SCR-001` (`/`) Parental Consent Gate & auth UI, static bilingual `SCR-011` (`/privacy`, `/terms`), `SCR-007` (`/settings`) profile/graphics/erasure UI, `SCR-010` (`/account/recovery`) grace recovery UI, authenticated `/spaces` landing shell, `DESIGN.md` tokens & typography, `vi-VN`/`en-US` i18n + CI parity script, responsive `SHELL-01..03`, global 4-state UX + 13-code error mapper, `useReducedMotion`, `localStorage` graphics store, browser-safe Sentry/OTel telemetry adapters, and Playwright + `axe-core` 3-viewport E2E suite | `apps/web/src/{app,components/{auth,legal,recovery,settings,spaces,shells,ux-states},i18n,lib,styles}/`, `apps/web/src/middleware.ts`, `apps/web/e2e/` (`L3`, `L4`, `US-AUTH-01`, `US-AUTH-02`) | `@greenspace/contracts`, `@greenspace/sim-engine`, `next`, `react`, `react-dom` |
