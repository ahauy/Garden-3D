import { createSuccessEnvelopeSchema, ErrorEnvelopeSchema } from '@greenspace/contracts';
import { createSyntheticAccount } from '@greenspace/contracts/test-fixtures';
import { eq } from 'drizzle-orm';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  assertResourceOwner,
  hashSessionToken,
} from '../../src/http/plugins/auth-guard.js';
import { sendSuccess } from '../../src/http/plugins/envelope.js';
import { createAuditPseudonym } from '../../src/infrastructure/audit/index.js';
import {
  auditLogs,
  authSessions,
  createDatabaseClient,
  type DatabaseClient,
  runMigrations,
  users,
} from '../../src/infrastructure/db/index.js';
import { createApiLogger } from '../../src/infrastructure/logging/logger.js';
import {
  createApiServer,
  createDatabaseRepositories,
  type ApiServerInstance,
} from '../../src/server.js';
import { startTestDatabase, type TestDatabaseHandle } from './ephemeral-pg.js';

const TEST_HMAC_SECRET = 'synthetic-l2-integration-hmac-secret-2026!';
const ALLOWED_ORIGIN = 'https://app.greenspace.local';
const ALLOWED_HOST = 'api.greenspace.local';

interface SeededActors {
  readonly playerId: string;
  readonly playerToken: string;
  readonly adminId: string;
  readonly adminToken: string;
  readonly pendingUserId: string;
  readonly pendingToken: string;
  readonly expiredToken: string;
  readonly revokedToken: string;
}

async function seedActors(db: DatabaseClient): Promise<SeededActors> {
  const future = new Date(Date.now() + 3_600_000);
  const past = new Date(Date.now() - 3_600_000);

  const playerAccount = createSyntheticAccount({ suffix: 'player-l2' });
  const adminAccount = createSyntheticAccount({ suffix: 'admin-l2', role: 'admin' });
  const pendingAccount = createSyntheticAccount({
    suffix: 'pending-l2',
    status: 'pending_erasure',
  });

  const [player] = await db
    .insert(users)
    .values({
      email: playerAccount.email,
      displayName: playerAccount.displayName,
      role: playerAccount.role,
      locale: playerAccount.locale,
      status: playerAccount.status,
      ageGateMode: playerAccount.ageGateMode,
    })
    .returning();

  const [admin] = await db
    .insert(users)
    .values({
      email: adminAccount.email,
      displayName: adminAccount.displayName,
      role: adminAccount.role,
      locale: adminAccount.locale,
      status: adminAccount.status,
      ageGateMode: adminAccount.ageGateMode,
    })
    .returning();

  const [pending] = await db
    .insert(users)
    .values({
      email: pendingAccount.email,
      displayName: pendingAccount.displayName,
      role: pendingAccount.role,
      locale: pendingAccount.locale,
      status: pendingAccount.status,
      ageGateMode: pendingAccount.ageGateMode,
      deletionRequestedAt: new Date(),
      purgeAfterAt: new Date(Date.now() + 14 * 86_400_000),
    })
    .returning();

  const playerToken = 'tok-player-active-l2';
  const adminToken = 'tok-admin-active-l2';
  const pendingToken = 'tok-pending-erasure-l2';
  const expiredToken = 'tok-expired-l2';
  const revokedToken = 'tok-revoked-l2';

  await db.insert(authSessions).values([
    { userId: player!.id, sessionTokenHash: hashSessionToken(playerToken), expiresAt: future },
    { userId: admin!.id, sessionTokenHash: hashSessionToken(adminToken), expiresAt: future },
    { userId: pending!.id, sessionTokenHash: hashSessionToken(pendingToken), expiresAt: future },
    { userId: player!.id, sessionTokenHash: hashSessionToken(expiredToken), expiresAt: past },
    { userId: player!.id, sessionTokenHash: hashSessionToken(revokedToken), expiresAt: future },
  ]);

  // Revoke session immediately to verify DB revocation lookup.
  await db
    .delete(authSessions)
    .where(eq(authSessions.sessionTokenHash, hashSessionToken(revokedToken)));

  return {
    playerId: player!.id,
    playerToken,
    adminId: admin!.id,
    adminToken,
    pendingUserId: pending!.id,
    pendingToken,
    expiredToken,
    revokedToken,
  };
}

function mountTestProbeRoutes(
  app: ApiServerInstance,
  auditRepo: ReturnType<typeof createDatabaseRepositories>['auditLogRepository'],
  counters: { postExecutions: number },
): void {
  const payloadSchema = z.object({ name: z.string().min(3) }).strict();

  app.get('/api/v1/spaces', async (request, reply) =>
    sendSuccess(reply, { actorId: request.authUser?.id ?? null }),
  );

  app.get('/api/v1/me', async (request, reply) =>
    sendSuccess(reply, { id: request.authUser?.id, status: request.authUser?.status }),
  );

  app.post(
    '/api/v1/me/erasure-cancel',
    { config: { idempotency: 'optional' } },
    async (_request, reply) => sendSuccess(reply, { cancelled: true }),
  );

  app.get('/api/v1/admin/metrics', async (_request, reply) => sendSuccess(reply, { kpi: 1 }));

  app.post(
    '/api/v1/spaces',
    {
      config: { idempotency: 'required' },
      schema: { body: payloadSchema },
    },
    async (request, reply) => {
      counters.postExecutions += 1;
      const body = request.body as { name: string };
      return sendSuccess(reply, { created: body.name, run: counters.postExecutions }, { statusCode: 201 });
    },
  );

  app.patch('/api/v1/spaces/:ownerId', async (request, reply) => {
    const params = request.params as { ownerId: string };
    await assertResourceOwner(request, auditRepo, params.ownerId, {
      entityType: 'GrowingSpace',
      entityRef: params.ownerId,
      auditHmacSecret: TEST_HMAC_SECRET,
    });
    return sendSuccess(reply, { updated: true });
  });

  app.delete('/api/v1/spaces/:id', async (_request, reply) =>
    sendSuccess(reply, { deleted: true }),
  );
}

describe('L2 Backend Core integration (PostgreSQL 16 + greenspace_app)', () => {
  let dbHandle: TestDatabaseHandle;
  let adminPool: pg.Pool;
  let appPool: pg.Pool;
  let adminDb: DatabaseClient;
  let actors: SeededActors;
  let app: ApiServerInstance;
  const counters = { postExecutions: 0 };

  beforeAll(async () => {
    dbHandle = await startTestDatabase();
    adminPool = new pg.Pool({ connectionString: dbHandle.connectionString });
    await runMigrations(adminPool);

    // Enable LOGIN on non-superuser greenspace_app role for runtime verification.
    await adminPool.query("ALTER ROLE greenspace_app WITH LOGIN PASSWORD 'greenspace_test_pw'");
    const appUrl = new URL(dbHandle.connectionString);
    appUrl.username = 'greenspace_app';
    appUrl.password = 'greenspace_test_pw';
    appPool = new pg.Pool({ connectionString: appUrl.toString() });

    adminDb = createDatabaseClient(adminPool);
    const appDb = createDatabaseClient(appPool);
    actors = await seedActors(adminDb);

    const repositories = createDatabaseRepositories(appPool, appDb);
    app = createApiServer({
      repositories,
      allowedOrigins: [ALLOWED_ORIGIN],
      allowedHosts: [ALLOWED_HOST],
      auditHmacSecret: TEST_HMAC_SECRET,
      logger: createApiLogger({ level: 'silent' }),
    });
    mountTestProbeRoutes(app, repositories.auditLogRepository, counters);
    await app.ready();
  });

  afterAll(async () => {
    await app?.close();
    await appPool?.end();
    await adminPool?.end();
    await dbHandle?.stop();
  });

  it('TC-L2-04: GET /api/v1/health returns 200 canonical envelope when DB reachable and 503 ERR_SYS_001 on probe failure', async () => {
    const okRes = await app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(okRes.statusCode).toBe(200);
    const okJson = okRes.json();
    const healthSchema = createSuccessEnvelopeSchema(z.object({ status: z.literal('ok') }).strict());
    expect(healthSchema.safeParse(okJson).success).toBe(true);
    expect(okRes.headers['x-request-id']).toBe(okJson.meta.request_id);

    const failingApp = createApiServer({
      repositories: {
        healthProbe: { checkDatabase: async () => false },
        authSessionRepository: { findActiveUserByTokenHash: async () => null },
        auditLogRepository: { append: async () => {} },
      },
      allowedOrigins: [ALLOWED_ORIGIN],
      logger: createApiLogger({ level: 'silent' }),
    });
    try {
      const failRes = await failingApp.inject({ method: 'GET', url: '/api/v1/health' });
      expect(failRes.statusCode).toBe(503);
      const parsedErr = ErrorEnvelopeSchema.parse(failRes.json());
      expect(parsedErr.error.code).toBe('ERR_SYS_001');
    } finally {
      await failingApp.close();
    }
  });

  it('TC-L2-05: maps Zod validation errors deterministically to ErrorEnvelopeSchema', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/spaces',
      headers: {
        cookie: `authjs.session-token=${actors.playerToken}`,
        origin: ALLOWED_ORIGIN,
        host: ALLOWED_HOST,
        'idempotency-key': '01941234-5678-7abc-8def-012345678901',
      },
      payload: { name: 'ab' },
    });

    expect(res.statusCode).toBe(422);
    const parsed = ErrorEnvelopeSchema.parse(res.json());
    expect(parsed.error.code).toBe('ERR_SPACE_002');
    expect(parsed.error.details.length).toBeGreaterThan(0);
    expect(parsed.error.request_id).toBeTruthy();
  });

  it('TC-L2-06: rejects missing, expired, and revoked sessions with 401 ERR_AUTH_001', async () => {
    for (const cookie of [
      undefined,
      `authjs.session-token=${actors.expiredToken}`,
      `authjs.session-token=${actors.revokedToken}`,
    ]) {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/spaces',
        headers: cookie ? { cookie } : {},
      });
      expect(res.statusCode).toBe(401);
      expect(ErrorEnvelopeSchema.parse(res.json()).error.code).toBe('ERR_AUTH_001');
    }
  });

  it('TC-L2-07: blocks non-Admin on /api/v1/admin/* and cross-user BOLA with 403 ERR_AUTH_003 + AuditLog', async () => {
    const reqId = 'req-admin-deny-0001';
    const denyRes = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/metrics',
      headers: {
        cookie: `authjs.session-token=${actors.playerToken}`,
        'x-request-id': reqId,
      },
    });
    expect(denyRes.statusCode).toBe(403);
    expect(ErrorEnvelopeSchema.parse(denyRes.json()).error.code).toBe('ERR_AUTH_003');

    const rows = await adminDb
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.correlationId, reqId));
    expect(rows.length).toBe(1);
    expect(rows[0]?.action).toBe('AuthorizationDenied');
    expect(rows[0]?.actorRef).toBe(createAuditPseudonym(actors.playerId, TEST_HMAC_SECRET));
    expect(rows[0]?.actorRef).not.toBe(actors.playerId);

    const adminRes = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/metrics',
      headers: { cookie: `__Secure-authjs.session-token=${actors.adminToken}` },
    });
    expect(adminRes.statusCode).toBe(200);

    const bolaReqId = 'req-bola-deny-0001';
    const bolaRes = await app.inject({
      method: 'PATCH',
      url: `/api/v1/spaces/${actors.adminId}`,
      headers: {
        cookie: `authjs.session-token=${actors.playerToken}`,
        origin: ALLOWED_ORIGIN,
        host: ALLOWED_HOST,
        'x-request-id': bolaReqId,
      },
      payload: {},
    });
    expect(bolaRes.statusCode).toBe(403);
    expect(ErrorEnvelopeSchema.parse(bolaRes.json()).error.code).toBe('ERR_AUTH_003');

    const bolaRows = await adminDb
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.correlationId, bolaReqId));
    expect(bolaRows.length).toBe(1);
    expect(bolaRows[0]?.action).toBe('AuthorizationDenied');
  });

  it('TC-L2-08: locks pending_erasure users out of gameplay (403 ERR_AUTH_004 + AuditLog) while permitting recovery routes', async () => {
    const reqId = 'req-erasure-lock-001';
    const blocked = await app.inject({
      method: 'GET',
      url: '/api/v1/spaces',
      headers: {
        cookie: `authjs.session-token=${actors.pendingToken}`,
        'x-request-id': reqId,
      },
    });
    expect(blocked.statusCode).toBe(403);
    expect(ErrorEnvelopeSchema.parse(blocked.json()).error.code).toBe('ERR_AUTH_004');

    const auditRows = await adminDb
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.correlationId, reqId));
    expect(auditRows.length).toBe(1);
    expect(auditRows[0]?.action).toBe('AuthorizationDenied');

    const meRes = await app.inject({
      method: 'GET',
      url: '/api/v1/me',
      headers: { cookie: `authjs.session-token=${actors.pendingToken}` },
    });
    expect(meRes.statusCode).toBe(200);

    const cancelRes = await app.inject({
      method: 'POST',
      url: '/api/v1/me/erasure-cancel',
      headers: {
        cookie: `authjs.session-token=${actors.pendingToken}`,
        origin: ALLOWED_ORIGIN,
        host: ALLOWED_HOST,
      },
      payload: {},
    });
    expect(cancelRes.statusCode).toBe(200);
  });

  it('TC-L2-09: blocks mismatched Origin on POST/PATCH/DELETE with 403 ERR_AUTH_005 + AuditLog', async () => {
    for (const [idx, method] of (['POST', 'PATCH', 'DELETE'] as const).entries()) {
      const reqId = `req-csrf-deny-000${idx}`;
      const url = method === 'POST' ? '/api/v1/spaces' : `/api/v1/spaces/${actors.playerId}`;
      const res = await app.inject({
        method,
        url,
        headers: {
          cookie: `authjs.session-token=${actors.playerToken}`,
          origin: 'https://evil.attacker.example',
          host: ALLOWED_HOST,
          'x-request-id': reqId,
        },
        ...(method === 'DELETE' ? {} : { payload: { name: 'Valid Garden' } }),
      });

      expect(res.statusCode).toBe(403);
      expect(ErrorEnvelopeSchema.parse(res.json()).error.code).toBe('ERR_AUTH_005');

      const rows = await adminDb
        .select()
        .from(auditLogs)
        .where(eq(auditLogs.correlationId, reqId));
      expect(rows.length).toBe(1);
      expect(rows[0]?.action).toBe('AuthorizationDenied');
    }

    // Disallowed CORS preflight OPTIONS also appends AuthorizationDenied audit log (BR-L2-006).
    const preflightReqId = 'req-cors-preflight-deny-01';
    const preflightRes = await app.inject({
      method: 'OPTIONS',
      url: '/api/v1/spaces',
      headers: {
        origin: 'https://evil.attacker.example',
        host: ALLOWED_HOST,
        'x-request-id': preflightReqId,
      },
    });
    expect(preflightRes.statusCode).toBe(403);
    expect(ErrorEnvelopeSchema.parse(preflightRes.json()).error.code).toBe('ERR_AUTH_005');
    const preflightRows = await adminDb
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.correlationId, preflightReqId));
    expect(preflightRows.length).toBe(1);
    expect(preflightRows[0]?.action).toBe('AuthorizationDenied');
  });

  it('TC-L2-10: replays duplicate POST with identical Idempotency-Key and enforces sliding-window rate limits (429 ERR_RATE_001 + Retry-After)', async () => {
    counters.postExecutions = 0;
    const key = '01941234-5678-7abc-8def-0123456789aa';
    const headers = {
      cookie: `authjs.session-token=${actors.playerToken}`,
      origin: ALLOWED_ORIGIN,
      host: ALLOWED_HOST,
      'idempotency-key': key,
    };

    const first = await app.inject({
      method: 'POST',
      url: '/api/v1/spaces',
      headers,
      payload: { name: 'Balcony Herb Box' },
    });
    const second = await app.inject({
      method: 'POST',
      url: '/api/v1/spaces',
      headers,
      payload: { name: 'Balcony Herb Box' },
    });

    expect(first.statusCode).toBe(201);
    expect(second.statusCode).toBe(201);
    expect(second.headers['idempotency-replayed']).toBe('true');
    expect(second.json()).toEqual(first.json());
    expect(counters.postExecutions).toBe(1);

    // Verify 10 req/min default limit on auth/erasure tier through full server.
    const rateLimitedApp = createApiServer({
      repositories: createDatabaseRepositories(appPool, createDatabaseClient(appPool)),
      allowedOrigins: [ALLOWED_ORIGIN],
      allowedHosts: [ALLOWED_HOST],
      auditHmacSecret: TEST_HMAC_SECRET,
      logger: createApiLogger({ level: 'silent' }),
    });
    rateLimitedApp.post(
      '/api/v1/me/erasure-request',
      { config: { rateLimitTier: 'auth_erasure' } },
      async (_request, reply) => sendSuccess(reply, { accepted: true }),
    );
    await rateLimitedApp.ready();

    try {
      for (let i = 0; i < 10; i += 1) {
        const res = await rateLimitedApp.inject({
          method: 'POST',
          url: '/api/v1/me/erasure-request',
          headers: {
            cookie: `authjs.session-token=${actors.adminToken}`,
            origin: ALLOWED_ORIGIN,
            host: ALLOWED_HOST,
          },
          payload: {},
        });
        expect(res.statusCode).toBe(200);
      }

      const overflow = await rateLimitedApp.inject({
        method: 'POST',
        url: '/api/v1/me/erasure-request',
        headers: {
          cookie: `authjs.session-token=${actors.adminToken}`,
          origin: ALLOWED_ORIGIN,
          host: ALLOWED_HOST,
        },
        payload: {},
      });
      expect(overflow.statusCode).toBe(429);
      expect(Number(overflow.headers['retry-after'])).toBeGreaterThanOrEqual(1);
      expect(ErrorEnvelopeSchema.parse(overflow.json()).error.code).toBe('ERR_RATE_001');
    } finally {
      await rateLimitedApp.close();
    }
  });
});
