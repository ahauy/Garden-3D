import { describe, expect, it, vi } from 'vitest';
import {
  createApiLogger,
} from '../../src/infrastructure/logging/logger.js';
import {
  createOtelAdapter,
  createSentryAdapter,
  createTelemetry,
  DEFAULT_TELEMETRY_MAX_QUEUE,
  DEFAULT_TELEMETRY_TIMEOUT_MS,
  parseSentryDsn,
  resolveOtelTracesUrl,
  type TelemetryClient,
  type TelemetryFetch,
  type TelemetryHttpRequest,
  type TelemetryLatencySpan,
} from '../../src/infrastructure/telemetry/index.js';
import {
  normalizeErrorEvent,
  sanitizeTelemetryRecord,
  sanitizeTelemetryText,
} from '../../src/infrastructure/telemetry/sanitize.js';
import { ApiError } from '../../src/http/plugins/envelope.js';
import { createApiServer } from '../../src/server.js';

interface CapturedRequest {
  readonly url: string;
  readonly init: TelemetryHttpRequest;
}

function createCapturingFetch(
  response: { readonly ok: boolean; readonly status: number } = { ok: true, status: 200 },
): { readonly calls: CapturedRequest[]; readonly fetchImpl: TelemetryFetch } {
  const calls: CapturedRequest[] = [];
  const fetchImpl: TelemetryFetch = async (url, init) => {
    calls.push({ url, init });
    return response;
  };
  return { calls, fetchImpl };
}

function createHangingFetch(): {
  readonly calls: CapturedRequest[];
  readonly fetchImpl: TelemetryFetch;
} {
  const calls: CapturedRequest[] = [];
  const fetchImpl: TelemetryFetch = (url, init) => {
    calls.push({ url, init });
    return new Promise(() => {
      // Never resolves; adapter must time out and drop silently.
    });
  };
  return { calls, fetchImpl };
}

function createServerRepositories() {
  return {
    healthProbe: { checkDatabase: async () => true },
    authSessionRepository: { findActiveUserByTokenHash: async () => null },
    auditLogRepository: { append: async () => {} },
  };
}

describe('Telemetry contract constants and sanitizers (REQ-L4-007/009)', () => {
  it('exposes the shared bounded timeout and queue defaults', () => {
    expect(DEFAULT_TELEMETRY_TIMEOUT_MS).toBe(2000);
    expect(DEFAULT_TELEMETRY_MAX_QUEUE).toBe(32);
  });

  it('masks emails, bearer tokens, and session cookies in text', () => {
    expect(sanitizeTelemetryText('contact alice@example.com')).toBe('contact a***@example.com');
    expect(sanitizeTelemetryText('Authorization: Bearer secret.token-value')).toBe(
      'Authorization: Bearer [REDACTED]',
    );
    expect(sanitizeTelemetryText('authjs.session-token=raw-cookie-token; other=1')).toBe(
      'authjs.session-token=[REDACTED]; other=1',
    );
    expect(sanitizeTelemetryText('__Secure-authjs.session-token=secure-cookie')).toBe(
      '__Secure-authjs.session-token=[REDACTED]',
    );
  });

  it('redacts sensitive keys recursively without mutating inputs and strips stacks', () => {
    const raw = {
      email: 'learner@example.test',
      display_name: 'Learner One',
      sessionToken: 'raw-session',
      nested: {
        cookie: 'authjs.session-token=super-secret',
        authorization: 'Bearer top-secret',
        password: 'plain-password',
        contact: 'reach guardian@family.vn',
      },
      error: new Error('failed for learner@example.test'),
    };
    const snapshot = structuredClone({
      email: raw.email,
      display_name: raw.display_name,
      sessionToken: raw.sessionToken,
      nested: raw.nested,
    });

    const sanitized = sanitizeTelemetryRecord(raw);

    expect(raw.email).toBe(snapshot.email);
    expect(raw.display_name).toBe(snapshot.display_name);
    expect(raw.sessionToken).toBe(snapshot.sessionToken);
    expect(raw.nested).toEqual(snapshot.nested);
    expect(sanitized.email).toBe('l***@example.test');
    expect(sanitized.display_name).toBe('[REDACTED]');
    expect(sanitized.sessionToken).toBe('[REDACTED]');
    const nested = sanitized.nested as Record<string, unknown>;
    expect(nested.cookie).toBe('[REDACTED]');
    expect(nested.authorization).toBe('[REDACTED]');
    expect(nested.password).toBe('[REDACTED]');
    expect(nested.contact).toBe('reach g***@family.vn');
    const error = sanitized.error as Record<string, unknown>;
    expect(error).toEqual({ name: 'Error', message: 'failed for l***@example.test' });
    expect(error.stack).toBeUndefined();
  });

  it('normalizes thrown values into safe name/message pairs', () => {
    expect(normalizeErrorEvent(new TypeError('bad alice@example.test'))).toEqual({
      name: 'TypeError',
      message: 'bad a***@example.test',
    });
    expect(normalizeErrorEvent('raw failure bob@example.test')).toEqual({
      name: 'Error',
      message: 'raw failure b***@example.test',
    });
  });

  it('parses valid Sentry DSNs and rejects malformed or non-http values', () => {
    expect(parseSentryDsn('https://pub-key@o123.ingest.sentry.io/456')).toEqual({
      endpoint: 'https://o123.ingest.sentry.io/api/456/store/',
      publicKey: 'pub-key',
    });
    for (const invalid of [
      undefined,
      '',
      'not-a-dsn',
      'ftp://pub@host/1',
      'https://host/1',
      'https://pub@host',
    ]) {
      expect(parseSentryDsn(invalid)).toBeNull();
    }
  });

  it('normalizes OTLP endpoint to /v1/traces without duplicating the path', () => {
    expect(resolveOtelTracesUrl('http://collector.local:4318')).toBe(
      'http://collector.local:4318/v1/traces',
    );
    expect(resolveOtelTracesUrl('http://collector.local:4318/custom')).toBe(
      'http://collector.local:4318/custom/v1/traces',
    );
    expect(resolveOtelTracesUrl('http://collector.local:4318/v1/traces')).toBe(
      'http://collector.local:4318/v1/traces',
    );
    expect(resolveOtelTracesUrl('grpc://collector.local:4317')).toBeNull();
    expect(resolveOtelTracesUrl('nope')).toBeNull();
  });
});

describe('API telemetry adapters: disabled/invalid configuration (REQ-L4-009)', () => {
  it('is disabled with zero network calls when env is unset', async () => {
    const { calls, fetchImpl } = createCapturingFetch();
    const client = createTelemetry({ env: {}, fetchImpl });

    expect(client.enabled).toBe(false);
    client.captureError(new Error('boom'));
    client.recordLatency({ name: 'GET /x', durationMs: 4, status: 'ok' });
    await expect(client.flush()).resolves.toBeUndefined();
    expect(calls).toHaveLength(0);
  });

  it('is disabled with zero network calls for invalid DSN/endpoint values', async () => {
    const { calls, fetchImpl } = createCapturingFetch();
    const client = createTelemetry({
      env: {
        SENTRY_DSN: 'not-a-dsn',
        OTEL_EXPORTER_OTLP_ENDPOINT: 'ftp://collector.local',
      },
      fetchImpl,
    });

    expect(client.enabled).toBe(false);
    expect(createSentryAdapter({ dsn: 'bad', fetchImpl }).enabled).toBe(false);
    expect(createOtelAdapter({ endpoint: 'not-a-url', fetchImpl }).enabled).toBe(false);
    client.captureError(new Error('boom'));
    client.recordLatency({ name: 'GET /x', durationMs: 4 });
    await client.flush(10);
    expect(calls).toHaveLength(0);
  });
});

describe('API Sentry adapter (REQ-L4-007/009)', () => {
  it('posts sanitized Sentry store payload with required headers', async () => {
    const { calls, fetchImpl } = createCapturingFetch();
    const adapter = createSentryAdapter({
      dsn: 'https://pub-key@o123.ingest.sentry.io/456',
      fetchImpl,
      serviceName: 'greenspace-api',
      env: 'test',
      now: () => new Date('2026-01-02T03:04:05.000Z'),
    });

    adapter.captureError(new Error('failed for alice@example.test'), {
      request_id: 'req-1',
      email: 'bob@example.test',
      display_name: 'Nguyen Van A',
      authorization: 'Bearer secret-bearer-token',
      cookie: 'authjs.session-token=cookie-secret',
      session_token: 'raw-session-token',
      nested: { password: 'plain-password', contact: 'bob@example.test' },
    });
    await adapter.flush(200);

    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url).toBe('https://o123.ingest.sentry.io/api/456/store/');
    expect(call?.init.method).toBe('POST');
    expect(call?.init.headers['Content-Type']).toBe('application/json');
    expect(call?.init.headers['X-Sentry-Auth']).toBe(
      'Sentry sentry_version=7, sentry_key=pub-key, sentry_client=greenspace-api-telemetry/1.0',
    );

    const rawBody = call?.init.body ?? '';
    for (const leaked of [
      'alice@example.test',
      'bob@example.test',
      'Nguyen Van A',
      'secret-bearer-token',
      'cookie-secret',
      'raw-session-token',
      'plain-password',
    ]) {
      expect(rawBody).not.toContain(leaked);
    }

    const body = JSON.parse(rawBody) as Record<string, unknown>;
    expect(body.platform).toBe('javascript');
    expect(body.level).toBe('error');
    expect(body.message).toBe('failed for a***@example.test');
    expect(body.timestamp).toBe('2026-01-02T03:04:05.000Z');
    expect(body.environment).toBe('test');
    expect(body.tags).toEqual({ service: 'greenspace-api' });
    const extra = body.extra as Record<string, unknown>;
    expect(extra.request_id).toBe('req-1');
    expect(extra.email).toBe('b***@example.test');
    expect(extra.display_name).toBe('[REDACTED]');
    expect(extra.authorization).toBe('[REDACTED]');
    expect(extra.cookie).toBe('[REDACTED]');
    expect(extra.session_token).toBe('[REDACTED]');
    expect(extra.error).toEqual({ name: 'Error', message: 'failed for a***@example.test' });
    expect((extra.nested as Record<string, unknown>).password).toBe('[REDACTED]');
    expect((extra.nested as Record<string, unknown>).contact).toBe('b***@example.test');
  });

  it('drops non-2xx responses and network rejections silently', async () => {
    const non2xx = createCapturingFetch({ ok: false, status: 500 });
    const adapterA = createSentryAdapter({
      dsn: 'https://pub@host.test/1',
      fetchImpl: non2xx.fetchImpl,
    });
    adapterA.captureError(new Error('first'));
    await expect(adapterA.flush(100)).resolves.toBeUndefined();
    expect(non2xx.calls).toHaveLength(1);
    adapterA.captureError(new Error('second'));
    await expect(adapterA.flush(100)).resolves.toBeUndefined();
    expect(non2xx.calls).toHaveLength(2);

    const rejectingFetch: TelemetryFetch = async () => {
      throw new Error('collector down');
    };
    const adapterB = createSentryAdapter({
      dsn: 'https://pub@host.test/1',
      fetchImpl: rejectingFetch,
    });
    adapterB.captureError(new Error('third'));
    await expect(adapterB.flush(100)).resolves.toBeUndefined();
  });
});

describe('API OTLP adapter (REQ-L4-007/009)', () => {
  it('captures sanitized error spans at /v1/traces with deterministic hex ids', async () => {
    const { calls, fetchImpl } = createCapturingFetch();
    let counter = 0;
    const adapter = createOtelAdapter({
      endpoint: 'http://collector.local:4318',
      fetchImpl,
      serviceName: 'greenspace-api',
      now: () => new Date('2026-01-02T03:04:05.000Z'),
      generateId: (byteLength) => {
        counter += 1;
        return (counter === 1 ? 'a' : 'b').repeat(byteLength * 2);
      },
    });

    adapter.captureError(new Error('boom alice@example.test'), {
      display_name: 'Secret Learner',
      cookie: 'authjs.session-token=cookie-secret',
      note: 'reach bob@example.test',
    });
    await adapter.flush(200);

    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url).toBe('http://collector.local:4318/v1/traces');
    expect(call?.init.headers['Content-Type']).toBe('application/json');
    const rawBody = call?.init.body ?? '';
    for (const leaked of ['alice@example.test', 'bob@example.test', 'Secret Learner', 'cookie-secret']) {
      expect(rawBody).not.toContain(leaked);
    }

    const body = JSON.parse(rawBody) as {
      resourceSpans: Array<{
        resource: { attributes: Array<{ key: string; value: { stringValue: string } }> };
        scopeSpans: Array<{
          scope: { name: string };
          spans: Array<{
            traceId: string;
            spanId: string;
            name: string;
            kind: number;
            startTimeUnixNano: string;
            endTimeUnixNano: string;
            status: { code: number };
            attributes: Array<{ key: string; value: Record<string, unknown> }>;
          }>;
        }>;
      }>;
    };
    const resourceSpan = body.resourceSpans[0];
    expect(resourceSpan?.resource.attributes[0]).toEqual({
      key: 'service.name',
      value: { stringValue: 'greenspace-api' },
    });
    expect(resourceSpan?.scopeSpans[0]?.scope.name).toBe('@greenspace/telemetry');
    const span = resourceSpan?.scopeSpans[0]?.spans[0];
    expect(span?.traceId).toBe('a'.repeat(32));
    expect(span?.spanId).toBe('b'.repeat(16));
    expect(span?.name).toBe('error:Error');
    expect(span?.kind).toBe(1);
    expect(span?.status.code).toBe(2);
    expect(span?.traceId).toMatch(/^[0-9a-f]{32}$/);
    expect(span?.spanId).toMatch(/^[0-9a-f]{16}$/);
    expect(span?.startTimeUnixNano).toBe(span?.endTimeUnixNano);

    const attrs = new Map((span?.attributes ?? []).map((attr) => [attr.key, attr.value]));
    expect(attrs.get('display_name')).toEqual({ stringValue: '[REDACTED]' });
    expect(attrs.get('cookie')).toEqual({ stringValue: '[REDACTED]' });
    expect(attrs.get('note')).toEqual({ stringValue: 'reach b***@example.test' });
    expect(attrs.get('error.type')).toEqual({ stringValue: 'Error' });
    expect(attrs.get('error.message')).toEqual({ stringValue: 'boom a***@example.test' });
  });

  it('records latency spans with OK/ERROR status codes and sanitized attributes', async () => {
    const { calls, fetchImpl } = createCapturingFetch();
    const adapter = createOtelAdapter({
      endpoint: 'http://collector.local:4318/v1/traces',
      fetchImpl,
      now: () => new Date('2026-01-02T03:04:05.000Z'),
    });

    adapter.recordLatency({
      name: 'GET /api/v1/users/alice@example.test',
      durationMs: 12.5,
      status: 'ok',
      attributes: { 'http.method': 'GET', 'http.status_code': 200, authorization: 'Bearer top-secret' },
    });
    adapter.recordLatency({
      name: 'POST /api/v1/x',
      durationMs: 5,
      status: 'error',
      attributes: { 'http.status_code': 503 },
    });
    await adapter.flush(200);

    expect(calls).toHaveLength(2);
    expect(calls[0]?.url).toBe('http://collector.local:4318/v1/traces');
    const first = JSON.parse(calls[0]?.init.body ?? '{}') as {
      resourceSpans: Array<{
        scopeSpans: Array<{
          spans: Array<{
            name: string;
            traceId: string;
            spanId: string;
            startTimeUnixNano: string;
            endTimeUnixNano: string;
            status: { code: number };
            attributes: Array<{ key: string; value: Record<string, unknown> }>;
          }>;
        }>;
      }>;
    };
    const spanOne = first.resourceSpans[0]?.scopeSpans[0]?.spans[0];
    expect(spanOne?.name).toBe('GET /api/v1/users/a***@example.test');
    expect(spanOne?.traceId).toMatch(/^[0-9a-f]{32}$/);
    expect(spanOne?.spanId).toMatch(/^[0-9a-f]{16}$/);
    expect(BigInt(spanOne?.endTimeUnixNano ?? '0')).toBeGreaterThan(
      BigInt(spanOne?.startTimeUnixNano ?? '0'),
    );
    expect(spanOne?.status.code).toBe(1);
    const attrsOne = new Map((spanOne?.attributes ?? []).map((a) => [a.key, a.value]));
    expect(attrsOne.get('http.method')).toEqual({ stringValue: 'GET' });
    expect(attrsOne.get('http.status_code')).toEqual({ intValue: '200' });
    expect(attrsOne.get('authorization')).toEqual({ stringValue: '[REDACTED]' });

    const second = JSON.parse(calls[1]?.init.body ?? '{}') as typeof first;
    expect(second.resourceSpans[0]?.scopeSpans[0]?.spans[0]?.status.code).toBe(2);
    expect(calls[1]?.url).toBe('http://collector.local:4318/v1/traces');
  });

  it('drops silently when disabled', async () => {
    const { calls, fetchImpl } = createCapturingFetch();
    const adapter = createOtelAdapter({ endpoint: 'invalid', fetchImpl });
    expect(adapter.enabled).toBe(false);
    adapter.captureError(new Error('boom'));
    adapter.recordLatency({ name: 'GET /x', durationMs: 1 });
    await expect(adapter.flush(20)).resolves.toBeUndefined();
    expect(calls).toHaveLength(0);
  });
});

describe('API telemetry queue safety (REQ-L4-009)', () => {
  it('resolves flush within injected timeout for a hanging collector and aborts the request', async () => {
    const { calls, fetchImpl } = createHangingFetch();
    const adapter = createSentryAdapter({
      dsn: 'https://pub@host.test/1',
      fetchImpl,
      timeoutMs: 30,
    });

    adapter.captureError(new Error('hang'));
    const startedAt = Date.now();
    await expect(adapter.flush()).resolves.toBeUndefined();
    const elapsed = Date.now() - startedAt;

    expect(elapsed).toBeLessThan(1000);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.init.signal.aborted).toBe(true);
  });

  it('cancels the active send and drops queued events when flush times out', async () => {
    const { calls, fetchImpl } = createHangingFetch();
    const adapter = createSentryAdapter({
      dsn: 'https://pub@host.test/1',
      fetchImpl,
      timeoutMs: 5000,
    });

    adapter.captureError(new Error('event-1'));
    adapter.captureError(new Error('event-2'));
    adapter.captureError(new Error('event-3'));

    const started = Date.now();
    await expect(adapter.flush(50)).resolves.toBeUndefined();
    expect(Date.now() - started).toBeLessThan(1000);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.init.signal.aborted).toBe(true);

    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(calls).toHaveLength(1);
  });

  it('caps the queue at maxQueue by dropping oldest pending events', async () => {
    const bodies: string[] = [];
    let releaseFirst: (() => void) | undefined;
    let callCount = 0;
    const fetchImpl: TelemetryFetch = async (_url, init) => {
      callCount += 1;
      bodies.push(init.body);
      if (callCount === 1) {
        await new Promise<void>((resolve) => {
          releaseFirst = resolve;
        });
      }
      return { ok: true, status: 200 };
    };
    const adapter = createSentryAdapter({
      dsn: 'https://pub@host.test/1',
      fetchImpl,
      maxQueue: 2,
    });

    for (const label of ['event-1', 'event-2', 'event-3', 'event-4']) {
      adapter.captureError(new Error(label));
    }
    await new Promise((resolve) => setTimeout(resolve, 0));
    releaseFirst?.();
    await adapter.flush(300);

    expect(bodies).toHaveLength(3);
    expect(bodies.join('\n')).toContain('event-1');
    expect(bodies.join('\n')).toContain('event-3');
    expect(bodies.join('\n')).toContain('event-4');
    expect(bodies.join('\n')).not.toContain('event-2');
  });

  it('never produces unhandled rejections when fetch throws synchronously or rejects', async () => {
    const unhandled: unknown[] = [];
    const listener = (reason: unknown) => {
      unhandled.push(reason);
    };
    process.on('unhandledRejection', listener);
    try {
      const syncThrowFetch: TelemetryFetch = (() => {
        throw new Error('sync boom');
      }) as unknown as TelemetryFetch;
      const rejectingFetch: TelemetryFetch = async () => {
        throw new Error('async boom');
      };
      const a = createSentryAdapter({
        dsn: 'https://pub@host.test/1',
        fetchImpl: syncThrowFetch,
      });
      const b = createOtelAdapter({
        endpoint: 'http://collector.local',
        fetchImpl: rejectingFetch,
      });
      a.captureError(new Error('one'));
      b.captureError(new Error('two'));
      await expect(a.flush(50)).resolves.toBeUndefined();
      await expect(b.flush(50)).resolves.toBeUndefined();
      await new Promise((resolve) => setTimeout(resolve, 10));
    } finally {
      process.off('unhandledRejection', listener);
    }
    expect(unhandled).toHaveLength(0);
  });

  it('composite client captures errors to both transports and latency only to OTLP', async () => {
    const { calls, fetchImpl } = createCapturingFetch();
    const client = createTelemetry({
      env: {
        SENTRY_DSN: 'https://pub@host.test/1',
        OTEL_EXPORTER_OTLP_ENDPOINT: 'http://collector.local:4318',
      },
      fetchImpl,
      serviceName: 'greenspace-api',
    });

    expect(client.enabled).toBe(true);
    client.captureError(new Error('boom'));
    client.recordLatency({ name: 'GET /api/v1/health', durationMs: 3, status: 'ok' });
    await expect(client.flush(200)).resolves.toBeUndefined();

    expect(calls).toHaveLength(3);
    expect(calls.filter((c) => c.url.includes('/store/'))).toHaveLength(1);
    expect(calls.filter((c) => c.url.endsWith('/v1/traces'))).toHaveLength(2);
  });
});

describe('API server telemetry wiring (REQ-L4-007)', () => {
  it('captures route-template errors and latency without leaking query strings', async () => {
    const capturedErrors: Array<{ readonly error: unknown; readonly context: Record<string, unknown> | undefined }> = [];
    const latencySpans: TelemetryLatencySpan[] = [];
    let flushCalls = 0;
    const telemetry: TelemetryClient = {
      enabled: true,
      captureError(error, context) {
        capturedErrors.push({ error, context });
      },
      recordLatency(span) {
        latencySpans.push(span);
      },
      flush() {
        flushCalls += 1;
        return Promise.resolve();
      },
    };

    const app = createApiServer({
      repositories: createServerRepositories(),
      allowedOrigins: ['https://app.greenspace.local'],
      logger: createApiLogger({ level: 'silent' }),
      telemetry,
    });
    app.get(
      '/api/v1/boom',
      { config: { public: true, skipCsrf: true } },
      async () => {
        throw new Error('boom alice@example.test');
      },
    );

    try {
      const health = await app.inject({
        method: 'GET',
        url: '/api/v1/health?ref=alice@example.test',
        headers: { 'x-request-id': 'req-telemetry-0001' },
      });
      expect(health.statusCode).toBe(200);

      const boom = await app.inject({
        method: 'GET',
        url: '/api/v1/boom?query=alice@example.test',
        headers: { 'x-request-id': 'req-telemetry-0002' },
      });
      expect(boom.statusCode).toBeGreaterThanOrEqual(400);
    } finally {
      await app.close();
    }

    const healthSpan = latencySpans.find((span) => span.name === 'GET /api/v1/health');
    expect(healthSpan).toBeDefined();
    expect(healthSpan?.status).toBe('ok');
    expect(healthSpan?.attributes).toEqual({
      'http.method': 'GET',
      'http.status_code': 200,
    });

    expect(capturedErrors.length).toBeGreaterThanOrEqual(1);
    const errorEntry = capturedErrors[0];
    expect(errorEntry?.context?.['request_id']).toBe('req-telemetry-0002');
    expect(errorEntry?.context?.['method']).toBe('GET');
    expect(errorEntry?.context?.['route']).toBe('/api/v1/boom');
    expect(String(errorEntry?.context?.['route'])).not.toContain('?');
    expect(flushCalls).toBe(1);
  });

  it('does not capture 4xx errors and never leaks unmatched path segments', async () => {
    const capturedErrors: unknown[] = [];
    const latencySpans: TelemetryLatencySpan[] = [];
    const telemetry: TelemetryClient = {
      enabled: true,
      captureError(error) {
        capturedErrors.push(error);
      },
      recordLatency(span) {
        latencySpans.push(span);
      },
      flush: () => Promise.resolve(),
    };
    const app = createApiServer({
      repositories: createServerRepositories(),
      allowedOrigins: ['https://app.greenspace.local'],
      logger: createApiLogger({ level: 'silent' }),
      telemetry,
    });
    app.get(
      '/api/v1/telemetry-probe-401',
      { config: { public: true, skipCsrf: true } },
      async () => {
        throw new ApiError('ERR_AUTH_001', 'Authentication required.');
      },
    );

    try {
      const probe = await app.inject({
        method: 'GET',
        url: '/api/v1/telemetry-probe-401',
        headers: { 'x-request-id': 'req-telemetry-4010' },
      });
      expect(probe.statusCode).toBe(401);

      const unmatched = await app.inject({
        method: 'GET',
        url: '/api/v1/reset/secret-token-123',
        headers: { 'x-request-id': 'req-telemetry-4040' },
      });
      expect(unmatched.statusCode).toBeGreaterThanOrEqual(400);
    } finally {
      await app.close();
    }

    expect(capturedErrors).toHaveLength(0);
    expect(latencySpans.some((span) => span.name === 'GET /api/v1/telemetry-probe-401')).toBe(true);
    expect(latencySpans.some((span) => span.name === 'GET <unmatched>')).toBe(true);
    for (const span of latencySpans) {
      expect(span.name).not.toContain('secret-token-123');
    }
  });

  it('returns health 200 without awaiting hanging telemetry and closes within timeout', async () => {
    const { calls, fetchImpl } = createHangingFetch();
    const telemetry = createTelemetry({
      env: { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://collector.local:4318' },
      fetchImpl,
      timeoutMs: 400,
    });
    const app = createApiServer({
      repositories: createServerRepositories(),
      allowedOrigins: ['https://app.greenspace.local'],
      logger: createApiLogger({ level: 'silent' }),
      telemetry,
    });

    const requestStarted = Date.now();
    const response = await app.inject({ method: 'GET', url: '/api/v1/health' });
    const requestElapsed = Date.now() - requestStarted;
    expect(response.statusCode).toBe(200);
    expect(requestElapsed).toBeLessThan(250);

    const closeStarted = Date.now();
    await app.close();
    const closeElapsed = Date.now() - closeStarted;
    expect(closeElapsed).toBeLessThan(1500);
    expect(calls.length).toBeGreaterThanOrEqual(1);
  });

  it('bounds app.close even if an injected telemetry client never resolves flush', async () => {
    const telemetry: TelemetryClient = {
      enabled: true,
      captureError: vi.fn(),
      recordLatency: vi.fn(),
      flush: () => new Promise<void>(() => {}),
    };
    const app = createApiServer({
      repositories: createServerRepositories(),
      allowedOrigins: ['https://app.greenspace.local'],
      logger: createApiLogger({ level: 'silent' }),
      telemetry,
    });

    const started = Date.now();
    await app.close();
    expect(Date.now() - started).toBeLessThan(2600);
  });
});
