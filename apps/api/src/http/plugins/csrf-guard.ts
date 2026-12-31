import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { AuditLogRepository } from '../../infrastructure/db/repositories/audit-log-repository.js';
import { normalizePathname, recordAuthorizationDenied } from './auth-guard.js';
import { ApiError } from './envelope.js';

const MUTATING_METHODS = new Set(['POST', 'PATCH', 'DELETE', 'PUT']);

export interface CsrfGuardOptions {
  readonly allowedOrigins: readonly string[];
  readonly allowedHosts?: readonly string[] | undefined;
  readonly auditLogRepository: AuditLogRepository;
  readonly auditHmacSecret?: string | undefined;
}

export function normalizeOrigin(
  value: string,
  options: { readonly allowTrailingSlash?: boolean } = {},
): string | null {
  const trimmed = value.trim();
  const candidate =
    options.allowTrailingSlash === true && trimmed.endsWith('/') ? trimmed.slice(0, -1) : trimmed;
  if (candidate.length === 0 || candidate === '*' || candidate.endsWith('/')) {
    return null;
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (parsed.username !== '' || parsed.password !== '') {
      return null;
    }
    if (parsed.pathname !== '/' || parsed.search !== '' || parsed.hash !== '') {
      return null;
    }
    return parsed.origin.toLowerCase();
  } catch {
    return null;
  }
}

export function buildAllowedOriginSet(origins: readonly string[]): ReadonlySet<string> {
  const set = new Set<string>();
  for (const origin of origins) {
    const normalized = normalizeOrigin(origin, { allowTrailingSlash: true });
    if (normalized !== null) {
      set.add(normalized);
    }
  }
  return set;
}

function buildAllowedHostSet(hosts: readonly string[] | undefined): ReadonlySet<string> | null {
  if (hosts === undefined) {
    return null;
  }
  const set = new Set<string>();
  for (const host of hosts) {
    const normalized = host.trim().toLowerCase();
    if (normalized.length > 0 && normalized !== '*') {
      set.add(normalized);
    }
  }
  return set;
}

function isValidCsrfHeaders(
  request: FastifyRequest,
  allowedOrigins: ReadonlySet<string>,
  allowedHosts: ReadonlySet<string> | null,
): boolean {
  const originHeader = request.headers.origin;
  if (typeof originHeader !== 'string') {
    return false;
  }
  const normalizedOrigin = normalizeOrigin(originHeader);
  if (normalizedOrigin === null || !allowedOrigins.has(normalizedOrigin)) {
    return false;
  }

  const hostHeader = request.headers.host;
  if (typeof hostHeader !== 'string') {
    return false;
  }
  const normalizedHost = hostHeader.trim().toLowerCase();
  if (normalizedHost.length === 0) {
    return false;
  }
  return allowedHosts === null || allowedHosts.has(normalizedHost);
}

export function registerCsrfGuard(app: FastifyInstance, options: CsrfGuardOptions): void {
  const allowedOriginSet = buildAllowedOriginSet(options.allowedOrigins);
  const allowedHostSet = buildAllowedHostSet(options.allowedHosts);

  app.addHook('onRequest', async (request: FastifyRequest) => {
    if (request.is404) {
      return;
    }
    if (!MUTATING_METHODS.has(request.method.toUpperCase())) {
      return;
    }
    if (request.routeOptions?.config?.skipCsrf === true) {
      return;
    }

    if (isValidCsrfHeaders(request, allowedOriginSet, allowedHostSet)) {
      return;
    }

    const pathname = normalizePathname(request.url);
    await recordAuthorizationDenied({
      request,
      auditLogRepository: options.auditLogRepository,
      errorCode: 'ERR_AUTH_005',
      entityType: 'route',
      entityRef: pathname,
      auditHmacSecret: options.auditHmacSecret,
    });
    throw new ApiError('ERR_AUTH_005', 'CSRF origin or host verification failed.');
  });
}
