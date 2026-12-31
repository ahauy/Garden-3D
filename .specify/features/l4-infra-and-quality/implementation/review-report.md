# Gate 3 Adversarial Review Report — `l4-infra-and-quality`

- **Date:** `2026-12-31`
- **Reviewer:** `code-reviewer` subagent (read-only, adversarial)
- **Rounds:** `2` (max `3`)
- **Scope:** All uncommitted L4 changes vs `requirements.md`, `spec.md`, `plan.md`, `tasks.md`, `test-plan.md`, `context-pack.md`; Pass A (standards/security), Pass B (spec fidelity), Pass C (lean, diff > 300 lines), Pass D (UI/a11y — `LocaleSwitchButton` accessible-name fix).

## Round 1 Findings

| ID | Severity | Pass | Finding | Resolution |
| --- | --- | --- | --- | --- |
| `SEC-001` | Medium | A/B | Unmatched request pathname fell back to raw URL in telemetry route/latency labels, leaking opaque path secrets | **Fixed** — `resolveRouteLabel` returns `'<unmatched>'` when `routeOptions.url` is absent; removed pathname fallback. Added test asserting `/api/v1/reset/secret-token-123` yields `GET <unmatched>` with no span containing the secret. |
| `REL-001` | Medium | A | `flush(timeoutMs)` resolved on timeout but background drain kept sending queued payloads and left timers alive | **Fixed** — queue now tracks active cycle/send and cancels on flush timeout: clears pending queue, aborts active `AbortController`, ends drain loop. Mirrored in API and web adapters; tests assert 1 fetch call, aborted signal, and no subsequent calls after flush timeout. |
| `REL-002` | Medium | A/B | Fastify `onError` captured expected 4xx `ApiError`/validation failures as telemetry errors, flooding queue | **Fixed** — added `shouldCaptureTelemetryError` skipping numeric `statusCode`/`status` `< 500`; test asserts 401 `ApiError` produces zero captured errors while generic 500 errors remain captured. |
| `LEAN-001` | Medium (Lean) | C | API and web telemetry core duplicated ~90% (queue/Sentry/OTLP payload logic); repeated Playwright `browserName` | **Accepted debt / partially reduced** — added `ponytail:` ceiling + upgrade path comments in both telemetry cores (extract browser-safe shared `@greenspace/contracts/telemetry` core if a third consumer or drift appears); hoisted Playwright `browserName` and top-level `headless`. Documented as deliberate browser/Node isolation. |
| `SPEC-001` | Low | B | Gate 4 docs asserted `DEV_COMPLETE` before T-L4-12..14 closeout sync; Docker daemon wording imprecise | **Fixed** — final closeout sync performed after review approval: `tasks.md`, shard status/checkboxes/exit evidence, backlog queue `[x]`, feature CHANGELOG, baseline closeout note; README Docker daemon wording aligned. |

**Pass D (UI/A11y):** clean — `LocaleSwitchButton` accessible name includes visible label in both locales; no token/style/motion changes; Playwright/axe 3 viewports pass.

## Round 2 Verification

- **Verdict:** `APPROVE` — `0` Critical, `0` High, `0` Medium open.
- `SEC-001`, `REL-001`, `REL-002` confirmed resolved; `LEAN-001` accepted/deferred with documented upgrade path; `SPEC-001` closed during T-L4-13/14.
- Re-run checks: `pnpm lint` PASS; `pnpm typecheck` PASS; `pnpm test:unit` PASS (8 files / 69 tests); `pnpm test:web` PASS (7 files / 52 tests); plus final consolidated verification recorded in `slice-1..3` reports and shard exit evidence.

## Gate 3 Decision

- **Zero unresolved Critical findings.** Zero open High/Medium findings. Approved for Gate 3 → Gate 4 docs and closeout.
