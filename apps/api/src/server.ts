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
import { createAccountErasureService } from './domain/auth/account-erasure-service.js';
import {
  createDrizzleAuthAdapter,
  type GreenSpaceAuthAdapter,
} from './infrastructure/auth/drizzle-adapter.js';
import type { EmailTransportPort, GoogleOAuthPort } from './infrastructure/auth/providers.js';
import type { DatabaseClient } from './infrastructure/db/client.js';
import {
  type AccountErasureRepository,
  type AuditLogRepository,
  type AuthSessionRepository,
  createDrizzleAccountErasureRepository,
  createDrizzleAuditLogRepository,
  createDrizzleAuthSessionRepository,
  createPgHealthProbe,
  type HealthProbePort,
} from './infrastructure/db/repositories/index.js';
import { createApiLogger } from './infrastructure/logging/logger.js';
import {
  createTelemetry,
  DEFAULT_TELEMETRY_TIMEOUT_MS,
  type TelemetryClient,
} from './infrastructure/telemetry/index.js';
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
import { registerAuthRoutes } from './http/routes/auth.js';
import { registerHealthRoute } from './http/routes/health.js';
import { registerMeRoute } from './http/routes/me.js';

const SAFE_REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{8,128}$/;

export interface ApiServerRepositories {
  readonly healthProbe: HealthProbePort;
  readonly authSessionRepository: AuthSessionRepository;
  readonly auditLogRepository: AuditLogRepository;
  readonly authAdapter?: GreenSpaceAuthAdapter | undefined;
  readonly accountErasureRepository?: AccountErasureRepository | undefined;
}

export interface ApiAuthConfigOptions {
  readonly publicBaseUrl?: string | undefined;
  readonly authSecret?: string | undefined;
  readonly useSecureCookiePrefix?: boolean | undefined;
  readonly emailTransport?: EmailTransportPort | undefined;
  readonly googleOAuth?: GoogleOAuthPort | undefined;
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
  readonly telemetry?: TelemetryClient | undefined;
  readonly auth?: ApiAuthConfigOptions | undefined;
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
  logger?: Logger,
): ApiServerRepositories {
  return {
    healthProbe: createPgHealthProbe(pool),
    authSessionRepository: createDrizzleAuthSessionRepository(db),
    auditLogRepository: createDrizzleAuditLogRepository(db),
    authAdapter: createDrizzleAuthAdapter({ db, logger }),
    accountErasureRepository: createDrizzleAccountErasureRepository(db),
  };
}

function resolveRouteLabel(request: FastifyRequest): string {
  const routeUrl = request.routeOptions?.url;
  if (typeof routeUrl === 'string' && routeUrl.length > 0) {
    return routeUrl;
  }
  return '<unmatched>';
}

function shouldCaptureTelemetryError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return true;
  }
  const record = error as { statusCode?: unknown; status?: unknown };
  const status = record.statusCode ?? record.status;
  return typeof status !== 'number' || status >= 500;
}

async function boundTelemetryFlush(telemetry: TelemetryClient): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const flushPromise = Promise.resolve()
      .then(() => telemetry.flush())
      .catch(() => undefined);
    const timeoutPromise = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, DEFAULT_TELEMETRY_TIMEOUT_MS);
    });
    await Promise.race([flushPromise, timeoutPromise]);
  } catch {
    // Telemetry flush failures never fail server shutdown.
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

function registerTelemetryHooks(app: FastifyInstance, telemetry: TelemetryClient): void {
  app.addHook('onError', (request, _reply, error, done) => {
    if (shouldCaptureTelemetryError(error)) {
      try {
        telemetry.captureError(error, {
          request_id: request.id,
          method: request.method,
          route: resolveRouteLabel(request),
        });
      } catch {
        // Telemetry never fails a request.
      }
    }
    done();
  });

  app.addHook('onResponse', (request, reply, done) => {
    try {
      telemetry.recordLatency({
        name: `${request.method} ${resolveRouteLabel(request)}`,
        durationMs: reply.elapsedTime,
        status: reply.statusCode >= 500 ? 'error' : 'ok',
        attributes: {
          'http.method': request.method,
          'http.status_code': reply.statusCode,
        },
      });
    } catch {
      // Telemetry never fails a request.
    }
    done();
  });

  app.addHook('onClose', async () => {
    await boundTelemetryFlush(telemetry);
  });
}

export function createApiServer(options: CreateApiServerOptions) {
  const apiLogger = options.logger ?? createApiLogger();
  const logger: FastifyBaseLogger = apiLogger;
  const telemetry = options.telemetry ?? createTelemetry();
  const app = buildBaseFastify(logger);

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  app.addHook('onSend', async (request, reply, payload) => {
    reply.header('X-Request-Id', request.id);
    return payload;
  });

  registerTelemetryHooks(app, telemetry);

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
  const accountErasureService = options.repositories.accountErasureRepository
    ? createAccountErasureService({
        repository: options.repositories.accountErasureRepository,
        auditHmacSecret: options.auditHmacSecret,
        logger: apiLogger,
        now: options.now,
      })
    : undefined;

  registerHealthRoute(app, { healthProbe: options.repositories.healthProbe });
  registerMeRoute(app, {
    authSessionRepository: options.repositories.authSessionRepository,
    accountErasureService,
    auditLogRepository: options.repositories.auditLogRepository,
    auditHmacSecret: options.auditHmacSecret,
  });
  if (options.repositories.authAdapter) {
    registerAuthRoutes(app, {
      authAdapter: options.repositories.authAdapter,
      publicBaseUrl: options.auth?.publicBaseUrl,
      defaultBaseUrl: options.allowedOrigins[0],
      authSecret: options.auth?.authSecret,
      useSecureCookiePrefix: options.auth?.useSecureCookiePrefix,
      emailTransport: options.auth?.emailTransport,
      googleOAuth: options.auth?.googleOAuth,
      now: options.now,
    });
  }

  return app.withTypeProvider<ZodTypeProvider>();
}
