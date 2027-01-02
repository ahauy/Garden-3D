import {
  createSuccessEnvelopeSchema,
  ErasureActionRequestSchema,
  ErrorEnvelopeSchema,
  type MeProfile,
  MeProfileSchema,
  UpdateMeRequestSchema,
} from '@greenspace/contracts';
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import type { AccountErasureService } from '../../domain/auth/account-erasure-service.js';
import type { AuditLogRepository } from '../../infrastructure/db/repositories/audit-log-repository.js';
import type {
  AuthSessionRepository,
  UserProfileRecord,
} from '../../infrastructure/db/repositories/auth-session-repository.js';
import {
  extractSessionToken,
  hashSessionToken,
  recordAuthorizationDenied,
} from '../plugins/auth-guard.js';
import { ApiError, sendSuccess } from '../plugins/envelope.js';

const MeSuccessEnvelopeSchema = createSuccessEnvelopeSchema(MeProfileSchema);

export interface MeRouteOptions {
  readonly authSessionRepository: AuthSessionRepository;
  readonly accountErasureService?: AccountErasureService | undefined;
  readonly auditLogRepository?: AuditLogRepository | undefined;
  readonly auditHmacSecret?: string | undefined;
}

function toMeProfile(record: UserProfileRecord): MeProfile {
  return {
    id: record.id,
    email: record.email,
    display_name: record.displayName,
    role: record.role,
    locale: record.locale,
    age_gate_mode: record.ageGateMode,
    guardian_consent_at: record.guardianConsentAt ? record.guardianConsentAt.toISOString() : null,
    status: record.status,
    deletion_requested_at: record.deletionRequestedAt
      ? record.deletionRequestedAt.toISOString()
      : null,
    purge_after_at: record.purgeAfterAt ? record.purgeAfterAt.toISOString() : null,
    created_at: record.createdAt.toISOString(),
  };
}

function requireErasureService(options: MeRouteOptions): AccountErasureService {
  if (!options.accountErasureService) {
    throw new ApiError('ERR_SYS_001', 'Account profile service is unavailable.');
  }
  return options.accountErasureService;
}

function registerProfileRoutes(app: FastifyInstance, options: MeRouteOptions): void {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  typedApp.get(
    '/api/v1/me',
    {
      config: { allowPendingErasure: true, rateLimitTier: 'sync' },
      schema: { response: { 200: MeSuccessEnvelopeSchema, 401: ErrorEnvelopeSchema } },
    },
    async (request, reply) => {
      const authUser = request.authUser;
      if (!authUser || !options.authSessionRepository.findUserProfileById) {
        throw new ApiError('ERR_AUTH_001', 'Authentication required.');
      }
      const profile = await options.authSessionRepository.findUserProfileById(authUser.id);
      if (!profile) {
        throw new ApiError('ERR_AUTH_001', 'Authentication required.');
      }
      reply.header('Cache-Control', 'no-store');
      return sendSuccess(reply, toMeProfile(profile));
    },
  );

  typedApp.patch(
    '/api/v1/me',
    {
      config: { rateLimitTier: 'sync', validationErrorCode: 'ERR_SPACE_002' },
      schema: {
        body: UpdateMeRequestSchema,
        response: {
          200: MeSuccessEnvelopeSchema,
          401: ErrorEnvelopeSchema,
          403: ErrorEnvelopeSchema,
          422: ErrorEnvelopeSchema,
        },
      },
    },
    async (request, reply) => {
      const authUser = request.authUser;
      if (!authUser) {
        throw new ApiError('ERR_AUTH_001', 'Authentication required.');
      }
      const updated = await requireErasureService(options).updateOwnProfile({
        userId: authUser.id,
        displayName: request.body.display_name,
        locale: request.body.locale,
      });
      reply.header('Cache-Control', 'no-store');
      return sendSuccess(reply, toMeProfile(updated));
    },
  );
}

function registerErasureRoutes(app: FastifyInstance, options: MeRouteOptions): void {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  typedApp.post(
    '/api/v1/me/erasure-request',
    {
      // allowPendingErasure lets preHandler idempotency replay the initial 200 on network retry;
      // non-replay requests from pending_erasure accounts are audited and rejected below with 403 ERR_AUTH_004.
      config: { allowPendingErasure: true, idempotency: 'required', rateLimitTier: 'auth_erasure' },
      schema: {
        body: ErasureActionRequestSchema,
        response: {
          200: MeSuccessEnvelopeSchema,
          401: ErrorEnvelopeSchema,
          403: ErrorEnvelopeSchema,
          422: ErrorEnvelopeSchema,
        },
      },
    },
    async (request, reply) => {
      const authUser = request.authUser;
      if (!authUser) {
        throw new ApiError('ERR_AUTH_001', 'Authentication required.');
      }
      if (authUser.status === 'pending_erasure') {
        if (options.auditLogRepository) {
          await recordAuthorizationDenied({
            request,
            auditLogRepository: options.auditLogRepository,
            errorCode: 'ERR_AUTH_004',
            entityType: 'route',
            entityRef: '/api/v1/me/erasure-request',
            auditHmacSecret: options.auditHmacSecret,
          });
        }
        throw new ApiError('ERR_AUTH_004', 'Account is already pending erasure.');
      }

      const rawToken = extractSessionToken(request.headers.cookie);
      const updated = await requireErasureService(options).requestOwnErasure({
        userId: authUser.id,
        actorRole: authUser.role,
        keepSessionTokenHash: rawToken ? hashSessionToken(rawToken) : null,
        correlationId: request.id,
      });
      reply.header('Cache-Control', 'no-store');
      return sendSuccess(reply, toMeProfile(updated));
    },
  );

  typedApp.post(
    '/api/v1/me/erasure-cancel',
    {
      config: { allowPendingErasure: true, idempotency: 'required', rateLimitTier: 'auth_erasure' },
      schema: {
        body: ErasureActionRequestSchema,
        response: {
          200: MeSuccessEnvelopeSchema,
          401: ErrorEnvelopeSchema,
          403: ErrorEnvelopeSchema,
          422: ErrorEnvelopeSchema,
        },
      },
    },
    async (request, reply) => {
      const authUser = request.authUser;
      if (!authUser) {
        throw new ApiError('ERR_AUTH_001', 'Authentication required.');
      }
      const updated = await requireErasureService(options).cancelOwnErasure({
        userId: authUser.id,
        actorRole: authUser.role,
        correlationId: request.id,
      });
      reply.header('Cache-Control', 'no-store');
      return sendSuccess(reply, toMeProfile(updated));
    },
  );
}

export function registerMeRoute(app: FastifyInstance, options: MeRouteOptions): void {
  registerProfileRoutes(app, options);
  registerErasureRoutes(app, options);
}
