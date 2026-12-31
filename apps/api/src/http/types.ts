import type { ErrorCode } from '@greenspace/contracts';
import type { AuthenticatedUser } from '../infrastructure/db/repositories/auth-session-repository.js';

export type { AuthenticatedUser };

export type RateLimitTier = 'sync' | 'auth_erasure' | 'public';

export interface ApiRouteConfig {
  readonly public?: boolean;
  readonly allowPendingErasure?: boolean;
  readonly requiredRole?: 'admin';
  readonly skipCsrf?: boolean;
  readonly idempotency?: 'required' | 'optional' | 'disabled';
  readonly rateLimitTier?: RateLimitTier;
  readonly validationErrorCode?: ErrorCode;
}

declare module 'fastify' {
  interface FastifyRequest {
    authUser: AuthenticatedUser | null;
  }

  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface FastifyContextConfig extends ApiRouteConfig {}
}
