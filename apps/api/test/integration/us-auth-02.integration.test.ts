import {
  createSuccessEnvelopeSchema,
  ErrorEnvelopeSchema,
  MeProfileSchema,
} from '@greenspace/contracts';
import {
  createSyntheticAccount,
  createSyntheticCareScenario,
  createSyntheticPlantSpecies,
  createSyntheticSpaceTemplate,
} from '@greenspace/contracts/test-fixtures';
import { eq } from 'drizzle-orm';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAccountErasureService } from '../../src/domain/auth/account-erasure-service.js';
import { hashSessionToken } from '../../src/http/plugins/auth-guard.js';
import { sendSuccess } from '../../src/http/plugins/envelope.js';
import { createAuditPseudonym } from '../../src/infrastructure/audit/hmac.js';
import {
  almanacEntries,
  almanacProgress,
  auditLogs,
  authAccounts,
  authSessions,
  authVerificationTokens,
  careScenarios,
  createDatabaseClient,
  type DatabaseClient,
  diagnosisReports,
  growingSpaces,
  masteryBadges,
  plantInstances,
  plantSpecies,
  runMigrations,
  scenarioAttempts,
  spaceTemplates,
  users,
} from '../../src/infrastructure/db/index.js';
import { createDrizzleAccountErasureRepository } from '../../src/infrastructure/db/repositories/account-erasure-repository.js';
import {
  type ApiServerInstance,
  createApiServer,
  createDatabaseRepositories,
} from '../../src/server.js';
import { startTestDatabase, type TestDatabaseHandle } from './ephemeral-pg.js';

const ALLOWED_ORIGIN = 'https://app.greenspace.local';
const ALLOWED_HOST = 'app.greenspace.local';
const TEST_HMAC_SECRET = 'synthetic-us-auth-02-hmac-secret-2027!';

describe('US-AUTH-02 PG16 integration: profile updates, 14-day erasure recovery & 30-day purge (AC-1..4)', () => {
  let pgHandle: TestDatabaseHandle;
  let adminPool: pg.Pool;
  let adminDb: DatabaseClient;
  let app: ApiServerInstance;
  let clockNow: Date;

  beforeAll(async () => {
    clockNow = new Date('2027-01-02T12:00:00.000Z');
    pgHandle = await startTestDatabase();
    adminPool = new pg.Pool({ connectionString: pgHandle.connectionString, max: 4 });
    await runMigrations(adminPool);
    adminDb = createDatabaseClient(adminPool);

    app = createApiServer({
      repositories: createDatabaseRepositories(adminPool, adminDb),
      allowedOrigins: [ALLOWED_ORIGIN],
      allowedHosts: [ALLOWED_HOST],
      auditHmacSecret: TEST_HMAC_SECRET,
      now: () => clockNow,
      rateLimit: {
        limits: {
          sync: { limit: 200, windowMs: 60_000 },
          auth_erasure: { limit: 200, windowMs: 60_000 },
          public: { limit: 200, windowMs: 60_000 },
        },
      },
    });
    app.get('/api/v1/spaces', async (_req, reply) => sendSuccess(reply, { spaces: [] }));
    await app.ready();
  });

  afterAll(async () => {
    if (app) await app.close();
    if (adminPool) await adminPool.end();
    if (pgHandle) await pgHandle.stop();
  });

  it('AC-1: PATCH /api/v1/me updates only caller display_name and locale while rejecting graphics_quality', async () => {
    const accountA = createSyntheticAccount({ suffix: 'ac1-a' });
    const accountB = createSyntheticAccount({ suffix: 'ac1-b' });
    const [userA] = await adminDb
      .insert(users)
      .values({
        email: accountA.email,
        displayName: 'Original A',
        locale: 'vi-VN',
        ageGateMode: 'self_16_plus',
      })
      .returning();
    const [userB] = await adminDb
      .insert(users)
      .values({
        email: accountB.email,
        displayName: 'Original B',
        locale: 'vi-VN',
        ageGateMode: 'self_16_plus',
      })
      .returning();

    const tokenA = 'raw-token-ac1-a';
    await adminDb.insert(authSessions).values({
      userId: userA!.id,
      sessionTokenHash: hashSessionToken(tokenA),
      expiresAt: new Date(clockNow.getTime() + 3_600_000),
    });

    const rejectedRes = await app.inject({
      method: 'PATCH',
      url: '/api/v1/me',
      headers: {
        cookie: `authjs.session-token=${tokenA}`,
        origin: ALLOWED_ORIGIN,
        host: ALLOWED_HOST,
      },
      payload: { display_name: 'New A', graphics_quality: 'high' },
    });
    expect(rejectedRes.statusCode).toBe(422);

    const okRes = await app.inject({
      method: 'PATCH',
      url: '/api/v1/me',
      headers: {
        cookie: `authjs.session-token=${tokenA}`,
        origin: ALLOWED_ORIGIN,
        host: ALLOWED_HOST,
      },
      payload: { display_name: 'Minh Khôi', locale: 'en-US' },
    });
    expect(okRes.statusCode).toBe(200);
    expect(okRes.headers['cache-control']).toBe('no-store');
    const parsed = createSuccessEnvelopeSchema(MeProfileSchema).parse(okRes.json());
    expect(parsed.data.display_name).toBe('Minh Khôi');
    expect(parsed.data.locale).toBe('en-US');

    const [unchangedB] = await adminDb.select().from(users).where(eq(users.id, userB!.id));
    expect(unchangedB?.displayName).toBe('Original B');
  });

  it('AC-2 & AC-3: erasure-request sets 14d grace, revokes other sessions, blocks gameplay with 403 ERR_AUTH_004, and erasure-cancel restores active', async () => {
    const account = createSyntheticAccount({ suffix: 'ac23' });
    const [user] = await adminDb
      .insert(users)
      .values({
        email: account.email,
        displayName: 'Grace User',
        locale: 'vi-VN',
        ageGateMode: 'self_16_plus',
      })
      .returning();

    const currentToken = 'raw-token-ac23-current';
    const otherToken = 'raw-token-ac23-other';
    await adminDb.insert(authSessions).values([
      {
        userId: user!.id,
        sessionTokenHash: hashSessionToken(currentToken),
        expiresAt: new Date(clockNow.getTime() + 86_400_000),
      },
      {
        userId: user!.id,
        sessionTokenHash: hashSessionToken(otherToken),
        expiresAt: new Date(clockNow.getTime() + 86_400_000),
      },
    ]);

    // Missing Idempotency-Key fails validation
    const missingIdem = await app.inject({
      method: 'POST',
      url: '/api/v1/me/erasure-request',
      headers: {
        cookie: `authjs.session-token=${currentToken}`,
        origin: ALLOWED_ORIGIN,
        host: ALLOWED_HOST,
      },
      payload: {},
    });
    expect(missingIdem.statusCode).toBe(422);

    const idemKeyReq = '01941234-5678-7abc-8def-111111111111';
    const reqRes = await app.inject({
      method: 'POST',
      url: '/api/v1/me/erasure-request',
      headers: {
        cookie: `authjs.session-token=${currentToken}`,
        origin: ALLOWED_ORIGIN,
        host: ALLOWED_HOST,
        'idempotency-key': idemKeyReq,
        'x-request-id': 'req-erasure-start-01',
      },
      payload: {},
    });
    expect(reqRes.statusCode).toBe(200);
    const reqProfile = createSuccessEnvelopeSchema(MeProfileSchema).parse(reqRes.json()).data;
    expect(reqProfile.status).toBe('pending_erasure');
    expect(reqProfile.purge_after_at).toBe('2027-01-16T12:00:00.000Z');

    // Duplicate Idempotency-Key replays cleanly
    const replayRes = await app.inject({
      method: 'POST',
      url: '/api/v1/me/erasure-request',
      headers: {
        cookie: `authjs.session-token=${currentToken}`,
        origin: ALLOWED_ORIGIN,
        host: ALLOWED_HOST,
        'idempotency-key': idemKeyReq,
      },
      payload: {},
    });
    expect(replayRes.statusCode).toBe(200);

    // Other session was revoked -> 401 ERR_AUTH_001
    const otherSessionRes = await app.inject({
      method: 'GET',
      url: '/api/v1/me',
      headers: { cookie: `authjs.session-token=${otherToken}` },
    });
    expect(otherSessionRes.statusCode).toBe(401);

    // Gameplay route locked with 403 ERR_AUTH_004
    const lockedGameplay = await app.inject({
      method: 'GET',
      url: '/api/v1/spaces',
      headers: { cookie: `authjs.session-token=${currentToken}` },
    });
    expect(lockedGameplay.statusCode).toBe(403);
    expect(ErrorEnvelopeSchema.parse(lockedGameplay.json()).error.code).toBe('ERR_AUTH_004');

    // Cancel erasure within 14d window -> restores active
    const cancelRes = await app.inject({
      method: 'POST',
      url: '/api/v1/me/erasure-cancel',
      headers: {
        cookie: `authjs.session-token=${currentToken}`,
        origin: ALLOWED_ORIGIN,
        host: ALLOWED_HOST,
        'idempotency-key': '01941234-5678-7abc-8def-222222222222',
        'x-request-id': 'req-erasure-cancel-01',
      },
      payload: {},
    });
    expect(cancelRes.statusCode).toBe(200);
    const restored = createSuccessEnvelopeSchema(MeProfileSchema).parse(cancelRes.json()).data;
    expect(restored.status).toBe('active');
    expect(restored.deletion_requested_at).toBeNull();
    expect(restored.purge_after_at).toBeNull();

    // Gameplay resumes
    const resumedGameplay = await app.inject({
      method: 'GET',
      url: '/api/v1/spaces',
      headers: { cookie: `authjs.session-token=${currentToken}` },
    });
    expect(resumedGameplay.statusCode).toBe(200);

    // Both HMAC-pseudonymized audit logs recorded with zero PII
    const pseudonym = createAuditPseudonym(user!.id, TEST_HMAC_SECRET);
    const logs = await adminDb
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.entityRef, pseudonym));
    const actions = logs.map((row) => row.action);
    expect(actions).toContain('AccountErasureRequested');
    expect(actions).toContain('AccountErasureCancelled');
    expect(JSON.stringify(logs)).not.toContain(account.email);
  });

  it('AC-4: scheduled purge cascades DELETE FROM users under restricted greenspace_app role while audit_logs survives', async () => {
    const account = createSyntheticAccount({ suffix: 'ac4-purge' });
    const templateFixture = createSyntheticSpaceTemplate({ suffix: 'ac4-purge' });
    const speciesFixture = createSyntheticPlantSpecies({ suffix: 'ac4-purge' });

    const requestedAt = new Date('2027-01-01T00:00:00.000Z');
    const dueAt = new Date('2027-01-15T00:00:00.000Z');
    const purgeRunAt = new Date('2027-01-16T00:00:00.000Z');

    const [user] = await adminDb
      .insert(users)
      .values({
        email: account.email,
        displayName: 'Purge Target',
        locale: 'vi-VN',
        ageGateMode: 'self_16_plus',
        status: 'pending_erasure',
        deletionRequestedAt: requestedAt,
        purgeAfterAt: dueAt,
      })
      .returning();

    const [template] = await adminDb
      .insert(spaceTemplates)
      .values({
        slug: templateFixture.slug,
        environmentType: templateFixture.environmentType,
        maxPlantSlots: templateFixture.maxPlantSlots,
        i18nContent: templateFixture.i18nContent,
        microclimateDefaults: templateFixture.microclimateDefaults,
        status: 'published',
      })
      .returning();
    const [species] = await adminDb
      .insert(plantSpecies)
      .values({
        slug: speciesFixture.slug,
        category: speciesFixture.category,
        i18nContent: speciesFixture.i18nContent,
        careThresholds: speciesFixture.careThresholds,
        status: 'published',
      })
      .returning();
    const [almanacEntry] = await adminDb
      .insert(almanacEntries)
      .values({
        plantSpeciesId: species!.id,
        unlockStage: 'mature',
        i18nContent: { 'vi-VN': { title: 'A' }, 'en-US': { title: 'A' } },
        status: 'published',
      })
      .returning();
    const scenarioFixture = createSyntheticCareScenario({
      suffix: 'ac4-purge',
      allowedSpeciesIds: [species!.id],
    });
    const [scenario] = await adminDb
      .insert(careScenarios)
      .values({
        slug: scenarioFixture.slug,
        spaceTemplateId: template!.id,
        allowedSpeciesIds: [species!.id],
        initialState: {},
        winConditions: {},
        i18nContent: scenarioFixture.i18nContent,
        status: 'published',
      })
      .returning();

    await adminDb.insert(authSessions).values({
      userId: user!.id,
      sessionTokenHash: hashSessionToken('purge-session-token'),
      expiresAt: new Date('2027-02-01T00:00:00.000Z'),
    });
    await adminDb.insert(authAccounts).values({
      userId: user!.id,
      provider: 'google',
      providerAccountId: 'google-sub-purge-ac4',
    });
    await adminDb.insert(authVerificationTokens).values({
      identifier: account.email,
      tokenHash: hashSessionToken('purge-magic-token'),
      expiresAt: new Date('2027-02-01T00:00:00.000Z'),
    });
    const [space] = await adminDb
      .insert(growingSpaces)
      .values({
        userId: user!.id,
        spaceTemplateId: template!.id,
        customName: 'Purge Plot',
        rngState: 42n,
        weatherState: {},
      })
      .returning();
    const [plant] = await adminDb
      .insert(plantInstances)
      .values({
        growingSpaceId: space!.id,
        plantSpeciesId: species!.id,
        growthStage: 'seed',
        healthState: 'stressed',
        soilType: 'loamy',
        vitalityBp: 7000,
        moistureBp: 2000,
        lightBp: 5000,
        nutrientBp: 5000,
        pestBp: 0,
        position3d: { slot: 0 },
      })
      .returning();
    await adminDb.insert(diagnosisReports).values({
      plantInstanceId: plant!.id,
      primaryCause: 'underwater',
      severityPeak: 'stressed',
      outcome: 'open',
      openedSimMinute: 10n,
      factorSnapshot: {},
      i18nGuidance: {},
    });
    await adminDb.insert(almanacProgress).values({
      userId: user!.id,
      almanacEntryId: almanacEntry!.id,
    });
    await adminDb.insert(masteryBadges).values({
      userId: user!.id,
      badgeCode: 'first_harvest',
    });
    await adminDb.insert(scenarioAttempts).values({
      userId: user!.id,
      careScenarioId: scenario!.id,
      growingSpaceId: space!.id,
      status: 'in_progress',
    });

    // Execute purge under non-superuser greenspace_app role where UPDATE/DELETE on audit_logs are revoked
    const roleClient = await adminPool.connect();
    try {
      await roleClient.query('CREATE ROLE greenspace_purge_runner LOGIN PASSWORD \'runner_pass\' IN ROLE greenspace_app');
    } catch {
      // ignore if already exists
    } finally {
      roleClient.release();
    }

    const restrictedUrl = new URL(pgHandle.connectionString);
    restrictedUrl.username = 'greenspace_purge_runner';
    restrictedUrl.password = 'runner_pass';
    const restrictedPool = new pg.Pool({ connectionString: restrictedUrl.toString(), max: 2 });
    try {
      const restrictedDb = createDatabaseClient(restrictedPool);
      const service = createAccountErasureService({
        repository: createDrizzleAccountErasureRepository(restrictedDb),
        auditHmacSecret: TEST_HMAC_SECRET,
      });

      const firstRun = await service.purgeDueAccounts({
        now: purgeRunAt,
        correlationId: 'corr-purge-ac4',
      });
      expect(firstRun.purgedCount).toBe(1);

      // Idempotent second run purges 0
      const secondRun = await service.purgeDueAccounts({
        now: purgeRunAt,
        correlationId: 'corr-purge-ac4-rerun',
      });
      expect(secondRun.purgedCount).toBe(0);
    } finally {
      await restrictedPool.end();
    }

    // Verify full cascade across all user-owned tables
    expect(await adminDb.select().from(users).where(eq(users.id, user!.id))).toHaveLength(0);
    expect(await adminDb.select().from(authSessions).where(eq(authSessions.userId, user!.id))).toHaveLength(0);
    expect(await adminDb.select().from(authAccounts).where(eq(authAccounts.userId, user!.id))).toHaveLength(0);
    expect(
      await adminDb.select().from(authVerificationTokens).where(eq(authVerificationTokens.identifier, account.email)),
    ).toHaveLength(0);
    expect(await adminDb.select().from(growingSpaces).where(eq(growingSpaces.userId, user!.id))).toHaveLength(0);
    expect(await adminDb.select().from(plantInstances).where(eq(plantInstances.growingSpaceId, space!.id))).toHaveLength(0);
    expect(await adminDb.select().from(diagnosisReports).where(eq(diagnosisReports.plantInstanceId, plant!.id))).toHaveLength(0);
    expect(await adminDb.select().from(almanacProgress).where(eq(almanacProgress.userId, user!.id))).toHaveLength(0);
    expect(await adminDb.select().from(masteryBadges).where(eq(masteryBadges.userId, user!.id))).toHaveLength(0);
    expect(await adminDb.select().from(scenarioAttempts).where(eq(scenarioAttempts.userId, user!.id))).toHaveLength(0);

    // Verify FK-free audit_logs retains pseudonymized completion event with zero PII
    const pseudonym = createAuditPseudonym(user!.id, TEST_HMAC_SECRET);
    const purgeAudit = await adminDb
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.correlationId, 'corr-purge-ac4'));
    expect(purgeAudit).toHaveLength(1);
    expect(purgeAudit[0]?.action).toBe('AccountErasurePurged');
    expect(purgeAudit[0]?.entityRef).toBe(pseudonym);
    expect(JSON.stringify(purgeAudit)).not.toContain(account.email);
  });
});
