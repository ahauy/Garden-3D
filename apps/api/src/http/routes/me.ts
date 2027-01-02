import {
  createSuccessEnvelopeSchema,
  ErrorEnvelopeSchema,
  type MeProfile,
  MeProfileSchema,
} from '@greenspace/contracts';
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import type {
  AuthSessionRepository,
  UserProfileRecord,
} from '../../infrastructure/db/repositories/auth-session-repository.js';
import { ApiError, sendSuccess } from '../plugins/envelope.js';

const MeSuccessEnvelopeSchema = createSuccessEnvelopeSchema(MeProfileSchema);

export interface MeRouteOptions {
  readonly authSessionRepository: AuthSessionRepository;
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

export function registerMeRoute(app: FastifyInstance, options: MeRouteOptions): void {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  typedApp.get(
    '/api/v1/me',
    {
      config: {
        allowPendingErasure: true,
        rateLimitTier: 'sync',
      },
      schema: {
        response: {
          200: MeSuccessEnvelopeSchema,
          401: ErrorEnvelopeSchema,
        },
      },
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
}
