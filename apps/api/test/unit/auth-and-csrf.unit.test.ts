import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { createAuditPseudonym } from '../../src/infrastructure/audit/hmac.js';
import type {
  AuditLogEntryInput,
  AuditLogRepository,
} from '../../src/infrastructure/db/repositories/audit-log-repository.js';
import type { AuthSessionRepository } from '../../src/infrastructure/db/repositories/auth-session-repository.js';
import {
  assertResourceOwner,
  extractSessionToken,
  hashSessionToken,
  registerAuthEnforcement,
  registerSessionResolver,
} from '../../src/http/plugins/auth-guard.js';
import { registerCsrfGuard } from '../../src/http/plugins/csrf-guard.js';
import { registerEnvelopePlugin, sendSuccess } from '../../src/http/plugins/envelope.js';
import type { AuthenticatedUser } from '../../src/http/types.js';

const TEST_HMAC_SECRET = '0123456789abcdef0123456789abcdef';
const ALLOWED_ORIGIN = 'https://app.greenspace.vn';
const ALLOWED_HOST = 'api.greenspace.vn';

const ACTIVE_PLAYER: AuthenticatedUser = Object.freeze({
  id: '11111111-1111-4111-8111-111111111111',
  role: 'player',
  status: 'active',
  locale: 'vi-VN',
});

const PENDING_PLAYER: AuthenticatedUser = Object.freeze({
  id: '22222222-2222-4222-8222-222222222222',
  role: 'player',
  status: 'pending_erasure',
  locale: 'en-US',
});

const ACTIVE_ADMIN: AuthenticatedUser = Object.freeze({
  id: '33333333-3333-4333-8333-333333333333',
  role: 'admin',
  status: 'active',
  locale: 'en-US',
});

function createStubSessionRepo(
  sessions: Readonly<Record<string, AuthenticatedUser>>,
): AuthSessionRepository {
  return {
    async findActiveUserByTokenHash(tokenHash: string): Promise<AuthenticatedUser | null> {
      return sessions[tokenHash] ?? null;
    },
  };
}

function createMemoryAuditRepo(): {
  readonly repo: AuditLogRepository;
  readonly entries: AuditLogEntryInput[];
} {
  const entries: AuditLogEntryInput[] = [];
  return {
    entries,
    repo: {
      async append(entry: AuditLogEntryInput): Promise<void> {
        entries.push(entry);
      },
    },
  };
}

function createFailingAuditRepo(): AuditLogRepository {
  return {
    async append(): Promise<void> {
      throw new Error('audit_logs insert failed');
    },
  };
}

describe('Session cookie extraction and hashing (L2-T02)', () => {
  it('computes a deterministic lowercase SHA-256 hex digest', () => {
    const hash = hashSessionToken('raw-session-token-abc');
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).toBe(hashSessionToken('raw-session-token-abc'));
    expect(hash).not.toBe(hashSessionToken('raw-session-token-xyz'));
  });

  it('extracts __Secure-authjs.session-token with priority over authjs.session-token', () => {
    expect(extractSessionToken(undefined)).toBeNull();
    expect(extractSessionToken('')).toBeNull();
    expect(extractSessionToken('theme=dark; locale=vi-VN')).toBeNull();
    expect(extractSessionToken('authjs.session-token=plain-tok-1; theme=dark')).toBe('plain-tok-1');
    expect(
      extractSessionToken(
        'authjs.session-token=plain-tok-1; __Secure-authjs.session-token=secure-tok-2',
      ),
    ).toBe('secure-tok-2');
    expect(extractSessionToken('__Secure-authjs.session-token="quoted%2Btok"')).toBe('quoted+tok');
  });
});

describe('registerSessionResolver & registerAuthEnforcement (L2-T02)', () => {
  async function buildAuthApp(options: {
    readonly sessions?: Readonly<Record<string, AuthenticatedUser>>;
    readonly auditRepo: AuditLogRepository;
    readonly now?: () => Date;
    readonly onErrorSpy?: ReturnType<typeof vi.fn>;
  }) {
    const app = Fastify({ logger: false });
    registerEnvelopePlugin(app);
    if (options.onErrorSpy) {
      const spy = options.onErrorSpy;
      app.addHook('onRequest', async (request) => {
        request.log.error = spy;
      });
    }
    registerSessionResolver(app, {
      authSessionRepository: createStubSessionRepo(options.sessions ?? {}),
      now: options.now,
    });
    registerAuthEnforcement(app, {
      auditLogRepository: options.auditRepo,
      auditHmacSecret: TEST_HMAC_SECRET,
    });

    app.get('/api/v1/public', { config: { public: true } }, async (req, reply) =>
      sendSuccess(reply, { user: req.authUser }),
    );
    app.get('/api/v1/spaces', async (req, reply) =>
      sendSuccess(reply, { userId: req.authUser?.id ?? null }),
    );
    app.get('/api/v1/me', async (req, reply) =>
      sendSuccess(reply, { userId: req.authUser?.id ?? null }),
    );
    app.post('/api/v1/me/erasure-cancel', async (req, reply) =>
      sendSuccess(reply, { cancelled: true, userId: req.authUser?.id ?? null }),
    );
    app.post(
      '/api/v1/auth/signout',
      { config: { allowPendingErasure: true } },
      async (_req, reply) => sendSuccess(reply, { signedOut: true }),
    );
    app.get('/api/v1/admin/species', async (_req, reply) => sendSuccess(reply, { items: [] }));
    app.get(
      '/api/v1/moderation/queue',
      { config: { requiredRole: 'admin' } },
      async (_req, reply) => sendSuccess(reply, { ok: true }),
    );

    return app;
  }

  it('allows public routes without throwing 401 and resolves valid cookie into frozen authUser', async () => {
    const token = 'valid-player-token';
    const { repo } = createMemoryAuditRepo();
    const app = await buildAuthApp({
      sessions: { [hashSessionToken(token)]: ACTIVE_PLAYER },
      auditRepo: repo,
    });

    const anonRes = await app.inject({ method: 'GET', url: '/api/v1/public' });
    expect(anonRes.statusCode).toBe(200);
    expect(anonRes.json().data.user).toBeNull();

    const authRes = await app.inject({
      method: 'GET',
      url: '/api/v1/spaces',
      headers: { cookie: `__Secure-authjs.session-token=${token}` },
    });
    expect(authRes.statusCode).toBe(200);
    expect(authRes.json().data.userId).toBe(ACTIVE_PLAYER.id);

    await app.close();
  });

  it('rejects missing or unknown sessions on non-public routes with 401 ERR_AUTH_001', async () => {
    const { repo, entries } = createMemoryAuditRepo();
    const app = await buildAuthApp({ auditRepo: repo });

    const missingRes = await app.inject({ method: 'GET', url: '/api/v1/spaces' });
    expect(missingRes.statusCode).toBe(401);
    expect(missingRes.json().error.code).toBe('ERR_AUTH_001');

    const unknownRes = await app.inject({
      method: 'GET',
      url: '/api/v1/spaces',
      headers: { cookie: 'authjs.session-token=revoked-or-expired' },
    });
    expect(unknownRes.statusCode).toBe(401);
    expect(unknownRes.json().error.code).toBe('ERR_AUTH_001');
    expect(entries).toHaveLength(0);

    const notFoundRes = await app.inject({ method: 'GET', url: '/api/v1/does-not-exist' });
    expect(notFoundRes.statusCode).toBe(404);
    expect(notFoundRes.json().error.code).toBe('ERR_SPACE_001');

    await app.close();
  });

  it('blocks pending_erasure users with 403 ERR_AUTH_004 + AuditLog except recovery/allowlisted routes', async () => {
    const token = 'pending-player-token';
    const { repo, entries } = createMemoryAuditRepo();
    const app = await buildAuthApp({
      sessions: { [hashSessionToken(token)]: PENDING_PLAYER },
      auditRepo: repo,
    });
    const cookie = `authjs.session-token=${token}`;

    const blockedRes = await app.inject({
      method: 'GET',
      url: '/api/v1/spaces',
      headers: { cookie },
    });
    expect(blockedRes.statusCode).toBe(403);
    expect(blockedRes.json().error.code).toBe('ERR_AUTH_004');
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      actorRef: createAuditPseudonym(PENDING_PLAYER.id, TEST_HMAC_SECRET),
      actorRole: 'player',
      action: 'AuthorizationDenied',
      maskedDiff: {
        route: '/api/v1/spaces',
        method: 'GET',
        error_code: 'ERR_AUTH_004',
      },
    });

    const meRes = await app.inject({ method: 'GET', url: '/api/v1/me', headers: { cookie } });
    expect(meRes.statusCode).toBe(200);

    const cancelRes = await app.inject({
      method: 'POST',
      url: '/api/v1/me/erasure-cancel',
      headers: { cookie },
    });
    expect(cancelRes.statusCode).toBe(200);

    const signoutRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/signout',
      headers: { cookie },
    });
    expect(signoutRes.statusCode).toBe(200);

    await app.close();
  });

  it('enforces admin RBAC on /api/v1/admin* and config.requiredRole=admin with 403 ERR_AUTH_003 + AuditLog', async () => {
    const playerToken = 'player-tok';
    const adminToken = 'admin-tok';
    const { repo, entries } = createMemoryAuditRepo();
    const app = await buildAuthApp({
      sessions: {
        [hashSessionToken(playerToken)]: ACTIVE_PLAYER,
        [hashSessionToken(adminToken)]: ACTIVE_ADMIN,
      },
      auditRepo: repo,
    });

    const adminPathRes = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/species',
      headers: { cookie: `authjs.session-token=${playerToken}` },
    });
    expect(adminPathRes.statusCode).toBe(403);
    expect(adminPathRes.json().error.code).toBe('ERR_AUTH_003');

    const configRoleRes = await app.inject({
      method: 'GET',
      url: '/api/v1/moderation/queue',
      headers: { cookie: `authjs.session-token=${playerToken}` },
    });
    expect(configRoleRes.statusCode).toBe(403);
    expect(configRoleRes.json().error.code).toBe('ERR_AUTH_003');

    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      actorRef: createAuditPseudonym(ACTIVE_PLAYER.id, TEST_HMAC_SECRET),
      actorRole: 'player',
      action: 'AuthorizationDenied',
      maskedDiff: {
        route: '/api/v1/admin/species',
        method: 'GET',
        error_code: 'ERR_AUTH_003',
      },
    });

    const okAdminRes = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/species',
      headers: { cookie: `authjs.session-token=${adminToken}` },
    });
    expect(okAdminRes.statusCode).toBe(200);

    await app.close();
  });

  it('fails closed with 403 and logs via request.log.error when audit append throws', async () => {
    const playerToken = 'player-audit-fail';
    const errorSpy = vi.fn();
    const app = await buildAuthApp({
      sessions: { [hashSessionToken(playerToken)]: ACTIVE_PLAYER },
      auditRepo: createFailingAuditRepo(),
      onErrorSpy: errorSpy,
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/species',
      headers: { cookie: `authjs.session-token=${playerToken}` },
    });
    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe('ERR_AUTH_003');
    expect(errorSpy).toHaveBeenCalledTimes(1);

    await app.close();
  });
});

describe('assertResourceOwner (BOLA helper, L2-T02)', () => {
  it('permits resource owner, rejects cross-user with 403 or 404 hideExistence, and fails closed on audit failure', async () => {
    const { repo, entries } = createMemoryAuditRepo();
    const app = Fastify({ logger: false });
    registerEnvelopePlugin(app);
    registerSessionResolver(app, {
      authSessionRepository: createStubSessionRepo({
        [hashSessionToken('p-tok')]: ACTIVE_PLAYER,
        [hashSessionToken('a-tok')]: ACTIVE_ADMIN,
      }),
    });

    app.get('/api/v1/spaces/:ownerId', async (req, reply) => {
      const params = req.params as { ownerId: string };
      await assertResourceOwner(req, repo, params.ownerId, {
        entityType: 'GrowingSpace',
        entityRef: 'space-1',
        auditHmacSecret: TEST_HMAC_SECRET,
      });
      return sendSuccess(reply, { ok: true });
    });

    app.get('/api/v1/hidden/:ownerId', async (req, reply) => {
      const params = req.params as { ownerId: string };
      await assertResourceOwner(req, repo, params.ownerId, {
        hideExistence: true,
        allowAdmin: true,
        auditHmacSecret: TEST_HMAC_SECRET,
      });
      return sendSuccess(reply, { ok: true });
    });

    const errorSpy = vi.fn();
    app.get('/api/v1/audit-fail/:ownerId', async (req, reply) => {
      req.log.error = errorSpy;
      const params = req.params as { ownerId: string };
      await assertResourceOwner(req, createFailingAuditRepo(), params.ownerId, {
        auditHmacSecret: TEST_HMAC_SECRET,
      });
      return sendSuccess(reply, { ok: true });
    });

    const ownRes = await app.inject({
      method: 'GET',
      url: `/api/v1/spaces/${ACTIVE_PLAYER.id}`,
      headers: { cookie: 'authjs.session-token=p-tok' },
    });
    expect(ownRes.statusCode).toBe(200);

    const crossRes = await app.inject({
      method: 'GET',
      url: `/api/v1/spaces/${PENDING_PLAYER.id}`,
      headers: { cookie: 'authjs.session-token=p-tok' },
    });
    expect(crossRes.statusCode).toBe(403);
    expect(crossRes.json().error.code).toBe('ERR_AUTH_003');
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      actorRef: createAuditPseudonym(ACTIVE_PLAYER.id, TEST_HMAC_SECRET),
      entityType: 'GrowingSpace',
      entityRef: 'space-1',
      action: 'AuthorizationDenied',
    });

    const hiddenRes = await app.inject({
      method: 'GET',
      url: `/api/v1/hidden/${PENDING_PLAYER.id}`,
      headers: { cookie: 'authjs.session-token=p-tok' },
    });
    expect(hiddenRes.statusCode).toBe(404);
    expect(hiddenRes.json().error.code).toBe('ERR_SPACE_001');

    const adminRes = await app.inject({
      method: 'GET',
      url: `/api/v1/hidden/${PENDING_PLAYER.id}`,
      headers: { cookie: 'authjs.session-token=a-tok' },
    });
    expect(adminRes.statusCode).toBe(200);

    const failClosedRes = await app.inject({
      method: 'GET',
      url: `/api/v1/audit-fail/${PENDING_PLAYER.id}`,
      headers: { cookie: 'authjs.session-token=p-tok' },
    });
    expect(failClosedRes.statusCode).toBe(403);
    expect(failClosedRes.json().error.code).toBe('ERR_AUTH_003');
    expect(errorSpy).toHaveBeenCalledTimes(1);

    await app.close();
  });
});

describe('registerCsrfGuard (L2-T02)', () => {
  async function buildCsrfApp(options: {
    readonly auditRepo: AuditLogRepository;
    readonly allowedHosts?: readonly string[];
    readonly sessions?: Readonly<Record<string, AuthenticatedUser>>;
    readonly onErrorSpy?: ReturnType<typeof vi.fn>;
  }) {
    const app = Fastify({ logger: false });
    registerEnvelopePlugin(app);
    if (options.onErrorSpy) {
      const spy = options.onErrorSpy;
      app.addHook('onRequest', async (request) => {
        request.log.error = spy;
      });
    }
    registerSessionResolver(app, {
      authSessionRepository: createStubSessionRepo(options.sessions ?? {}),
    });
    registerCsrfGuard(app, {
      allowedOrigins: [ALLOWED_ORIGIN],
      allowedHosts: options.allowedHosts,
      auditLogRepository: options.auditRepo,
      auditHmacSecret: TEST_HMAC_SECRET,
    });

    app.get('/api/v1/spaces', async (_req, reply) => sendSuccess(reply, { ok: true }));
    app.post('/api/v1/spaces', async (_req, reply) => sendSuccess(reply, { created: true }));
    app.patch('/api/v1/spaces/1', async (_req, reply) => sendSuccess(reply, { patched: true }));
    app.delete('/api/v1/spaces/1', async (_req, reply) => sendSuccess(reply, { deleted: true }));
    app.put('/api/v1/spaces/1', async (_req, reply) => sendSuccess(reply, { replaced: true }));
    app.post('/api/v1/webhook', { config: { skipCsrf: true } }, async (_req, reply) =>
      sendSuccess(reply, { skipped: true }),
    );

    return app;
  }

  it('allows safe GET requests and valid Origin/Host mutating requests, and respects skipCsrf', async () => {
    const { repo, entries } = createMemoryAuditRepo();
    const app = await buildCsrfApp({ auditRepo: repo, allowedHosts: [ALLOWED_HOST] });

    const getRes = await app.inject({ method: 'GET', url: '/api/v1/spaces' });
    expect(getRes.statusCode).toBe(200);

    for (const [method, url] of [
      ['POST', '/api/v1/spaces'],
      ['PATCH', '/api/v1/spaces/1'],
      ['DELETE', '/api/v1/spaces/1'],
      ['PUT', '/api/v1/spaces/1'],
    ] as const) {
      const res = await app.inject({
        method,
        url,
        headers: { origin: ALLOWED_ORIGIN, host: ALLOWED_HOST },
      });
      expect(res.statusCode).toBe(200);
    }

    const skipRes = await app.inject({ method: 'POST', url: '/api/v1/webhook' });
    expect(skipRes.statusCode).toBe(200);
    expect(entries).toHaveLength(0);

    await app.close();
  });

  it('rejects missing/mismatched Origin or Host with 403 ERR_AUTH_005 + AuthorizationDenied audit log', async () => {
    const token = 'csrf-user-token';
    const { repo, entries } = createMemoryAuditRepo();
    const app = await buildCsrfApp({
      auditRepo: repo,
      allowedHosts: [ALLOWED_HOST],
      sessions: { [hashSessionToken(token)]: ACTIVE_PLAYER },
    });

    const missingOrigin = await app.inject({
      method: 'POST',
      url: '/api/v1/spaces',
      headers: { host: ALLOWED_HOST },
    });
    expect(missingOrigin.statusCode).toBe(403);
    expect(missingOrigin.json().error.code).toBe('ERR_AUTH_005');

    const evilOrigin = await app.inject({
      method: 'PATCH',
      url: '/api/v1/spaces/1',
      headers: {
        origin: 'https://evil.example',
        host: ALLOWED_HOST,
        cookie: `authjs.session-token=${token}`,
      },
    });
    expect(evilOrigin.statusCode).toBe(403);
    expect(evilOrigin.json().error.code).toBe('ERR_AUTH_005');

    const evilHost = await app.inject({
      method: 'DELETE',
      url: '/api/v1/spaces/1',
      headers: { origin: ALLOWED_ORIGIN, host: 'evil.example' },
    });
    expect(evilHost.statusCode).toBe(403);
    expect(evilHost.json().error.code).toBe('ERR_AUTH_005');

    expect(entries).toHaveLength(3);
    expect(entries[0]).toMatchObject({
      actorRef: 'anon',
      actorRole: 'player',
      action: 'AuthorizationDenied',
      maskedDiff: { route: '/api/v1/spaces', method: 'POST', error_code: 'ERR_AUTH_005' },
    });
    expect(entries[1]).toMatchObject({
      actorRef: createAuditPseudonym(ACTIVE_PLAYER.id, TEST_HMAC_SECRET),
      actorRole: 'player',
      action: 'AuthorizationDenied',
      maskedDiff: { route: '/api/v1/spaces/1', method: 'PATCH', error_code: 'ERR_AUTH_005' },
    });
    expect(entries[2]).toMatchObject({
      actorRef: 'anon',
      actorRole: 'player',
      action: 'AuthorizationDenied',
      maskedDiff: { route: '/api/v1/spaces/1', method: 'DELETE', error_code: 'ERR_AUTH_005' },
    });

    await app.close();
  });

  it('fails closed with 403 ERR_AUTH_005 and logs via request.log.error when audit append fails', async () => {
    const errorSpy = vi.fn();
    const app = await buildCsrfApp({
      auditRepo: createFailingAuditRepo(),
      allowedHosts: [ALLOWED_HOST],
      onErrorSpy: errorSpy,
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/spaces',
      headers: { origin: 'https://evil.example', host: ALLOWED_HOST },
    });
    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe('ERR_AUTH_005');
    expect(errorSpy).toHaveBeenCalledTimes(1);

    await app.close();
  });
});
