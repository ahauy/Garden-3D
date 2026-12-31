import { describe, expect, it } from 'vitest';
import {
  createOtelAdapter,
  createSentryAdapter,
  createWebTelemetry,
  DEFAULT_TELEMETRY_MAX_QUEUE,
  DEFAULT_TELEMETRY_TIMEOUT_MS,
  type TelemetryFetch,
  type TelemetryHttpRequest,
} from '../../src/lib/telemetry';
import {
  normalizeErrorEvent,
  sanitizeTelemetryRecord,
  sanitizeTelemetryText,
} from '../../src/lib/telemetry/sanitize';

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

describe('Web telemetry constants and sanitizer (REQ-L4-008/009)', () => {
  it('shares the bounded timeout and queue defaults', () => {
    expect(DEFAULT_TELEMETRY_TIMEOUT_MS).toBe(2000);
    expect(DEFAULT_TELEMETRY_MAX_QUEUE).toBe(32);
  });

  it('mirrors API text masking for emails, bearer tokens, and session cookies', () => {
    expect(sanitizeTelemetryText('mail alice@example.test now')).toBe('mail a***@example.test now');
    expect(sanitizeTelemetryText('Bearer abc.def==')).toBe('Bearer [REDACTED]');
    expect(sanitizeTelemetryText('authjs.session-token=secret123; theme=dark')).toBe(
      'authjs.session-token=[REDACTED]; theme=dark',
    );
    expect(sanitizeTelemetryText('__Secure-authjs.session-token=secret456')).toBe(
      '__Secure-authjs.session-token=[REDACTED]',
    );
  });

  it('redacts sensitive keys recursively without mutating input and strips stacks', () => {
    const raw = {
      email: 'learner@example.test',
      display_name: 'Learner One',
      displayName: 'Learner One',
      nested: {
        cookie: 'authjs.session-token=super-secret',
        authorization: 'Bearer top-secret',
        session_token: 'raw-session',
        password: 'plain-password',
        note: 'call guardian@family.vn',
      },
      error: new Error('failed for learner@example.test'),
    };
    const snapshot = structuredClone({
      email: raw.email,
      display_name: raw.display_name,
      displayName: raw.displayName,
      nested: raw.nested,
    });

    const sanitized = sanitizeTelemetryRecord(raw);

    expect(raw.email).toBe(snapshot.email);
    expect(raw.display_name).toBe(snapshot.display_name);
    expect(raw.nested).toEqual(snapshot.nested);
    expect(sanitized.email).toBe('l***@example.test');
    expect(sanitized.display_name).toBe('[REDACTED]');
    expect(sanitized.displayName).toBe('[REDACTED]');
    const nested = sanitized.nested as Record<string, unknown>;
    expect(nested.cookie).toBe('[REDACTED]');
    expect(nested.authorization).toBe('[REDACTED]');
    expect(nested.session_token).toBe('[REDACTED]');
    expect(nested.password).toBe('[REDACTED]');
    expect(nested.note).toBe('call g***@family.vn');
    expect(sanitized.error).toEqual({ name: 'Error', message: 'failed for l***@example.test' });
    expect((sanitized.error as Record<string, unknown>).stack).toBeUndefined();
  });

  it('normalizes thrown values safely', () => {
    expect(normalizeErrorEvent(new RangeError('bad bob@example.test'))).toEqual({
      name: 'RangeError',
      message: 'bad b***@example.test',
    });
    expect(normalizeErrorEvent('plain alice@example.test')).toEqual({
      name: 'Error',
      message: 'plain a***@example.test',
    });
  });
});

describe('Web telemetry env resolution and disabled behavior (REQ-L4-008/009)', () => {
  it('reads NEXT_PUBLIC_* values from injected env', async () => {
    const { calls, fetchImpl } = createCapturingFetch();
    const client = createWebTelemetry({
      env: {
        NEXT_PUBLIC_SENTRY_DSN: 'https://pub@host.test/7',
        NEXT_PUBLIC_OTEL_EXPORTER_OTLP_ENDPOINT: 'http://collector.local:4318',
      },
      fetchImpl,
    });

    expect(client.enabled).toBe(true);
    client.captureError(new Error('boom'));
    await client.flush(200);

    expect(calls).toHaveLength(2);
    expect(calls.some((c) => c.url === 'https://host.test/api/7/store/')).toBe(true);
    expect(calls.some((c) => c.url === 'http://collector.local:4318/v1/traces')).toBe(true);
  });

  it('falls back to server alias env keys when NEXT_PUBLIC_* is absent', async () => {
    const { calls, fetchImpl } = createCapturingFetch();
    const client = createWebTelemetry({
      env: {
        SENTRY_DSN: 'https://pub@host.test/8',
        OTEL_EXPORTER_OTLP_ENDPOINT: 'http://collector.local:4318',
      },
      fetchImpl,
    });

    expect(client.enabled).toBe(true);
    client.captureError(new Error('alias error'));
    client.recordLatency({ name: 'GET /', durationMs: 1, status: 'ok' });
    await client.flush(200);
    expect(calls).toHaveLength(3);
    expect(calls.filter((c) => c.url === 'https://host.test/api/8/store/')).toHaveLength(1);
    expect(calls.filter((c) => c.url === 'http://collector.local:4318/v1/traces')).toHaveLength(
      2,
    );
  });

  it('reads literal process.env NEXT_PUBLIC_* values when env is not injected', async () => {
    const keys = [
      'NEXT_PUBLIC_SENTRY_DSN',
      'SENTRY_DSN',
      'NEXT_PUBLIC_OTEL_EXPORTER_OTLP_ENDPOINT',
      'OTEL_EXPORTER_OTLP_ENDPOINT',
    ] as const;
    const previous = new Map<string, string | undefined>();
    for (const key of keys) {
      previous.set(key, process.env[key]);
      delete process.env[key];
    }
    try {
      process.env['NEXT_PUBLIC_SENTRY_DSN'] = 'https://pub@host.test/9';
      const { calls, fetchImpl } = createCapturingFetch();
      const client = createWebTelemetry({ fetchImpl });
      expect(client.enabled).toBe(true);
      client.captureError(new Error('process env'));
      await client.flush(200);
      expect(calls[0]?.url).toBe('https://host.test/api/9/store/');

      delete process.env['NEXT_PUBLIC_SENTRY_DSN'];
      process.env['SENTRY_DSN'] = 'https://pub@host.test/10';
      const aliasResult = createCapturingFetch();
      const aliasClient = createWebTelemetry({ fetchImpl: aliasResult.fetchImpl });
      expect(aliasClient.enabled).toBe(true);
      aliasClient.captureError(new Error('alias process env'));
      await aliasClient.flush(200);
      expect(aliasResult.calls[0]?.url).toBe('https://host.test/api/10/store/');
    } finally {
      for (const key of keys) {
        const value = previous.get(key);
        if (value === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = value;
        }
      }
    }
  });

  it('is disabled with zero network for unset or invalid configuration', async () => {
    const { calls, fetchImpl } = createCapturingFetch();
    const unset = createWebTelemetry({ env: {}, fetchImpl });
    expect(unset.enabled).toBe(false);
    unset.captureError(new Error('boom'));
    unset.recordLatency({ name: 'GET /', durationMs: 1 });
    await expect(unset.flush()).resolves.toBeUndefined();

    const invalid = createWebTelemetry({
      env: {
        NEXT_PUBLIC_SENTRY_DSN: 'not-a-dsn',
        NEXT_PUBLIC_OTEL_EXPORTER_OTLP_ENDPOINT: 'ftp://collector.local',
      },
      fetchImpl,
    });
    expect(invalid.enabled).toBe(false);
    expect(createSentryAdapter({ dsn: 'bad', fetchImpl }).enabled).toBe(false);
    expect(createOtelAdapter({ endpoint: 'invalid', fetchImpl }).enabled).toBe(false);
    invalid.captureError(new Error('boom'));
    invalid.recordLatency({ name: 'GET /', durationMs: 1 });
    await invalid.flush(10);
    expect(calls).toHaveLength(0);
  });
});

describe('Web Sentry/OTLP adapters (REQ-L4-008/009)', () => {
  it('emits web Sentry client header and sanitized payload', async () => {
    const { calls, fetchImpl } = createCapturingFetch();
    const adapter = createSentryAdapter({
      dsn: 'https://pub-key@o123.ingest.sentry.io/55',
      fetchImpl,
      env: 'test',
      now: () => new Date('2026-02-03T04:05:06.000Z'),
    });

    adapter.captureError(new Error('render failed for alice@example.test'), {
      display_name: 'Learner Name',
      cookie: 'authjs.session-token=cookie-secret',
      authorization: 'Bearer bearer-secret',
      token: 'raw-token',
    });
    await adapter.flush(200);

    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url).toBe('https://o123.ingest.sentry.io/api/55/store/');
    expect(call?.init.headers['X-Sentry-Auth']).toBe(
      'Sentry sentry_version=7, sentry_key=pub-key, sentry_client=greenspace-web-telemetry/1.0',
    );
    const rawBody = call?.init.body ?? '';
    for (const leaked of [
      'alice@example.test',
      'Learner Name',
      'cookie-secret',
      'bearer-secret',
      'raw-token',
    ]) {
      expect(rawBody).not.toContain(leaked);
    }
    const body = JSON.parse(rawBody) as Record<string, unknown>;
    expect(body.platform).toBe('javascript');
    expect(body.level).toBe('error');
    expect(body.message).toBe('render failed for a***@example.test');
    expect(body.timestamp).toBe('2026-02-03T04:05:06.000Z');
    expect(body.environment).toBe('test');
    expect(body.tags).toEqual({ service: 'greenspace-web' });
    const extra = body.extra as Record<string, unknown>;
    expect(extra.display_name).toBe('[REDACTED]');
    expect(extra.cookie).toBe('[REDACTED]');
    expect(extra.authorization).toBe('[REDACTED]');
    expect(extra.token).toBe('[REDACTED]');
  });

  it('emits sanitized OTLP error and latency spans for greenspace-web', async () => {
    const { calls, fetchImpl } = createCapturingFetch();
    const adapter = createOtelAdapter({
      endpoint: 'http://collector.local:4318',
      fetchImpl,
      now: () => new Date('2026-02-03T04:05:06.000Z'),
    });

    adapter.captureError(new Error('hydrate failed bob@example.test'), {
      display_name: 'Learner Name',
      authorization: 'Bearer bearer-secret',
    });
    adapter.recordLatency({
      name: 'web:hydrate',
      durationMs: 20,
      status: 'error',
      attributes: { route: '/garden', cookie: 'authjs.session-token=cookie-secret' },
    });
    await adapter.flush(200);

    expect(calls).toHaveLength(2);
    expect(calls[0]?.url).toBe('http://collector.local:4318/v1/traces');
    const rawErrorBody = calls[0]?.init.body ?? '';
    for (const leaked of ['bob@example.test', 'Learner Name', 'bearer-secret', 'cookie-secret']) {
      expect(rawErrorBody).not.toContain(leaked);
    }
    const errorPayload = JSON.parse(rawErrorBody) as {
      resourceSpans: Array<{
        resource: { attributes: Array<{ key: string; value: { stringValue: string } }> };
        scopeSpans: Array<{
          scope: { name: string };
          spans: Array<{
            traceId: string;
            spanId: string;
            name: string;
            status: { code: number };
            attributes: Array<{ key: string; value: Record<string, unknown> }>;
          }>;
        }>;
      }>;
    };
    expect(errorPayload.resourceSpans[0]?.resource.attributes[0]).toEqual({
      key: 'service.name',
      value: { stringValue: 'greenspace-web' },
    });
    expect(errorPayload.resourceSpans[0]?.scopeSpans[0]?.scope.name).toBe('@greenspace/telemetry');
    const errorSpan = errorPayload.resourceSpans[0]?.scopeSpans[0]?.spans[0];
    expect(errorSpan?.name).toBe('error:Error');
    expect(errorSpan?.status.code).toBe(2);
    expect(errorSpan?.traceId).toMatch(/^[0-9a-f]{32}$/);
    expect(errorSpan?.spanId).toMatch(/^[0-9a-f]{16}$/);
    const errorAttrs = new Map((errorSpan?.attributes ?? []).map((a) => [a.key, a.value]));
    expect(errorAttrs.get('display_name')).toEqual({ stringValue: '[REDACTED]' });
    expect(errorAttrs.get('error.message')).toEqual({
      stringValue: 'hydrate failed b***@example.test',
    });

    const latencyPayload = JSON.parse(calls[1]?.init.body ?? '{}') as typeof errorPayload;
    const latencySpan = latencyPayload.resourceSpans[0]?.scopeSpans[0]?.spans[0];
    expect(latencySpan?.name).toBe('web:hydrate');
    expect(latencySpan?.status.code).toBe(2);
    const latencyAttrs = new Map((latencySpan?.attributes ?? []).map((a) => [a.key, a.value]));
    expect(latencyAttrs.get('route')).toEqual({ stringValue: '/garden' });
    expect(latencyAttrs.get('cookie')).toEqual({ stringValue: '[REDACTED]' });
  });

  it('resolves flush with no events immediately', async () => {
    const { calls, fetchImpl } = createCapturingFetch();
    const client = createWebTelemetry({
      env: { NEXT_PUBLIC_SENTRY_DSN: 'https://pub@host.test/1' },
      fetchImpl,
    });
    const started = Date.now();
    await expect(client.flush()).resolves.toBeUndefined();
    expect(Date.now() - started).toBeLessThan(200);
    expect(calls).toHaveLength(0);
  });

  it('drops errors/hangs silently within bounded flush and aborts requests', async () => {
    const { calls, fetchImpl } = createHangingFetch();
    const adapter = createSentryAdapter({
      dsn: 'https://pub@host.test/1',
      fetchImpl,
      timeoutMs: 30,
    });
    adapter.captureError(new Error('hang'));
    const started = Date.now();
    await expect(adapter.flush()).resolves.toBeUndefined();
    expect(Date.now() - started).toBeLessThan(1000);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.init.signal.aborted).toBe(true);

    const rejectingFetch: TelemetryFetch = async () => {
      throw new Error('collector unreachable');
    };
    const rejecting = createOtelAdapter({
      endpoint: 'http://collector.local',
      fetchImpl: rejectingFetch,
      timeoutMs: 20,
    });
    rejecting.captureError(new Error('network'));
    await expect(rejecting.flush(50)).resolves.toBeUndefined();

    const throwingFetch = (() => {
      throw new Error('sync throw');
    }) as unknown as TelemetryFetch;
    const syncThrowing = createSentryAdapter({
      dsn: 'https://pub@host.test/1',
      fetchImpl: throwingFetch,
      timeoutMs: 20,
    });
    syncThrowing.captureError(new Error('sync'));
    await expect(syncThrowing.flush(50)).resolves.toBeUndefined();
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
    const joined = bodies.join('\n');
    expect(joined).toContain('event-1');
    expect(joined).toContain('event-3');
    expect(joined).toContain('event-4');
    expect(joined).not.toContain('event-2');
  });
});
