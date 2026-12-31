import { createHash } from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { createAuditPseudonym } from '../../infrastructure/audit/hmac.js';
import type { AuditLogRepository } from '../../infrastructure/db/repositories/audit-log-repository.js';
import type { AuthSessionRepository } from '../../infrastructure/db/repositories/auth-session-repository.js';
import type { ApiRouteConfig } from '../types.js';
import { ApiError } from './envelope.js';

const SECURE_SESSION_COOKIE = '__Secure-authjs.session-token';
const PLAIN_SESSION_COOKIE = 'authjs.session-token';

export interface SessionResolverOptions {
  readonly authSessionRepository: AuthSessionRepository;
  readonly now?: (() => Date) | undefined;
}

export interface AuthEnforcementOptions {
  readonly auditLogRepository: AuditLogRepository;
  readonly auditHmacSecret?: string | undefined;
}

export interface AssertResourceOwnerOptions {
  readonly allowAdmin?: boolean | undefined;
  readonly hideExistence?: boolean | undefined;
  readonly entityType?: string | undefined;
  readonly entityRef?: string | undefined;
  readonly auditHmacSecret?: string | undefined;
}

export interface AuthorizationDeniedAuditInput {
  readonly request: FastifyRequest;
  readonly auditLogRepository: AuditLogRepository;
  readonly errorCode: 'ERR_AUTH_003' | 'ERR_AUTH_004' | 'ERR_AUTH_005' | 'ERR_SPACE_001';
  readonly entityType: string;
  readonly entityRef: string;
  readonly auditHmacSecret?: string | undefined;
}

export function normalizePathname(url: string): string {
  const rawPath = url.split('?')[0] ?? url;
  if (rawPath.length > 1 && rawPath.endsWith('/')) {
    return rawPath.slice(0, -1);
  }
  return rawPath;
}

export function hashSessionToken(rawToken: string): string {
  return createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

function decodeCookieValue(rawValue: string): string {
  const unquoted =
    rawValue.length >= 2 && rawValue.startsWith('"') && rawValue.endsWith('"')
      ? rawValue.slice(1, -1)
      : rawValue;
  try {
    return decodeURIComponent(unquoted);
  } catch {
    return unquoted;
  }
}

export function extractSessionToken(cookieHeader: string | string[] | undefined): string | null {
  if (!cookieHeader) {
    return null;
  }
  const combined = Array.isArray(cookieHeader) ? cookieHeader.join('; ') : cookieHeader;
  let fallbackToken: string | null = null;

  for (const segment of combined.split(';')) {
    const eqIndex = segment.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const name = segment.slice(0, eqIndex).trim();
    const value = decodeCookieValue(segment.slice(eqIndex + 1).trim());
    if (value.length === 0) {
      continue;
    }
    if (name === SECURE_SESSION_COOKIE) {
      return value;
    }
    if (name === PLAIN_SESSION_COOKIE && fallbackToken === null) {
      fallbackToken = value;
    }
  }

  return fallbackToken;
}

export async function recordAuthorizationDenied(
  input: AuthorizationDeniedAuditInput,
): Promise<void> {
  const { request, auditLogRepository, errorCode, entityType, entityRef, auditHmacSecret } = input;
  const pathname = normalizePathname(request.url);
  const method = request.method.toUpperCase();
  const user = request.authUser ?? null;

  try {
    const actorRef = user ? createAuditPseudonym(user.id, auditHmacSecret) : 'anon';
    const actorRole = user ? user.role : 'player';
    await auditLogRepository.append({
      actorRef,
      actorRole,
      entityType,
      entityRef,
      action: 'AuthorizationDenied',
      maskedDiff: {
        route: pathname,
        method,
        error_code: errorCode,
      },
      correlationId: request.id,
    });
  } catch (err) {
    request.log.error(
      { err, request_id: request.id, error_code: errorCode, route: pathname },
      'Failed to append AuthorizationDenied audit log',
    );
  }
}

export function registerSessionResolver(
  app: FastifyInstance,
  options: SessionResolverOptions,
): void {
  if (!app.hasRequestDecorator('authUser')) {
    app.decorateRequest('authUser', null);
  }

  app.addHook('onRequest', async (request: FastifyRequest) => {
    request.authUser = null;
    const rawToken = extractSessionToken(request.headers.cookie);
    if (!rawToken) {
      return;
    }
    const tokenHash = hashSessionToken(rawToken);
    const now = options.now ? options.now() : new Date();
    const user = await options.authSessionRepository.findActiveUserByTokenHash(tokenHash, now);
    request.authUser = user ? Object.freeze({ ...user }) : null;
  });
}

function isPendingErasureAllowed(
  method: string,
  pathname: string,
  config?: ApiRouteConfig,
): boolean {
  if (config?.allowPendingErasure === true) {
    return true;
  }
  const upperMethod = method.toUpperCase();
  if (upperMethod === 'GET' && pathname === '/api/v1/me') {
    return true;
  }
  return upperMethod === 'POST' && pathname === '/api/v1/me/erasure-cancel';
}

function requiresAdminRole(pathname: string, config?: ApiRouteConfig): boolean {
  return (
    pathname === '/api/v1/admin' ||
    pathname.startsWith('/api/v1/admin/') ||
    config?.requiredRole === 'admin'
  );
}

export function registerAuthEnforcement(
  app: FastifyInstance,
  options: AuthEnforcementOptions,
): void {
  app.addHook('onRequest', async (request: FastifyRequest) => {
    if (request.is404 || request.method.toUpperCase() === 'OPTIONS') {
      return;
    }

    const config = request.routeOptions?.config;
    const pathname = normalizePathname(request.url);
    if (config?.public === true && !requiresAdminRole(pathname, config)) {
      return;
    }

    const user = request.authUser ?? null;
    if (!user) {
      throw new ApiError('ERR_AUTH_001', 'Authentication required.');
    }

    if (user.status === 'pending_erasure' && !isPendingErasureAllowed(request.method, pathname, config)) {
      await recordAuthorizationDenied({
        request,
        auditLogRepository: options.auditLogRepository,
        errorCode: 'ERR_AUTH_004',
        entityType: 'route',
        entityRef: pathname,
        auditHmacSecret: options.auditHmacSecret,
      });
      throw new ApiError('ERR_AUTH_004', 'Account is pending erasure; only recovery routes are permitted.');
    }

    if (requiresAdminRole(pathname, config) && user.role !== 'admin') {
      await recordAuthorizationDenied({
        request,
        auditLogRepository: options.auditLogRepository,
        errorCode: 'ERR_AUTH_003',
        entityType: 'route',
        entityRef: pathname,
        auditHmacSecret: options.auditHmacSecret,
      });
      throw new ApiError('ERR_AUTH_003', 'Admin privileges are required for this resource.');
    }
  });
}

export async function assertResourceOwner(
  request: FastifyRequest,
  auditRepo: AuditLogRepository,
  resourceOwnerId: string,
  options: AssertResourceOwnerOptions = {},
): Promise<void> {
  const user = request.authUser ?? null;
  if (!user) {
    throw new ApiError('ERR_AUTH_001', 'Authentication required.');
  }

  if (user.id === resourceOwnerId) {
    return;
  }

  if (options.allowAdmin === true && user.role === 'admin') {
    return;
  }

  const pathname = normalizePathname(request.url);
  const errorCode = options.hideExistence === true ? 'ERR_SPACE_001' : 'ERR_AUTH_003';

  await recordAuthorizationDenied({
    request,
    auditLogRepository: auditRepo,
    errorCode,
    entityType: options.entityType ?? 'resource',
    entityRef: options.entityRef ?? pathname,
    auditHmacSecret: options.auditHmacSecret,
  });

  if (options.hideExistence === true) {
    throw new ApiError('ERR_SPACE_001', 'Requested resource was not found.');
  }
  throw new ApiError('ERR_AUTH_003', 'You do not have permission to access this resource.');
}
