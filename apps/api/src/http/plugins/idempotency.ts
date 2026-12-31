import { createHash } from 'node:crypto';
import { ERROR_HTTP_STATUS } from '@greenspace/contracts';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { ApiRouteConfig } from '../types.js';
import { buildErrorEnvelope, resolveValidationErrorCode } from './envelope.js';

export const IDEMPOTENCY_TTL_MS = 86_400_000;
const DEFAULT_MAX_IDEMPOTENCY_ENTRIES = 10_000;

const UUID_V4_OR_V7_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[47][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface IdempotencyCachedResponse {
  readonly statusCode: number;
  readonly contentType: string;
  readonly payload: string;
}

export type IdempotencyBeginResult =
  | { readonly status: 'acquired' }
  | { readonly status: 'in_flight' }
  | { readonly status: 'conflict' }
  | { readonly status: 'replay'; readonly response: IdempotencyCachedResponse };

export interface IdempotencyStore {
  begin(cacheKey: string, payloadHash: string): Promise<IdempotencyBeginResult>;
  complete(cacheKey: string, response: IdempotencyCachedResponse): Promise<void>;
  release(cacheKey: string): Promise<void>;
}

export interface InMemoryIdempotencyStoreOptions {
  readonly ttlMs?: number;
  readonly maxEntries?: number;
  readonly clock?: () => number;
}

export interface IdempotencyPluginOptions {
  readonly store?: IdempotencyStore;
  readonly ttlMs?: number;
  readonly maxEntries?: number;
  readonly clock?: () => number;
}

type StoredEntry =
  | {
      readonly state: 'in_flight';
      readonly payloadHash: string;
      readonly expiresAt: number;
    }
  | {
      readonly state: 'completed';
      readonly payloadHash: string;
      readonly expiresAt: number;
      readonly response: IdempotencyCachedResponse;
    };

export function isValidIdempotencyKey(value: unknown): value is string {
  return typeof value === 'string' && UUID_V4_OR_V7_PATTERN.test(value);
}

function canonicalizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalizeValue);
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    const record = value as Record<string, unknown>;
    const sortedEntries = Object.keys(record)
      .sort()
      .map((key) => [key, canonicalizeValue(record[key])] as const);
    return Object.fromEntries(sortedEntries);
  }
  return value;
}

function hashRequestBody(body: unknown): string {
  if (body === undefined) {
    return createHash('sha256').update('').digest('hex');
  }
  const serialized = Buffer.isBuffer(body)
    ? body
    : typeof body === 'string'
      ? body
      : JSON.stringify(canonicalizeValue(body));
  return createHash('sha256').update(serialized).digest('hex');
}

function buildCacheKey(request: FastifyRequest, key: string): string {
  const actorId = request.authUser?.id ?? 'anon';
  return JSON.stringify([actorId, request.method.toUpperCase(), request.url, key.toLowerCase()]);
}

function serializePayload(payload: unknown): string | null {
  if (payload === null || payload === undefined) {
    return '';
  }
  if (typeof payload === 'string') {
    return payload;
  }
  if (Buffer.isBuffer(payload)) {
    return payload.toString('utf8');
  }
  return null;
}

function pruneIdempotencyEntries(
  entries: Map<string, StoredEntry>,
  now: number,
  maxEntries: number,
): void {
  for (const [key, entry] of entries) {
    if (entry.expiresAt <= now) {
      entries.delete(key);
    }
  }
  while (entries.size >= maxEntries) {
    const oldestKey = entries.keys().next().value;
    if (oldestKey === undefined) {
      break;
    }
    entries.delete(oldestKey);
  }
}

function evaluateEntry(
  entries: Map<string, StoredEntry>,
  cacheKey: string,
  payloadHash: string,
  now: number,
  ttlMs: number,
  maxEntries: number,
): IdempotencyBeginResult {
  const existing = entries.get(cacheKey);
  if (existing !== undefined && existing.expiresAt <= now) {
    entries.delete(cacheKey);
  }

  const active = entries.get(cacheKey);
  if (active === undefined) {
    if (entries.size >= maxEntries) {
      pruneIdempotencyEntries(entries, now, maxEntries);
    }
    entries.set(cacheKey, { state: 'in_flight', payloadHash, expiresAt: now + ttlMs });
    return { status: 'acquired' };
  }
  if (active.payloadHash !== payloadHash) {
    return { status: 'conflict' };
  }
  if (active.state === 'in_flight') {
    return { status: 'in_flight' };
  }
  return { status: 'replay', response: { ...active.response } };
}

// ponytail: single-instance in-memory Map store (ceiling: ~10k active keys in 1 API process);
// upgrade to Redis SET NX PX or a PostgreSQL idempotency_keys table for multi-instance MVP+.
export function createInMemoryIdempotencyStore(
  options: InMemoryIdempotencyStoreOptions = {},
): IdempotencyStore {
  const ttlMs = options.ttlMs ?? IDEMPOTENCY_TTL_MS;
  const maxEntries = Math.max(1, options.maxEntries ?? DEFAULT_MAX_IDEMPOTENCY_ENTRIES);
  const clock = options.clock ?? Date.now;
  const entries = new Map<string, StoredEntry>();

  return {
    async begin(cacheKey: string, payloadHash: string): Promise<IdempotencyBeginResult> {
      return evaluateEntry(entries, cacheKey, payloadHash, clock(), ttlMs, maxEntries);
    },

    async complete(cacheKey: string, response: IdempotencyCachedResponse): Promise<void> {
      const existing = entries.get(cacheKey);
      if (existing === undefined) {
        return;
      }
      entries.set(cacheKey, {
        state: 'completed',
        payloadHash: existing.payloadHash,
        expiresAt: clock() + ttlMs,
        response: { ...response },
      });
    },

    async release(cacheKey: string): Promise<void> {
      const existing = entries.get(cacheKey);
      if (existing?.state === 'in_flight') {
        entries.delete(cacheKey);
      }
    },
  };
}

function sendValidationFailure(
  request: FastifyRequest,
  reply: FastifyReply,
  config: ApiRouteConfig | undefined,
  message: string,
  reason: string,
): FastifyReply {
  const code = resolveValidationErrorCode(request.url, config);
  return reply
    .code(ERROR_HTTP_STATUS[code])
    .send(buildErrorEnvelope(code, message, request.id, [{ field: 'Idempotency-Key', reason }]));
}

function sendConflictFailure(
  request: FastifyRequest,
  reply: FastifyReply,
  message: string,
  reason: string,
): FastifyReply {
  return reply
    .code(ERROR_HTTP_STATUS.ERR_SIM_002)
    .send(
      buildErrorEnvelope('ERR_SIM_002', message, request.id, [
        { field: 'Idempotency-Key', reason },
      ]),
    );
}

function sendReplayedResponse(
  reply: FastifyReply,
  cached: IdempotencyCachedResponse,
): FastifyReply {
  reply.code(cached.statusCode).header('Idempotency-Replayed', 'true');
  if (cached.statusCode === 204 && cached.payload === '') {
    return reply.send();
  }
  return reply.header('content-type', cached.contentType).send(cached.payload);
}

function replyForDecision(
  request: FastifyRequest,
  reply: FastifyReply,
  decision: Exclude<IdempotencyBeginResult, { readonly status: 'acquired' }>,
): FastifyReply {
  if (decision.status === 'replay') {
    return sendReplayedResponse(reply, decision.response);
  }
  if (decision.status === 'in_flight') {
    return sendConflictFailure(
      request,
      reply,
      'A request with this Idempotency-Key is currently in progress.',
      'Concurrent request with the same Idempotency-Key is already executing.',
    );
  }
  return sendConflictFailure(
    request,
    reply,
    'Idempotency-Key was already used with a different request payload.',
    'Request payload hash does not match the original request.',
  );
}

async function handleIdempotencyPreHandler(
  request: FastifyRequest,
  reply: FastifyReply,
  store: IdempotencyStore,
  activeLocks: WeakMap<FastifyRequest, string>,
): Promise<FastifyReply | undefined> {
  const routeConfig = request.routeOptions?.config;
  if (request.method.toUpperCase() !== 'POST' || routeConfig?.idempotency === 'disabled') {
    return undefined;
  }

  const rawHeader = request.headers['idempotency-key'];
  if (rawHeader === undefined) {
    if (routeConfig?.idempotency !== 'required') {
      return undefined;
    }
    return sendValidationFailure(
      request,
      reply,
      routeConfig,
      'Missing required Idempotency-Key header.',
      'Idempotency-Key header is required and must be a valid UUID v4 or v7.',
    );
  }

  if (!isValidIdempotencyKey(rawHeader)) {
    return sendValidationFailure(
      request,
      reply,
      routeConfig,
      'Invalid Idempotency-Key header.',
      'Idempotency-Key must be a valid UUID v4 or v7.',
    );
  }

  const cacheKey = buildCacheKey(request, rawHeader);
  const decision = await store.begin(cacheKey, hashRequestBody(request.body));
  if (decision.status === 'acquired') {
    activeLocks.set(request, cacheKey);
    return undefined;
  }
  return replyForDecision(request, reply, decision);
}

async function releaseActiveLock(
  request: FastifyRequest,
  store: IdempotencyStore,
  activeLocks: WeakMap<FastifyRequest, string>,
): Promise<void> {
  const cacheKey = activeLocks.get(request);
  if (cacheKey === undefined) {
    return;
  }
  activeLocks.delete(request);
  await store.release(cacheKey);
}

async function finalizeActiveLockOnSend(
  request: FastifyRequest,
  reply: FastifyReply,
  payload: unknown,
  store: IdempotencyStore,
  activeLocks: WeakMap<FastifyRequest, string>,
): Promise<unknown> {
  const cacheKey = activeLocks.get(request);
  if (cacheKey === undefined) {
    return payload;
  }
  activeLocks.delete(request);

  const serialized = reply.statusCode < 500 ? serializePayload(payload) : null;
  if (serialized === null) {
    await store.release(cacheKey);
    return payload;
  }

  const rawContentType = reply.getHeader('content-type');
  const contentType =
    typeof rawContentType === 'string' ? rawContentType : 'application/json; charset=utf-8';
  await store.complete(cacheKey, {
    statusCode: reply.statusCode,
    contentType,
    payload: serialized,
  });
  return payload;
}

export function registerIdempotencyPlugin(
  app: FastifyInstance,
  options: IdempotencyPluginOptions = {},
): void {
  const store = options.store ?? createInMemoryIdempotencyStore(options);
  const activeLocks = new WeakMap<FastifyRequest, string>();

  app.addHook('preHandler', async (request, reply) =>
    handleIdempotencyPreHandler(request, reply, store, activeLocks),
  );
  app.addHook('onSend', async (request, reply, payload) =>
    finalizeActiveLockOnSend(request, reply, payload, store, activeLocks),
  );
  app.addHook('onRequestAbort', async (request) => releaseActiveLock(request, store, activeLocks));
  app.addHook('onResponse', async (request) => releaseActiveLock(request, store, activeLocks));
}
