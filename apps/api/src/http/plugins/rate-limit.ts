import { ERROR_HTTP_STATUS } from '@greenspace/contracts';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { RateLimitTier } from '../types.js';
import { buildErrorEnvelope } from './envelope.js';

export interface RateLimitPolicy {
  readonly limit: number;
  readonly windowMs: number;
}

export interface RateLimitDecision {
  readonly allowed: boolean;
  readonly limit: number;
  readonly remaining: number;
  readonly retryAfterSeconds: number;
  readonly resetAtMs: number;
}

export interface RateLimitStore {
  consume(bucketKey: string, policy: RateLimitPolicy): Promise<RateLimitDecision>;
}

const DEFAULT_MAX_RATE_LIMIT_BUCKETS = 10_000;

export interface SlidingWindowRateLimitStoreOptions {
  readonly clock?: () => number;
  readonly maxBuckets?: number;
}

export interface RateLimitPluginOptions {
  readonly store?: RateLimitStore;
  readonly limits?: Partial<Readonly<Record<RateLimitTier, RateLimitPolicy>>>;
  readonly clock?: () => number;
  readonly maxBuckets?: number;
}

export const DEFAULT_RATE_LIMITS: Readonly<Record<RateLimitTier, RateLimitPolicy>> = Object.freeze({
  sync: Object.freeze({ limit: 120, windowMs: 60_000 }),
  auth_erasure: Object.freeze({ limit: 10, windowMs: 60_000 }),
  public: Object.freeze({ limit: 30, windowMs: 60_000 }),
});

function pruneExpiredBuckets(
  buckets: Map<string, readonly number[]>,
  windowStart: number,
  maxBuckets: number,
): void {
  for (const [key, timestamps] of buckets) {
    const newest = timestamps[timestamps.length - 1];
    if (newest === undefined || newest <= windowStart) {
      buckets.delete(key);
    }
  }
  while (buckets.size >= maxBuckets) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey === undefined) {
      break;
    }
    buckets.delete(oldestKey);
  }
}

function evaluateSlidingWindow(
  buckets: Map<string, readonly number[]>,
  bucketKey: string,
  policy: RateLimitPolicy,
  now: number,
  maxBuckets: number,
): RateLimitDecision {
  const windowStart = now - policy.windowMs;
  const active = (buckets.get(bucketKey) ?? []).filter((timestamp) => timestamp > windowStart);

  if (active.length >= policy.limit) {
    buckets.set(bucketKey, active);
    const resetAtMs = (active[0] ?? now) + policy.windowMs;
    return {
      allowed: false,
      limit: policy.limit,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((resetAtMs - now) / 1000)),
      resetAtMs,
    };
  }

  if (!buckets.has(bucketKey) && buckets.size >= maxBuckets) {
    pruneExpiredBuckets(buckets, windowStart, maxBuckets);
  }

  const next = [...active, now];
  buckets.set(bucketKey, next);
  return {
    allowed: true,
    limit: policy.limit,
    remaining: Math.max(0, policy.limit - next.length),
    retryAfterSeconds: 0,
    resetAtMs: (next[0] ?? now) + policy.windowMs,
  };
}

// ponytail: single-instance in-memory sliding-window log (ceiling: ~10k active actors in 1 API process);
// upgrade to a Redis ZSET sliding-window Lua script when scaling horizontally across instances.
export function createSlidingWindowRateLimitStore(
  options: SlidingWindowRateLimitStoreOptions = {},
): RateLimitStore {
  const clock = options.clock ?? Date.now;
  const maxBuckets = Math.max(1, options.maxBuckets ?? DEFAULT_MAX_RATE_LIMIT_BUCKETS);
  const buckets = new Map<string, readonly number[]>();

  return {
    async consume(bucketKey: string, policy: RateLimitPolicy): Promise<RateLimitDecision> {
      return evaluateSlidingWindow(buckets, bucketKey, policy, clock(), maxBuckets);
    },
  };
}

export function resolveRateLimitTier(request: FastifyRequest): RateLimitTier {
  const configured = request.routeOptions?.config?.rateLimitTier;
  if (configured !== undefined) {
    return configured;
  }

  const pathname = request.url.split('?')[0] ?? request.url;
  if (
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/api/v1/auth') ||
    pathname.includes('/erasure')
  ) {
    return 'auth_erasure';
  }

  if (request.routeOptions?.config?.public === true || request.authUser == null) {
    return 'public';
  }

  return 'sync';
}

function resolveActorKey(request: FastifyRequest): string {
  return request.authUser ? `user:${request.authUser.id}` : `ip:${request.ip}`;
}

function mergeRateLimits(
  overrides: Partial<Readonly<Record<RateLimitTier, RateLimitPolicy>>> | undefined,
): Readonly<Record<RateLimitTier, RateLimitPolicy>> {
  return {
    sync: overrides?.sync ?? DEFAULT_RATE_LIMITS.sync,
    auth_erasure: overrides?.auth_erasure ?? DEFAULT_RATE_LIMITS.auth_erasure,
    public: overrides?.public ?? DEFAULT_RATE_LIMITS.public,
  };
}

export function registerRateLimitPlugin(
  app: FastifyInstance,
  options: RateLimitPluginOptions = {},
): void {
  const store = options.store ?? createSlidingWindowRateLimitStore(options);
  const limits = mergeRateLimits(options.limits);

  app.addHook('onRequest', async (request, reply) => {
    if (request.method.toUpperCase() === 'OPTIONS') {
      return undefined;
    }

    const tier = resolveRateLimitTier(request);
    const bucketKey = `${tier}:${resolveActorKey(request)}`;
    const decision = await store.consume(bucketKey, limits[tier]);

    reply.header('X-RateLimit-Limit', String(decision.limit));
    reply.header('X-RateLimit-Remaining', String(decision.remaining));

    if (!decision.allowed) {
      return reply
        .code(ERROR_HTTP_STATUS.ERR_RATE_001)
        .header('Retry-After', String(decision.retryAfterSeconds))
        .send(
          buildErrorEnvelope('ERR_RATE_001', 'Too many requests. Please retry later.', request.id, [
            { reason: `Rate limit exceeded for ${tier} tier.` },
          ]),
        );
    }

    return undefined;
  });
}
