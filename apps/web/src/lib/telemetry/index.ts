import {
  normalizeErrorEvent,
  sanitizeTelemetryRecord,
  sanitizeTelemetryText,
} from './sanitize';

export { normalizeErrorEvent, sanitizeTelemetryRecord, sanitizeTelemetryText } from './sanitize';

export const DEFAULT_TELEMETRY_TIMEOUT_MS = 2000;
export const DEFAULT_TELEMETRY_MAX_QUEUE = 32;

export type TelemetryEnv = Readonly<Record<string, string | undefined>>;

export interface TelemetryHttpRequest {
  readonly method: 'POST';
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
  readonly signal: AbortSignal;
}

export type TelemetryFetch = (
  url: string,
  init: TelemetryHttpRequest,
) => Promise<{ readonly ok: boolean; readonly status: number }>;

export interface TelemetryLatencySpan {
  readonly name: string;
  readonly durationMs: number;
  readonly status?: 'ok' | 'error' | undefined;
  readonly attributes?: Readonly<Record<string, string | number | boolean>> | undefined;
}

export interface TelemetryClient {
  readonly enabled: boolean;
  captureError(error: unknown, context?: Record<string, unknown>): void;
  recordLatency(span: TelemetryLatencySpan): void;
  flush(timeoutMs?: number): Promise<void>;
}

type TelemetryClock = () => Date | number | string;
type TelemetryIdGenerator = (byteLength: number) => string;

interface QueuedPayload {
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}

interface QueueController {
  enqueue(payload: QueuedPayload): void;
  flush(timeoutMs?: number): Promise<void>;
}

function normalizeTimeout(value: number | undefined, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return Math.floor(value);
  }
  return fallback;
}

function normalizeMaxQueue(value: number | undefined): number {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return Math.floor(value);
  }
  return DEFAULT_TELEMETRY_MAX_QUEUE;
}

function resolveNowDate(clock?: TelemetryClock): Date {
  if (!clock) {
    return new Date();
  }
  try {
    const value = clock();
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      return value;
    }
    if (typeof value === 'number' || typeof value === 'string') {
      const parsed = new Date(value);
      if (!Number.isNaN(parsed.getTime())) {
        return parsed;
      }
    }
  } catch {
    // Fall back to epoch below; telemetry must never throw.
  }
  return new Date(0);
}

const defaultTelemetryFetch: TelemetryFetch = async (url, init) => {
  const response = await globalThis.fetch(url, {
    method: init.method,
    headers: init.headers,
    body: init.body,
    signal: init.signal,
  });
  return { ok: response.ok, status: response.status };
};

// ponytail: API and web telemetry cores mirror each other for browser/Node isolation; ceiling is duplicated queue/payload logic. Upgrade path: extract a browser-safe shared core (e.g. @greenspace/contracts/telemetry) if a third consumer or drift appears.
function createRequestQueue(options: {
  readonly enabled: boolean;
  readonly fetchImpl: TelemetryFetch;
  readonly timeoutMs: number;
  readonly maxQueue: number;
}): QueueController {
  const queue: QueuedPayload[] = [];
  let active: Promise<void> | null = null;
  let cancelActiveSend: (() => void) | null = null;
  let cancelActiveCycle: (() => void) | null = null;

  async function sendPayload(payload: QueuedPayload): Promise<void> {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelSend: (() => void) | null = null;
    const timeout = new Promise<{ readonly ok: boolean; readonly status: number }>((resolve) => {
      timer = setTimeout(() => {
        controller.abort();
        resolve({ ok: false, status: 0 });
      }, options.timeoutMs);
    });
    const cancelled = new Promise<{ readonly ok: boolean; readonly status: number }>((resolve) => {
      cancelSend = () => {
        controller.abort();
        resolve({ ok: false, status: 0 });
      };
    });
    cancelActiveSend = cancelSend;
    const request = Promise.resolve()
      .then(() =>
        options.fetchImpl(payload.url, {
          method: 'POST',
          headers: payload.headers,
          body: payload.body,
          signal: controller.signal,
        }),
      )
      .catch(() => ({ ok: false, status: 0 }));
    try {
      await Promise.race([request, timeout, cancelled]);
    } catch {
      // Drop silently; collector errors never reach callers.
    } finally {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      if (cancelActiveSend === cancelSend) {
        cancelActiveSend = null;
      }
    }
  }

  function drain(): Promise<void> | null {
    if (active) {
      return active;
    }
    if (queue.length === 0) {
      return null;
    }
    const cycle = { cancelled: false };
    cancelActiveCycle = () => {
      cycle.cancelled = true;
    };
    active = (async () => {
      try {
        while (!cycle.cancelled) {
          const next = queue.shift();
          if (next === undefined) {
            break;
          }
          await sendPayload(next);
        }
      } catch {
        // Drop silently.
      } finally {
        active = null;
        cancelActiveCycle = null;
        if (queue.length > 0) {
          void drain();
        }
      }
    })();
    return active;
  }

  function cancelPending(): void {
    cancelActiveCycle?.();
    queue.length = 0;
    const cancel = cancelActiveSend;
    cancelActiveSend = null;
    cancel?.();
  }

  function enqueue(payload: QueuedPayload): void {
    if (!options.enabled || options.maxQueue <= 0) {
      return;
    }
    queue.push(payload);
    if (queue.length > options.maxQueue) {
      queue.splice(0, queue.length - options.maxQueue);
    }
    void drain();
  }

  function flush(timeoutMs?: number): Promise<void> {
    if (!options.enabled) {
      return Promise.resolve();
    }
    const limit = normalizeTimeout(timeoutMs, options.timeoutMs);
    return new Promise<void>((resolve) => {
      let settled = false;
      const finish = (): void => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        resolve();
      };
      const timer: ReturnType<typeof setTimeout> = setTimeout(() => {
        cancelPending();
        finish();
      }, limit);
      const pending = drain();
      if (!pending) {
        finish();
        return;
      }
      pending.then(finish, finish);
    });
  }

  return { enqueue, flush };
}

function resolveEnvironmentName(
  env: string | TelemetryEnv | undefined,
  fallback: string,
): string {
  if (typeof env === 'string') {
    const trimmed = env.trim();
    return trimmed.length > 0 ? trimmed : fallback;
  }
  if (env) {
    const candidate = env['NODE_ENV'] ?? env['APP_ENV'];
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }
  return fallback;
}

export interface ParsedSentryDsn {
  readonly endpoint: string;
  readonly publicKey: string;
}

const SENTRY_DSN_PATTERN = /^(https?):\/\/([^@\s/]+)@([^/\s?#]+)\/([^/\s?#]+)\/?$/;

export function parseSentryDsn(raw: string | undefined): ParsedSentryDsn | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const candidate = raw.trim();
  if (candidate.length === 0) {
    return null;
  }
  const match = SENTRY_DSN_PATTERN.exec(candidate);
  if (!match) {
    return null;
  }
  const protocol = match[1] ?? '';
  const publicKey = match[2] ?? '';
  const host = match[3] ?? '';
  const projectId = match[4] ?? '';
  const endpoint = `${protocol}://${host}/api/${projectId}/store/`;
  try {
    const parsed = new URL(endpoint);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
  } catch {
    return null;
  }
  return { endpoint, publicKey };
}

export interface SentryAdapterOptions {
  readonly dsn?: string | undefined;
  readonly fetchImpl?: TelemetryFetch | undefined;
  readonly timeoutMs?: number | undefined;
  readonly maxQueue?: number | undefined;
  readonly serviceName?: string | undefined;
  readonly env?: string | TelemetryEnv | undefined;
  readonly now?: TelemetryClock | undefined;
}

export function createSentryAdapter(options: SentryAdapterOptions = {}): TelemetryClient {
  const parsed = parseSentryDsn(options.dsn);
  const enabled = parsed !== null;
  const serviceName = options.serviceName ?? 'greenspace-web';
  const environment = resolveEnvironmentName(options.env, 'production');
  const timeoutMs = normalizeTimeout(options.timeoutMs, DEFAULT_TELEMETRY_TIMEOUT_MS);
  const queue = createRequestQueue({
    enabled,
    fetchImpl: options.fetchImpl ?? defaultTelemetryFetch,
    timeoutMs,
    maxQueue: normalizeMaxQueue(options.maxQueue),
  });

  function buildBody(error: unknown, context?: Record<string, unknown>): string {
    const errorEvent = normalizeErrorEvent(error);
    const safeContext = sanitizeTelemetryRecord(context ?? {});
    return JSON.stringify({
      platform: 'javascript',
      level: 'error',
      message: errorEvent.message.length > 0 ? errorEvent.message : errorEvent.name,
      timestamp: resolveNowDate(options.now).toISOString(),
      environment,
      tags: { service: serviceName },
      extra: { ...safeContext, error: errorEvent },
    });
  }

  return {
    enabled,
    captureError(error, context) {
      if (!enabled || parsed === null) {
        return;
      }
      try {
        queue.enqueue({
          url: parsed.endpoint,
          headers: {
            'Content-Type': 'application/json',
            'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${parsed.publicKey}, sentry_client=greenspace-web-telemetry/1.0`,
          },
          body: buildBody(error, context),
        });
      } catch {
        // Drop silently.
      }
    },
    recordLatency() {
      // Sentry adapter only captures error events.
    },
    flush(timeoutMsOverride) {
      return queue.flush(timeoutMsOverride);
    },
  };
}

interface OtelAttribute {
  readonly key: string;
  readonly value:
    | { readonly stringValue: string }
    | { readonly boolValue: boolean }
    | { readonly intValue: string }
    | { readonly doubleValue: number };
}

function toOtelValue(value: unknown): OtelAttribute['value'] {
  if (typeof value === 'string') {
    return { stringValue: value };
  }
  if (typeof value === 'boolean') {
    return { boolValue: value };
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Number.isInteger(value) ? { intValue: String(value) } : { doubleValue: value };
  }
  let serialized: string;
  try {
    serialized = JSON.stringify(value) ?? String(value);
  } catch {
    serialized = '[UNSUPPORTED]';
  }
  return { stringValue: serialized };
}

function buildOtelAttributes(
  attributes: Readonly<Record<string, unknown>> | undefined,
): OtelAttribute[] {
  if (!attributes) {
    return [];
  }
  const sanitized = sanitizeTelemetryRecord(attributes);
  return Object.entries(sanitized).map(([key, value]) => ({
    key: sanitizeTelemetryText(key),
    value: toOtelValue(value),
  }));
}

function toUnixNano(dateMs: number): bigint {
  if (!Number.isFinite(dateMs)) {
    return 0n;
  }
  return BigInt(Math.trunc(dateMs)) * 1_000_000n;
}

interface OtelSpanRecord {
  readonly traceId: string;
  readonly spanId: string;
  readonly name: string;
  readonly kind: 1;
  readonly startTimeUnixNano: string;
  readonly endTimeUnixNano: string;
  readonly status: { readonly code: 1 | 2 };
  readonly attributes: readonly OtelAttribute[];
}

function buildOtelBody(serviceName: string, span: OtelSpanRecord): string {
  return JSON.stringify({
    resourceSpans: [
      {
        resource: {
          attributes: [{ key: 'service.name', value: { stringValue: serviceName } }],
        },
        scopeSpans: [{ scope: { name: '@greenspace/telemetry' }, spans: [span] }],
      },
    ],
  });
}

export function resolveOtelTracesUrl(raw: string | undefined): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const candidate = raw.trim();
  if (candidate.length === 0) {
    return null;
  }
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }
  if (!parsed.pathname.endsWith('/v1/traces')) {
    const basePath = parsed.pathname.replace(/\/+$/, '');
    parsed.pathname = `${basePath}/v1/traces`;
  }
  return parsed.toString();
}

export interface OtelAdapterOptions {
  readonly endpoint?: string | undefined;
  readonly fetchImpl?: TelemetryFetch | undefined;
  readonly timeoutMs?: number | undefined;
  readonly maxQueue?: number | undefined;
  readonly serviceName?: string | undefined;
  readonly env?: string | TelemetryEnv | undefined;
  readonly now?: TelemetryClock | undefined;
  readonly generateId?: TelemetryIdGenerator | undefined;
}

export function createOtelAdapter(options: OtelAdapterOptions = {}): TelemetryClient {
  const tracesUrl = resolveOtelTracesUrl(options.endpoint);
  const enabled = tracesUrl !== null;
  const serviceName = options.serviceName ?? 'greenspace-web';
  const timeoutMs = normalizeTimeout(options.timeoutMs, DEFAULT_TELEMETRY_TIMEOUT_MS);
  const queue = createRequestQueue({
    enabled,
    fetchImpl: options.fetchImpl ?? defaultTelemetryFetch,
    timeoutMs,
    maxQueue: normalizeMaxQueue(options.maxQueue),
  });

  let idCounter = 0;
  const generateId: TelemetryIdGenerator =
    options.generateId ??
    ((byteLength) => {
      idCounter += 1;
      return idCounter.toString(16).padStart(byteLength * 2, '0');
    });

  function nextId(byteLength: number): string {
    const length = byteLength * 2;
    let raw = '';
    try {
      raw = generateId(byteLength);
    } catch {
      raw = '';
    }
    const hex = raw.toLowerCase().replace(/[^0-9a-f]/g, '');
    if (hex.length === 0) {
      return '0'.repeat(length);
    }
    return hex.length >= length ? hex.slice(0, length) : hex.padStart(length, '0');
  }

  function createSpan(input: {
    readonly name: string;
    readonly startNs: bigint;
    readonly endNs: bigint;
    readonly code: 1 | 2;
    readonly attributes: readonly OtelAttribute[];
  }): OtelSpanRecord {
    return {
      traceId: nextId(16),
      spanId: nextId(8),
      name: sanitizeTelemetryText(input.name),
      kind: 1,
      startTimeUnixNano: input.startNs.toString(),
      endTimeUnixNano: input.endNs.toString(),
      status: { code: input.code },
      attributes: input.attributes,
    };
  }

  function enqueueSpan(span: OtelSpanRecord): void {
    if (!enabled || tracesUrl === null) {
      return;
    }
    try {
      queue.enqueue({
        url: tracesUrl,
        headers: { 'Content-Type': 'application/json' },
        body: buildOtelBody(serviceName, span),
      });
    } catch {
      // Drop silently.
    }
  }

  return {
    enabled,
    captureError(error, context) {
      if (!enabled) {
        return;
      }
      try {
        const event = normalizeErrorEvent(error);
        const attributes = buildOtelAttributes(context ?? {});
        attributes.push({
          key: 'error.type',
          value: { stringValue: event.name },
        });
        attributes.push({
          key: 'error.message',
          value: { stringValue: event.message },
        });
        const instant = toUnixNano(resolveNowDate(options.now).getTime());
        enqueueSpan(
          createSpan({
            name: `error:${event.name}`,
            startNs: instant,
            endNs: instant,
            code: 2,
            attributes,
          }),
        );
      } catch {
        // Drop silently.
      }
    },
    recordLatency(input) {
      if (!enabled) {
        return;
      }
      try {
        const durationMs =
          Number.isFinite(input.durationMs) && input.durationMs > 0 ? input.durationMs : 0;
        const endNs = toUnixNano(resolveNowDate(options.now).getTime());
        const durationNs = BigInt(Math.round(durationMs * 1_000_000));
        const startRaw = endNs - durationNs;
        enqueueSpan(
          createSpan({
            name: input.name,
            startNs: startRaw > 0n ? startRaw : 0n,
            endNs,
            code: input.status === 'error' ? 2 : 1,
            attributes: buildOtelAttributes(input.attributes),
          }),
        );
      } catch {
        // Drop silently.
      }
    },
    flush(timeoutMsOverride) {
      return queue.flush(timeoutMsOverride);
    },
  };
}

export interface WebTelemetryOptions {
  readonly env?: TelemetryEnv | undefined;
  readonly fetchImpl?: TelemetryFetch | undefined;
  readonly timeoutMs?: number | undefined;
  readonly maxQueue?: number | undefined;
  readonly serviceName?: string | undefined;
  readonly now?: TelemetryClock | undefined;
  readonly generateId?: TelemetryIdGenerator | undefined;
}

function readBrowserProcessEnv(): TelemetryEnv {
  if (typeof process === 'undefined' || !process.env) {
    return {};
  }
  return {
    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN ?? process.env.SENTRY_DSN,
    NEXT_PUBLIC_OTEL_EXPORTER_OTLP_ENDPOINT:
      process.env.NEXT_PUBLIC_OTEL_EXPORTER_OTLP_ENDPOINT ??
      process.env.OTEL_EXPORTER_OTLP_ENDPOINT,
    NODE_ENV: process.env.NODE_ENV,
  };
}

export function createWebTelemetry(options: WebTelemetryOptions = {}): TelemetryClient {
  const env = options.env ?? readBrowserProcessEnv();
  const serviceName = options.serviceName ?? 'greenspace-web';
  const environment = env['NODE_ENV'] ?? env['APP_ENV'] ?? 'production';
  const sentryDsn = env['NEXT_PUBLIC_SENTRY_DSN'] ?? env['SENTRY_DSN'];
  const otelEndpoint =
    env['NEXT_PUBLIC_OTEL_EXPORTER_OTLP_ENDPOINT'] ?? env['OTEL_EXPORTER_OTLP_ENDPOINT'];
  const sentry = createSentryAdapter({
    dsn: sentryDsn,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs,
    maxQueue: options.maxQueue,
    serviceName,
    env: environment,
    now: options.now,
  });
  const otel = createOtelAdapter({
    endpoint: otelEndpoint,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs,
    maxQueue: options.maxQueue,
    serviceName,
    env: environment,
    now: options.now,
    generateId: options.generateId,
  });
  const enabled = sentry.enabled || otel.enabled;

  return {
    enabled,
    captureError(error, context) {
      try {
        sentry.captureError(error, context);
      } catch {
        // Drop silently.
      }
      try {
        otel.captureError(error, context);
      } catch {
        // Drop silently.
      }
    },
    recordLatency(span) {
      try {
        sentry.recordLatency(span);
      } catch {
        // Drop silently.
      }
      try {
        otel.recordLatency(span);
      } catch {
        // Drop silently.
      }
    },
    flush(timeoutMsOverride) {
      try {
        return Promise.all([
          sentry.flush(timeoutMsOverride),
          otel.flush(timeoutMsOverride),
        ]).then(
          () => undefined,
          () => undefined,
        );
      } catch {
        return Promise.resolve();
      }
    },
  };
}
