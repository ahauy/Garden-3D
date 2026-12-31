import {
  ERROR_HTTP_STATUS,
  type ErrorCode,
  type ErrorDetail,
  type ErrorEnvelope,
  type SuccessEnvelope,
} from '@greenspace/contracts';
import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  hasZodFastifySchemaValidationErrors,
  type ZodFastifySchemaValidationError,
} from 'fastify-type-provider-zod';
import type { ApiRouteConfig } from '../types.js';

export class ApiError extends Error {
  readonly code: ErrorCode;
  readonly statusCode: number;
  readonly details: readonly ErrorDetail[];

  constructor(code: ErrorCode, message: string, details: readonly ErrorDetail[] = []) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.statusCode = ERROR_HTTP_STATUS[code];
    this.details = [...details];
  }
}

export function buildSuccessEnvelope<TData>(
  data: TData,
  requestId: string,
  nextCursor: string | null = null,
): SuccessEnvelope<TData> {
  return {
    data,
    meta: {
      request_id: requestId,
      next_cursor: nextCursor,
    },
  };
}

export function sendSuccess<TData>(
  reply: FastifyReply,
  data: TData,
  options: { readonly statusCode?: number; readonly nextCursor?: string | null } = {},
): FastifyReply {
  const statusCode = options.statusCode ?? 200;
  return reply
    .code(statusCode)
    .send(buildSuccessEnvelope(data, reply.request.id, options.nextCursor ?? null));
}

export function buildErrorEnvelope(
  code: ErrorCode,
  message: string,
  requestId: string,
  details: readonly ErrorDetail[] = [],
): ErrorEnvelope {
  return {
    error: {
      code,
      message,
      details: [...details],
      request_id: requestId,
    },
  };
}

export function resolveValidationErrorCode(url: string, config?: ApiRouteConfig): ErrorCode {
  if (config?.validationErrorCode) {
    return config.validationErrorCode;
  }
  const pathname = url.split('?')[0] ?? url;
  if (pathname.startsWith('/api/v1/admin')) {
    return 'ERR_CATALOG_001';
  }
  if (/^\/api\/v1\/spaces\/[^/]+\/sync(?:\/|$)/.test(pathname)) {
    return 'ERR_SIM_001';
  }
  if (pathname.startsWith('/api/auth')) {
    return 'ERR_AUTH_002';
  }
  return 'ERR_SPACE_002';
}

function mapZodValidationDetails(
  errors: readonly ZodFastifySchemaValidationError[],
): readonly ErrorDetail[] {
  return errors.map((item) => {
    const rawPath = item.instancePath.replace(/^\//, '').replace(/\//g, '.');
    const issuePath = item.params?.issue?.path?.join('.');
    const field = rawPath || issuePath || undefined;
    const reason = item.message || 'Invalid input value.';
    return field ? { field, reason } : { reason };
  });
}

function isMalformedJsonError(error: FastifyError): boolean {
  return (
    error.code === 'FST_ERR_CTP_INVALID_JSON_BODY' ||
    error.code === 'FST_ERR_CTP_EMPTY_JSON_BODY' ||
    error.statusCode === 400
  );
}

export function registerEnvelopePlugin(app: FastifyInstance): void {
  app.setErrorHandler((error: FastifyError | Error, request: FastifyRequest, reply: FastifyReply) => {
    if (error instanceof ApiError) {
      return reply
        .code(error.statusCode)
        .send(buildErrorEnvelope(error.code, error.message, request.id, error.details));
    }

    if (hasZodFastifySchemaValidationErrors(error)) {
      const code = resolveValidationErrorCode(request.url, request.routeOptions?.config);
      const details = mapZodValidationDetails(error.validation);
      return reply
        .code(ERROR_HTTP_STATUS[code])
        .send(buildErrorEnvelope(code, 'Request validation failed.', request.id, details));
    }

    const fastifyError = error as FastifyError;
    if (isMalformedJsonError(fastifyError)) {
      const code = resolveValidationErrorCode(request.url, request.routeOptions?.config);
      return reply
        .code(ERROR_HTTP_STATUS[code])
        .send(
          buildErrorEnvelope(code, 'Malformed request payload.', request.id, [
            { reason: 'Request body must be valid JSON.' },
          ]),
        );
    }

    request.log.error({ err: error, request_id: request.id }, 'Unhandled API error');
    return reply
      .code(ERROR_HTTP_STATUS.ERR_SYS_001)
      .send(buildErrorEnvelope('ERR_SYS_001', 'Service temporarily unavailable.', request.id));
  });

  app.setNotFoundHandler((request: FastifyRequest, reply: FastifyReply) => {
    return reply
      .code(ERROR_HTTP_STATUS.ERR_SPACE_001)
      .send(buildErrorEnvelope('ERR_SPACE_001', 'Requested resource was not found.', request.id));
  });
}
