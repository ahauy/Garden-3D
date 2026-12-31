import { ErrorEnvelopeSchema } from '@greenspace/contracts';
import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { registerEnvelopePlugin, sendSuccess } from '../../src/http/plugins/envelope.js';
import {
  createInMemoryIdempotencyStore,
  IDEMPOTENCY_TTL_MS,
  isValidIdempotencyKey,
  registerIdempotencyPlugin,
} from '../../src/http/plugins/idempotency.js';
import {
  createSlidingWindowRateLimitStore,
  DEFAULT_RATE_LIMITS,
  registerRateLimitPlugin,
  resolveRateLimitTier,
} from '../../src/http/plugins/rate-limit.js';
import type { AuthenticatedUser } from '../../src/http/types.js';

const UUID_V4_A = '550e8400-e29b-41d4-a716-446655440000';
const UUID_V4_B = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
const UUID_V7_A = '01944f5c-3b8a-7c1d-9a2e-6f8b1c3d5e7f';

function makeUser(id: string): AuthenticatedUser {
  return {
    id,
    role: 'player',
    status: 'active',
    locale: 'en-US',
  };
}

describe('Idempotency-Key plugin (SLICE-L2-03)', () => {
  it('exports 24h TTL constant and validates UUID v4/v7 keys strictly', () => {
    expect(IDEMPOTENCY_TTL_MS).toBe(86_400_000);

    expect(isValidIdempotencyKey(UUID_V4_A)).toBe(true);
    expect(isValidIdempotencyKey(UUID_V4_A.toUpperCase())).toBe(true);
    expect(isValidIdempotencyKey(UUID_V7_A)).toBe(true);
    expect(isValidIdempotencyKey(UUID_V7_A.toUpperCase())).toBe(true);

    // Reject UUID v1, v3, v5, invalid variant, whitespace, and malformed values
    expect(isValidIdempotencyKey('550e8400-e29b-11d4-a716-446655440000')).toBe(false);
    expect(isValidIdempotencyKey('550e8400-e29b-31d4-a716-446655440000')).toBe(false);
    expect(isValidIdempotencyKey('550e8400-e29b-51d4-a716-446655440000')).toBe(false);
    expect(isValidIdempotencyKey('550e8400-e29b-41d4-1716-446655440000')).toBe(false);
    expect(isValidIdempotencyKey(` ${UUID_V4_A} `)).toBe(false);
    expect(isValidIdempotencyKey('not-a-uuid')).toBe(false);
    expect(isValidIdempotencyKey('')).toBe(false);
    expect(isValidIdempotencyKey(undefined)).toBe(false);
  });

  it('rejects missing or invalid Idempotency-Key with 422 via resolveValidationErrorCode on required routes', async () => {
    const app = Fastify({ logger: false });
    registerEnvelopePlugin(app);
    registerIdempotencyPlugin(app);

    let handlerCalls = 0;
    app.post(
      '/api/v1/spaces/space-1/sync',
      { config: { idempotency: 'required' } },
      async (_req, reply) => {
        handlerCalls += 1;
        return sendSuccess(reply, { calls: handlerCalls });
      },
    );

    const missingRes = await app.inject({
      method: 'POST',
      url: '/api/v1/spaces/space-1/sync',
      payload: { tick: 1 },
    });

    expect(missingRes.statusCode).toBe(422);
    const missingBody = ErrorEnvelopeSchema.parse(missingRes.json());
    expect(missingBody.error.code).toBe('ERR_SIM_001');
    expect(handlerCalls).toBe(0);

    const invalidRes = await app.inject({
      method: 'POST',
      url: '/api/v1/spaces/space-1/sync',
      headers: { 'idempotency-key': 'bad-key' },
      payload: { tick: 1 },
    });

    expect(invalidRes.statusCode).toBe(422);
    const invalidBody = ErrorEnvelopeSchema.parse(invalidRes.json());
    expect(invalidBody.error.code).toBe('ERR_SIM_001');
    expect(handlerCalls).toBe(0);

    await app.close();
  });

  it('replays completed <500 responses with Idempotency-Replayed header without double-executing handler', async () => {
    let now = 1_700_000_000_000;
    const store = createInMemoryIdempotencyStore({ clock: () => now });
    const app = Fastify({ logger: false });

    app.addHook('onRequest', async (request) => {
      const userId = request.headers['x-test-user'];
      request.authUser = typeof userId === 'string' ? makeUser(userId) : null;
    });

    registerEnvelopePlugin(app);
    registerIdempotencyPlugin(app, { store });

    let execCount = 0;
    app.post(
      '/api/v1/spaces/space-1/sync',
      { config: { idempotency: 'required' } },
      async (_req, reply) => {
        execCount += 1;
        return sendSuccess(reply, { execution: execCount }, { statusCode: 201 });
      },
    );

    const first = await app.inject({
      method: 'POST',
      url: '/api/v1/spaces/space-1/sync',
      headers: { 'x-test-user': 'user-1', 'idempotency-key': UUID_V7_A },
      payload: { a: 1, b: 2 },
    });

    expect(first.statusCode).toBe(201);
    expect(first.headers['idempotency-replayed']).toBeUndefined();
    expect(first.json().data).toEqual({ execution: 1 });
    expect(execCount).toBe(1);

    // Same key, semantically identical JSON body (different key order) -> replay
    const replay = await app.inject({
      method: 'POST',
      url: '/api/v1/spaces/space-1/sync',
      headers: { 'x-test-user': 'user-1', 'idempotency-key': UUID_V7_A },
      payload: { b: 2, a: 1 },
    });

    expect(replay.statusCode).toBe(201);
    expect(replay.headers['idempotency-replayed']).toBe('true');
    expect(replay.json()).toEqual(first.json());
    expect(execCount).toBe(1);

    // Different authenticated user with same Idempotency-Key -> scoped separately
    const otherUser = await app.inject({
      method: 'POST',
      url: '/api/v1/spaces/space-1/sync',
      headers: { 'x-test-user': 'user-2', 'idempotency-key': UUID_V7_A },
      payload: { a: 1, b: 2 },
    });

    expect(otherUser.statusCode).toBe(201);
    expect(otherUser.headers['idempotency-replayed']).toBeUndefined();
    expect(otherUser.json().data).toEqual({ execution: 2 });
    expect(execCount).toBe(2);

    // Advance clock just before 24h expiry -> still replays
    now += IDEMPOTENCY_TTL_MS - 1;
    const stillCached = await app.inject({
      method: 'POST',
      url: '/api/v1/spaces/space-1/sync',
      headers: { 'x-test-user': 'user-1', 'idempotency-key': UUID_V7_A },
      payload: { a: 1, b: 2 },
    });
    expect(stillCached.headers['idempotency-replayed']).toBe('true');
    expect(execCount).toBe(2);

    // Advance clock to 24h TTL boundary -> expired, executes handler again
    now += 1;
    const afterExpiry = await app.inject({
      method: 'POST',
      url: '/api/v1/spaces/space-1/sync',
      headers: { 'x-test-user': 'user-1', 'idempotency-key': UUID_V7_A },
      payload: { a: 1, b: 2 },
    });
    expect(afterExpiry.statusCode).toBe(201);
    expect(afterExpiry.headers['idempotency-replayed']).toBeUndefined();
    expect(afterExpiry.json().data).toEqual({ execution: 3 });
    expect(execCount).toBe(3);

    await app.close();
  });

  it('rejects payload mismatch and concurrent in-flight collision with 409 ERR_SIM_002', async () => {
    const app = Fastify({ logger: false });
    registerEnvelopePlugin(app);
    registerIdempotencyPlugin(app);

    let releaseFirst: (() => void) | undefined;
    let firstEnteredResolve: (() => void) | undefined;
    const firstEntered = new Promise<void>((resolve) => {
      firstEnteredResolve = resolve;
    });
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });

    let slowCalls = 0;
    app.post('/api/v1/slow', { config: { idempotency: 'required' } }, async (_req, reply) => {
      slowCalls += 1;
      firstEnteredResolve?.();
      await firstGate;
      return sendSuccess(reply, { ok: true, slowCalls });
    });

    const inFlightPromise = app.inject({
      method: 'POST',
      url: '/api/v1/slow',
      headers: { 'idempotency-key': UUID_V4_A },
      payload: { step: 1 },
    });

    await firstEntered;

    const concurrentRes = await app.inject({
      method: 'POST',
      url: '/api/v1/slow',
      headers: { 'idempotency-key': UUID_V4_A },
      payload: { step: 1 },
    });

    expect(concurrentRes.statusCode).toBe(409);
    const concurrentBody = ErrorEnvelopeSchema.parse(concurrentRes.json());
    expect(concurrentBody.error.code).toBe('ERR_SIM_002');
    expect(slowCalls).toBe(1);

    releaseFirst?.();
    const firstRes = await inFlightPromise;
    expect(firstRes.statusCode).toBe(200);

    // Payload mismatch after completion -> 409 ERR_SIM_002
    const mismatchRes = await app.inject({
      method: 'POST',
      url: '/api/v1/slow',
      headers: { 'idempotency-key': UUID_V4_A },
      payload: { step: 2 },
    });

    expect(mismatchRes.statusCode).toBe(409);
    const mismatchBody = ErrorEnvelopeSchema.parse(mismatchRes.json());
    expect(mismatchBody.error.code).toBe('ERR_SIM_002');
    expect(slowCalls).toBe(1);

    await app.close();
  });

  it('releases lock without caching on 5xx responses or thrown handler errors and ignores disabled routes', async () => {
    const app = Fastify({ logger: false });
    registerEnvelopePlugin(app);
    registerIdempotencyPlugin(app);

    let failStatusAttempts = 0;
    app.post('/api/v1/flaky-status', async (_req, reply) => {
      failStatusAttempts += 1;
      if (failStatusAttempts === 1) {
        return reply.code(503).send({
          error: {
            code: 'ERR_SYS_001',
            message: 'Temporary failure',
            details: [],
            request_id: 'req-1',
          },
        });
      }
      return sendSuccess(reply, { attempt: failStatusAttempts });
    });

    let throwAttempts = 0;
    app.post('/api/v1/flaky-throw', async (_req, reply) => {
      throwAttempts += 1;
      if (throwAttempts === 1) {
        throw new Error('Unexpected crash');
      }
      return sendSuccess(reply, { attempt: throwAttempts });
    });

    let disabledCalls = 0;
    app.post('/api/v1/no-idempotency', { config: { idempotency: 'disabled' } }, async (_req, reply) => {
      disabledCalls += 1;
      return sendSuccess(reply, { calls: disabledCalls });
    });

    // 503 response -> not cached, retry executes handler again
    const first503 = await app.inject({
      method: 'POST',
      url: '/api/v1/flaky-status',
      headers: { 'idempotency-key': UUID_V4_A },
      payload: { x: 1 },
    });
    expect(first503.statusCode).toBe(503);

    const retry503 = await app.inject({
      method: 'POST',
      url: '/api/v1/flaky-status',
      headers: { 'idempotency-key': UUID_V4_A },
      payload: { x: 1 },
    });
    expect(retry503.statusCode).toBe(200);
    expect(retry503.headers['idempotency-replayed']).toBeUndefined();
    expect(retry503.json().data).toEqual({ attempt: 2 });

    // Thrown error -> lock released, retry succeeds
    const firstThrow = await app.inject({
      method: 'POST',
      url: '/api/v1/flaky-throw',
      headers: { 'idempotency-key': UUID_V4_B },
      payload: { x: 2 },
    });
    expect(firstThrow.statusCode).toBe(503);

    const retryThrow = await app.inject({
      method: 'POST',
      url: '/api/v1/flaky-throw',
      headers: { 'idempotency-key': UUID_V4_B },
      payload: { x: 2 },
    });
    expect(retryThrow.statusCode).toBe(200);
    expect(retryThrow.headers['idempotency-replayed']).toBeUndefined();
    expect(retryThrow.json().data).toEqual({ attempt: 2 });

    // Disabled route ignores Idempotency-Key header
    const d1 = await app.inject({
      method: 'POST',
      url: '/api/v1/no-idempotency',
      headers: { 'idempotency-key': UUID_V4_A },
      payload: { a: 1 },
    });
    const d2 = await app.inject({
      method: 'POST',
      url: '/api/v1/no-idempotency',
      headers: { 'idempotency-key': UUID_V4_A },
      payload: { a: 1 },
    });
    expect(d1.json().data).toEqual({ calls: 1 });
    expect(d2.json().data).toEqual({ calls: 2 });

    await app.close();
  });

  it('handles optional POST headers, ignores non-POST requests, and caches <500 error replies', async () => {
    const app = Fastify({ logger: false });
    registerEnvelopePlugin(app);
    registerIdempotencyPlugin(app);

    let optionalCalls = 0;
    app.post('/api/v1/spaces', async (_req, reply) => {
      optionalCalls += 1;
      return reply.code(404).send({
        error: {
          code: 'ERR_SPACE_001',
          message: 'Space not found',
          details: [],
          request_id: 'req-404',
        },
      });
    });

    let getCalls = 0;
    app.get('/api/v1/spaces', async (_req, reply) => {
      getCalls += 1;
      return sendSuccess(reply, { getCalls });
    });

    // Optional POST with no header executes normally
    const noHeader = await app.inject({ method: 'POST', url: '/api/v1/spaces', payload: { n: 1 } });
    expect(noHeader.statusCode).toBe(404);
    expect(optionalCalls).toBe(1);

    // Optional POST with invalid header -> 422 ERR_SPACE_002
    const badHeader = await app.inject({
      method: 'POST',
      url: '/api/v1/spaces',
      headers: { 'idempotency-key': 'not-valid' },
      payload: { n: 1 },
    });
    expect(badHeader.statusCode).toBe(422);
    expect(ErrorEnvelopeSchema.parse(badHeader.json()).error.code).toBe('ERR_SPACE_002');
    expect(optionalCalls).toBe(1);

    // Optional POST with valid key returning 404 (<500) -> cached and replayed
    const first404 = await app.inject({
      method: 'POST',
      url: '/api/v1/spaces',
      headers: { 'idempotency-key': UUID_V4_A },
      payload: { n: 2 },
    });
    expect(first404.statusCode).toBe(404);
    expect(first404.headers['idempotency-replayed']).toBeUndefined();
    expect(optionalCalls).toBe(2);

    const replay404 = await app.inject({
      method: 'POST',
      url: '/api/v1/spaces',
      headers: { 'idempotency-key': UUID_V4_A },
      payload: { n: 2 },
    });
    expect(replay404.statusCode).toBe(404);
    expect(replay404.headers['idempotency-replayed']).toBe('true');
    expect(replay404.json()).toEqual(first404.json());
    expect(optionalCalls).toBe(2);

    // GET requests ignore Idempotency-Key
    const g1 = await app.inject({
      method: 'GET',
      url: '/api/v1/spaces',
      headers: { 'idempotency-key': UUID_V4_A },
    });
    const g2 = await app.inject({
      method: 'GET',
      url: '/api/v1/spaces',
      headers: { 'idempotency-key': UUID_V4_A },
    });
    expect(g1.json().data).toEqual({ getCalls: 1 });
    expect(g2.json().data).toEqual({ getCalls: 2 });

    await app.close();
  });
});

describe('Sliding-window rate limiter plugin (SLICE-L2-03)', () => {
  it('exports default rate limits (120/10/30 per 60s) and resolves tiers accurately', async () => {
    expect(DEFAULT_RATE_LIMITS).toEqual({
      sync: { limit: 120, windowMs: 60_000 },
      auth_erasure: { limit: 10, windowMs: 60_000 },
      public: { limit: 30, windowMs: 60_000 },
    });

    const app = Fastify({ logger: false });
    app.addHook('onRequest', async (request) => {
      const userId = request.headers['x-test-user'];
      request.authUser = typeof userId === 'string' ? makeUser(userId) : null;
    });

    app.get('/api/v1/spaces/1/sync', async (req, reply) =>
      sendSuccess(reply, { tier: resolveRateLimitTier(req) }),
    );
    app.post('/api/auth/signin', { config: { public: true } }, async (req, reply) =>
      sendSuccess(reply, { tier: resolveRateLimitTier(req) }),
    );
    app.post('/api/v1/me/erasure-cancel', async (req, reply) =>
      sendSuccess(reply, { tier: resolveRateLimitTier(req) }),
    );
    app.get('/api/v1/health', { config: { public: true } }, async (req, reply) =>
      sendSuccess(reply, { tier: resolveRateLimitTier(req) }),
    );
    app.get('/api/v1/explicit', { config: { rateLimitTier: 'auth_erasure' } }, async (req, reply) =>
      sendSuccess(reply, { tier: resolveRateLimitTier(req) }),
    );

    const syncRes = await app.inject({
      method: 'GET',
      url: '/api/v1/spaces/1/sync',
      headers: { 'x-test-user': 'u1' },
    });
    expect(syncRes.json().data.tier).toBe('sync');

    const authRes = await app.inject({ method: 'POST', url: '/api/auth/signin' });
    expect(authRes.json().data.tier).toBe('auth_erasure');

    const erasureRes = await app.inject({
      method: 'POST',
      url: '/api/v1/me/erasure-cancel',
      headers: { 'x-test-user': 'u1' },
    });
    expect(erasureRes.json().data.tier).toBe('auth_erasure');

    const publicRes = await app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(publicRes.json().data.tier).toBe('public');

    const explicitRes = await app.inject({
      method: 'GET',
      url: '/api/v1/explicit',
      headers: { 'x-test-user': 'u1' },
    });
    expect(explicitRes.json().data.tier).toBe('auth_erasure');

    await app.close();
  });

  it('enforces 120 req/min sync cap per user, 10 req/min auth_erasure cap, and 30 req/min public cap per IP', async () => {
    const now = 1_700_000_000_000;
    const store = createSlidingWindowRateLimitStore({ clock: () => now });
    const app = Fastify({ logger: false });

    app.addHook('onRequest', async (request) => {
      const userId = request.headers['x-test-user'];
      request.authUser = typeof userId === 'string' ? makeUser(userId) : null;
    });

    registerEnvelopePlugin(app);
    registerRateLimitPlugin(app, { store });

    app.post('/api/v1/spaces/s1/sync', async (_req, reply) => sendSuccess(reply, { ok: true }));
    app.post('/api/v1/me/erasure-cancel', async (_req, reply) => sendSuccess(reply, { ok: true }));
    app.get('/api/v1/public-catalog', { config: { public: true } }, async (_req, reply) =>
      sendSuccess(reply, { ok: true }),
    );

    // Sync tier: 120 allowed, 121st -> 429 ERR_RATE_001
    for (let i = 0; i < 120; i += 1) {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/spaces/s1/sync',
        headers: { 'x-test-user': 'user-a' },
      });
      expect(res.statusCode).toBe(200);
    }

    const syncBlocked = await app.inject({
      method: 'POST',
      url: '/api/v1/spaces/s1/sync',
      headers: { 'x-test-user': 'user-a' },
    });
    expect(syncBlocked.statusCode).toBe(429);
    const syncErr = ErrorEnvelopeSchema.parse(syncBlocked.json());
    expect(syncErr.error.code).toBe('ERR_RATE_001');
    expect(Number(syncBlocked.headers['retry-after'])).toBeGreaterThanOrEqual(1);
    expect(Number.isInteger(Number(syncBlocked.headers['retry-after']))).toBe(true);

    // Different user has independent sync quota
    const otherUserSync = await app.inject({
      method: 'POST',
      url: '/api/v1/spaces/s1/sync',
      headers: { 'x-test-user': 'user-b' },
    });
    expect(otherUserSync.statusCode).toBe(200);

    // Auth/erasure tier: 10 allowed, 11th -> 429 ERR_RATE_001
    for (let i = 0; i < 10; i += 1) {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/me/erasure-cancel',
        headers: { 'x-test-user': 'user-a' },
      });
      expect(res.statusCode).toBe(200);
    }

    const erasureBlocked = await app.inject({
      method: 'POST',
      url: '/api/v1/me/erasure-cancel',
      headers: { 'x-test-user': 'user-a' },
    });
    expect(erasureBlocked.statusCode).toBe(429);
    expect(ErrorEnvelopeSchema.parse(erasureBlocked.json()).error.code).toBe('ERR_RATE_001');
    expect(Number(erasureBlocked.headers['retry-after'])).toBe(60);

    // Public tier: 30 allowed per IP, 31st -> 429 ERR_RATE_001
    for (let i = 0; i < 30; i += 1) {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/public-catalog',
        remoteAddress: '10.0.0.10',
      });
      expect(res.statusCode).toBe(200);
    }

    const publicBlocked = await app.inject({
      method: 'GET',
      url: '/api/v1/public-catalog',
      remoteAddress: '10.0.0.10',
    });
    expect(publicBlocked.statusCode).toBe(429);
    expect(ErrorEnvelopeSchema.parse(publicBlocked.json()).error.code).toBe('ERR_RATE_001');
    expect(Number(publicBlocked.headers['retry-after'])).toBeGreaterThanOrEqual(1);

    // Different IP is unaffected
    const otherIpRes = await app.inject({
      method: 'GET',
      url: '/api/v1/public-catalog',
      remoteAddress: '10.0.0.11',
    });
    expect(otherIpRes.statusCode).toBe(200);

    await app.close();
  });

  it('evicts timestamps smoothly as the 60s sliding window advances and computes accurate Retry-After', async () => {
    let now = 1_700_000_000_000;
    const store = createSlidingWindowRateLimitStore({ clock: () => now });
    const app = Fastify({ logger: false });

    registerEnvelopePlugin(app);
    registerRateLimitPlugin(app, { store });

    app.post('/api/auth/login', { config: { public: true } }, async (_req, reply) =>
      sendSuccess(reply, { ok: true }),
    );

    // 5 requests at t = 0
    for (let i = 0; i < 5; i += 1) {
      const res = await app.inject({ method: 'POST', url: '/api/auth/login' });
      expect(res.statusCode).toBe(200);
    }

    // 5 requests at t = 30s
    now += 30_000;
    for (let i = 0; i < 5; i += 1) {
      const res = await app.inject({ method: 'POST', url: '/api/auth/login' });
      expect(res.statusCode).toBe(200);
    }

    // At t = 40s, 11th request is rejected with Retry-After = 20s (oldest was t = 0)
    now += 10_000;
    const blockedAt40 = await app.inject({ method: 'POST', url: '/api/auth/login' });
    expect(blockedAt40.statusCode).toBe(429);
    expect(blockedAt40.headers['retry-after']).toBe('20');

    // At t = 59.5s, Retry-After rounds up to >= 1
    now += 19_500;
    const blockedAt595 = await app.inject({ method: 'POST', url: '/api/auth/login' });
    expect(blockedAt595.statusCode).toBe(429);
    expect(blockedAt595.headers['retry-after']).toBe('1');

    // At t = 60s, the first 5 requests expire; 5 more succeed, then 6th is blocked with Retry-After = 30s
    now += 500;
    for (let i = 0; i < 5; i += 1) {
      const res = await app.inject({ method: 'POST', url: '/api/auth/login' });
      expect(res.statusCode).toBe(200);
    }

    const blockedAt60 = await app.inject({ method: 'POST', url: '/api/auth/login' });
    expect(blockedAt60.statusCode).toBe(429);
    expect(blockedAt60.headers['retry-after']).toBe('30');

    await app.close();
  });
});
