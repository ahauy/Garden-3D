import { createSuccessEnvelopeSchema, ErrorEnvelopeSchema } from '@greenspace/contracts';
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { HealthProbePort } from '../../infrastructure/db/repositories/health-repository.js';
import { ApiError, sendSuccess } from '../plugins/envelope.js';

const HealthDataSchema = z
  .object({
    status: z.literal('ok'),
  })
  .strict();

const HealthSuccessEnvelopeSchema = createSuccessEnvelopeSchema(HealthDataSchema);

export interface HealthRouteOptions {
  readonly healthProbe: HealthProbePort;
}

export function registerHealthRoute(app: FastifyInstance, options: HealthRouteOptions): void {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  typedApp.get(
    '/api/v1/health',
    {
      config: {
        public: true,
        rateLimitTier: 'public',
        skipCsrf: true,
      },
      schema: {
        response: {
          200: HealthSuccessEnvelopeSchema,
          503: ErrorEnvelopeSchema,
        },
      },
    },
    async (_request, reply) => {
      const healthy = await options.healthProbe.checkDatabase();
      if (!healthy) {
        throw new ApiError('ERR_SYS_001', 'Database connectivity check failed.');
      }
      return sendSuccess(reply, { status: 'ok' as const });
    },
  );
}
