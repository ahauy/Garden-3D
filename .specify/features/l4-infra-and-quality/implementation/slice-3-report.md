# Slice 3 Report — `SLICE-L4-03` (`L4-T03`)

- **Date:** `2026-12-31`
- **Status:** `COMPLETE` (TDD; all slice + consolidated checks pass)

## Implemented

- `apps/api/src/infrastructure/telemetry/sanitize.ts`: wraps existing `maskSensitiveString`/`sanitizeLogValue` for telemetry text/record sanitization and stack-free `normalizeErrorEvent(error)`.
- `apps/api/src/infrastructure/telemetry/index.ts`:
  - `DEFAULT_TELEMETRY_TIMEOUT_MS = 2000`, `DEFAULT_TELEMETRY_MAX_QUEUE = 32`; injectable `TelemetryFetch`, clock, OTel ID generator; bounded FIFO queue dropping oldest entries over `maxQueue`.
  - `createSentryAdapter`: validates DSN (`http(s)://<key>@<host>/<projectId>`), posts to `${protocol}//${host}/api/${projectId}/store/` with `X-Sentry-Auth`; sanitized `{ platform, level, message, timestamp, environment, tags, extra }` payload; disabled/no-op when DSN unset or malformed.
  - `createOtelAdapter`: validates `http(s)` endpoint and normalizes to `/v1/traces`; OTLP JSON `resourceSpans` → `scopeSpans` → spans for `captureError` (`error:<name>`, status code 2) and `recordLatency` (status 1/2, attributes); ids normalized hex via injectable generator.
  - `createTelemetry`: reads `SENTRY_DSN` and `OTEL_EXPORTER_OTLP_ENDPOINT` from `env ?? process.env`, composites adapters (`enabled` if either enabled), bounded fan-out `flush`.
  - Every send aborts via `AbortController` after timeout; network errors/rejections/non-2xx/timeouts silently dropped; `flush(timeoutMs?)` races drain vs timeout, never rejects, defaults to `2000ms`.
- `apps/api/src/server.ts`: `CreateApiServerOptions.telemetry?`; defaults to `createTelemetry()`; `onError` captures sanitized error with `request_id`/method/route template; `onResponse` records latency + `http.method`/`http.status_code` without awaiting; `onClose` flushes bounded by `DEFAULT_TELEMETRY_TIMEOUT_MS`; telemetry hook errors swallowed.
- `apps/web/src/lib/telemetry/sanitize.ts` + `index.ts`: browser-safe mirror sanitizer (no Node imports), `createSentryAdapter` (`greenspace-web-telemetry/1.0`), `createOtelAdapter`, `createWebTelemetry` reading `NEXT_PUBLIC_SENTRY_DSN` / `NEXT_PUBLIC_OTEL_EXPORTER_OTLP_ENDPOINT` with non-public alias fallback and guarded `process` access.
- Tests:
  - `apps/api/test/unit/telemetry.unit.test.ts` (20 tests): constants, text/record sanitization + non-mutation + stack strip, Sentry DSN parsing/disabled/malformed, capture/flush payloads, latency spans, queue cap, hanging/error/non-2xx silent drop, non-blocking Fastify health response with hanging telemetry, bounded `app.close()`.
  - `apps/web/test/unit/telemetry.test.ts` (13 tests): constants, sanitizer mirror, `NEXT_PUBLIC_*` + alias env resolution, disabled/invalid zero-fetch, Sentry/OTel payload masking, queue cap, hung fetch silent flush, never-throws behavior.

## Verification

| Command | Result | Evidence |
| --- | --- | --- |
| `pnpm test:unit` | PASS | 8 files / 67 tests (incl. 20 telemetry tests) |
| `pnpm test:web` | PASS | 7 files / 51 tests (incl. 13 telemetry tests + 7 shell tests) |
| `pnpm lint` | PASS | 0 errors |
| `pnpm typecheck` | PASS | all 4 workspace projects |
