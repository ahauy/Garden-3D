import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import Fastify, {
  LogController,
  type FastifyBaseLogger,
  type FastifyInstance,
  type FastifyReply,
  type FastifyRequest,
} from 'fastify';
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import type pg from 'pg';
import type { Logger } from 'pino';
import type { DatabaseClient } from './infrastructure/db/client.js';
import {
  type AuditLogRepository,
  type AuthSessionRepository,
  createDrizzleAuditLogRepository,
  createDrizzleAuthSessionRepository,
  createPgHealthProbe,
  type HealthProbePort,
} from './infrastructure/db/repositories/index.js';
import { createApiLogger } from './infrastructure/logging/logger.js';
import {
  normalizePathname,
  recordAuthorizationDenied,
  registerAuthEnforcement,
  registerSessionResolver,
} from './http/plugins/auth-guard.js';
import {
  buildAllowedOriginSet,
  normalizeOrigin,
  registerCsrfGuard,
} from './http/plugins/csrf-guard.js';
import { ApiError, registerEnvelopePlugin } from './http/plugins/envelope.js';
import {
  type IdempotencyPluginOptions,
  registerIdempotencyPlugin,
} from './http/plugins/idempotency.js';
import {
  type RateLimitPluginOptions,
  registerRateLimitPlugin,
} from './http/plugins/rate-limit.js';
import { registerHealthRoute } from './http/routes/health.js';

const SAFE_REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{8,128}$/;

export interface ApiServerRepositories {
  readonly healthProbe: HealthProbePort;
  readonly authSessionRepository: AuthSessionRepository;
  readonly auditLogRepository: AuditLogRepository;
}

export interface CreateApiServerOptions {
  readonly repositories: ApiServerRepositories;
  readonly allowedOrigins: readonly string[];
  readonly allowedHosts?: readonly string[] | undefined;
  readonly auditHmacSecret?: string | undefined;
  readonly logger?: Logger | undefined;
  readonly rateLimit?: RateLimitPluginOptions | undefined;
  readonly idempotency?: IdempotencyPluginOptions | undefined;
  readonly now?: (() => Date) | undefined;
}

export type ApiServerInstance = ReturnType<typeof createApiServer>;

function buildBaseFastify(logger: FastifyBaseLogger): FastifyInstance {
  return Fastify({
    loggerInstance: logger,
    logController: new LogController({ requestIdLogLabel: 'request_id' }),
    genReqId: generateSafeRequestId,
  });
}

function generateSafeRequestId(req: IncomingMessage): string {
  const header = req.headers['x-request-id'];
  const candidate = Array.isArray(header) ? header[0] : header;
  if (typeof candidate === 'string' && SAFE_REQUEST_ID_PATTERN.test(candidate)) {
    return candidate;
  }
  return randomUUID();
}

function registerCorsAllowlistHook(
  app: FastifyInstance,
  allowedOrigins: readonly string[],
  auditLogRepository: AuditLogRepository,
  auditHmacSecret?: string,
): void {
  const originSet = buildAllowedOriginSet(allowedOrigins);

  app.addHook('onRequest', async (request: FastifyRequest, reply: FastifyReply) => {
    const originHeader = request.headers.origin;
    const isPreflight = request.method.toUpperCase() === 'OPTIONS';
    const normalizedOrigin = typeof originHeader === 'string' ? normalizeOrigin(originHeader) : null;
    const isAllowed = normalizedOrigin !== null && originSet.has(normalizedOrigin);

    if (isAllowed && typeof originHeader === 'string') {
      reply.header('Access-Control-Allow-Origin', originHeader.trim());
      reply.header('Access-Control-Allow-Credentials', 'true');
      reply.header('Vary', 'Origin');
    }

    if (!isPreflight) {
      return undefined;
    }

    if (!isAllowed) {
      await recordAuthorizationDenied({
        request,
        auditLogRepository,
        errorCode: 'ERR_AUTH_005',
        entityType: 'route',
        entityRef: normalizePathname(request.url),
        auditHmacSecret,
      });
      throw new ApiError('ERR_AUTH_005', 'CORS origin verification failed.');
    }

    reply.header('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    reply.header('Access-Control-Allow-Headers', 'Content-Type, Idempotency-Key, X-Request-Id');
    return reply.code(204).send();
  });
}

export function createDatabaseRepositories(
  pool: pg.Pool,
  db: DatabaseClient,
): ApiServerRepositories {
  return {
    healthProbe: createPgHealthProbe(pool),
    authSessionRepository: createDrizzleAuthSessionRepository(db),
    auditLogRepository: createDrizzleAuditLogRepository(db),
  };
}

export function createApiServer(options: CreateApiServerOptions) {
  const logger: FastifyBaseLogger = options.logger ?? createApiLogger();
  const app = buildBaseFastify(logger);

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  app.addHook('onSend', async (request, reply, payload) => {
    reply.header('X-Request-Id', request.id);
    return payload;
  });

  registerEnvelopePlugin(app);
  registerCorsAllowlistHook(
    app,
    options.allowedOrigins,
    options.repositories.auditLogRepository,
    options.auditHmacSecret,
  );
  registerSessionResolver(app, {
    authSessionRepository: options.repositories.authSessionRepository,
    now: options.now,
  });
  registerRateLimitPlugin(app, options.rateLimit);
  registerCsrfGuard(app, {
    allowedOrigins: options.allowedOrigins,
    allowedHosts: options.allowedHosts,
    auditLogRepository: options.repositories.auditLogRepository,
    auditHmacSecret: options.auditHmacSecret,
  });
  registerAuthEnforcement(app, {
    auditLogRepository: options.repositories.auditLogRepository,
    auditHmacSecret: options.auditHmacSecret,
  });
  registerIdempotencyPlugin(app, options.idempotency);
  registerHealthRoute(app, { healthProbe: options.repositories.healthProbe });

  return app.withTypeProvider<ZodTypeProvider>();
}
