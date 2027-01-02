import {
  createSyntheticAccount,
  createSyntheticCareScenario,
  createSyntheticPlantSpecies,
  createSyntheticSpaceTemplate,
} from '@greenspace/contracts/test-fixtures';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAuditPseudonym } from '../../src/infrastructure/audit/index.js';
import {
  almanacEntries,
  almanacProgress,
  auditLogs,
  authSessions,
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
import { startTestDatabase, type TestDatabaseHandle } from './ephemeral-pg.js';

const SYNTHETIC_HMAC_SECRET = 'synthetic-integration-hmac-secret-key-2026!';
const EXPECTED_TABLES = [
  'almanac_entries',
  'almanac_progress',
  'audit_logs',
  'auth_sessions',
  'care_scenarios',
  'diagnosis_reports',
  'growing_spaces',
  'mastery_badges',
  'plant_instances',
  'plant_species',
  'scenario_attempts',
  'space_templates',
  'users',
] as const;

async function expectPgErrorCode(
  promise: Promise<unknown>,
  expectedCode: string | readonly string[],
): Promise<void> {
  let caught: unknown;
  try {
    await promise;
  } catch (err) {
    caught = err;
  }
  expect(caught).toBeDefined();
  const pgErr = caught as { code?: string; cause?: { code?: string } };
  const actual = pgErr.code ?? pgErr.cause?.code ?? '';
  const allowed = typeof expectedCode === 'string' ? [expectedCode] : expectedCode;
  expect(allowed).toContain(actual);
}

async function seedSpaceAndSpecies(db: DatabaseClient, suffix: string) {
  const account = createSyntheticAccount({ suffix });
  const templateFixture = createSyntheticSpaceTemplate({
    suffix,
    environmentType: 'mini_rooftop',
    maxPlantSlots: 8,
  });
  const speciesFixture = createSyntheticPlantSpecies({ suffix });

  const [user] = await db
    .insert(users)
    .values({
      email: account.email,
      displayName: account.displayName,
      role: account.role,
      locale: account.locale,
      ageGateMode: account.ageGateMode,
      status: account.status,
    })
    .returning();
  const [template] = await db
    .insert(spaceTemplates)
    .values({
      slug: templateFixture.slug,
      environmentType: templateFixture.environmentType,
      maxPlantSlots: templateFixture.maxPlantSlots,
      i18nContent: templateFixture.i18nContent,
      microclimateDefaults: templateFixture.microclimateDefaults,
      status: templateFixture.status,
    })
    .returning();
  const [species] = await db
    .insert(plantSpecies)
    .values({
      slug: speciesFixture.slug,
      category: speciesFixture.category,
      i18nContent: speciesFixture.i18nContent,
      careThresholds: speciesFixture.careThresholds,
      status: speciesFixture.status,
    })
    .returning();
  return { user: user!, template: template!, species: species! };
}

async function seedFullUserGraph(db: DatabaseClient) {
  const { user, template, species } = await seedSpaceAndSpecies(db, 'tc06');
  await db.insert(authSessions).values({
    userId: user.id,
    sessionTokenHash: 'sha256-session-hash-tc06',
    expiresAt: new Date('2027-01-15T00:00:00Z'),
  });
  const [space] = await db
    .insert(growingSpaces)
    .values({
      userId: user.id,
      spaceTemplateId: template.id,
      customName: 'Scenario Plot',
      mode: 'scenario',
      rngState: 999n,
      weatherState: {},
    })
    .returning();
  const [plant] = await db
    .insert(plantInstances)
    .values({
      growingSpaceId: space!.id,
      plantSpeciesId: species.id,
      growthStage: 'vegetative',
      healthState: 'stressed',
      soilType: 'loamy',
      vitalityBp: 6500,
      moistureBp: 2000,
      lightBp: 7000,
      nutrientBp: 6000,
      pestBp: 500,
      position3d: { slot: 2 },
    })
    .returning();
  await db.insert(diagnosisReports).values({
    plantInstanceId: plant!.id,
    primaryCause: 'underwater',
    severityPeak: 'stressed',
    outcome: 'open',
    openedSimMinute: 150n,
    factorSnapshot: {},
    i18nGuidance: {},
  });
  const [entry] = await db
    .insert(almanacEntries)
    .values({ plantSpeciesId: species.id, unlockStage: 'mature', i18nContent: {} })
    .returning();
  await db.insert(almanacProgress).values({ userId: user.id, almanacEntryId: entry!.id });
  await db.insert(masteryBadges).values({ userId: user.id, badgeCode: 'RESCUE_SPROUT' });
  const scenarioFixture = createSyntheticCareScenario({
    suffix: 'tc06',
    spaceTemplateId: template.id,
    allowedSpeciesIds: [species.id],
  });
  const [scenario] = await db
    .insert(careScenarios)
    .values({
      slug: scenarioFixture.slug,
      spaceTemplateId: template.id,
      allowedSpeciesIds: scenarioFixture.allowedSpeciesIds,
      initialState: scenarioFixture.initialState,
      winConditions: scenarioFixture.winConditions,
      i18nContent: scenarioFixture.i18nContent,
      status: scenarioFixture.status,
    })
    .returning();
  await db.insert(scenarioAttempts).values({
    userId: user.id,
    careScenarioId: scenario!.id,
    growingSpaceId: space!.id,
    status: 'in_progress',
  });
  return { user, plant: plant! };
}

async function verifyAuditRolePermissions(
  client: pg.PoolClient,
  userId: string,
  userPseudonym: string,
): Promise<void> {
  await client.query('BEGIN');
  await client.query('SET LOCAL ROLE greenspace_app');
  const inserted = await client.query<{ actor_ref: string }>(
    `INSERT INTO audit_logs (actor_ref, actor_role, entity_type, entity_ref, action, masked_diff, correlation_id)
     VALUES ($1, 'player', 'User', $2, 'AccountErasureRequested', '{}'::jsonb, 'corr-tc06-1')
     RETURNING actor_ref`,
    [userPseudonym, userPseudonym],
  );
  expect(inserted.rows[0]?.actor_ref).toBe(userPseudonym);
  const selected = await client.query('SELECT id FROM audit_logs WHERE correlation_id = $1', [
    'corr-tc06-1',
  ]);
  expect(selected.rowCount).toBe(1);
  await client.query('COMMIT');

  for (const sqlText of [
    `UPDATE audit_logs SET action = 'tampered' WHERE correlation_id = 'corr-tc06-1'`,
    `DELETE FROM audit_logs WHERE correlation_id = 'corr-tc06-1'`,
    `TRUNCATE TABLE audit_logs`,
  ]) {
    await client.query('BEGIN');
    await client.query('SET LOCAL ROLE greenspace_app');
    await expectPgErrorCode(client.query(sqlText), '42501');
    await client.query('ROLLBACK');
  }

  await client.query('BEGIN');
  await client.query('SET LOCAL ROLE greenspace_app');
  const deleted = await client.query('DELETE FROM users WHERE id = $1', [userId]);
  expect(deleted.rowCount).toBe(1);
  const surviving = await client.query<{ entity_ref: string }>(
    'SELECT entity_ref FROM audit_logs WHERE correlation_id = $1',
    ['corr-tc06-1'],
  );
  expect(surviving.rows[0]?.entity_ref).toBe(userPseudonym);
  await client.query('COMMIT');
}

describe('L1 Data Core PostgreSQL 16+ schema & audit immutability integration', () => {
  let pgHandle: TestDatabaseHandle;
  let pool: pg.Pool;

  beforeAll(async () => {
    pgHandle = await startTestDatabase();
    pool = new pg.Pool({ connectionString: pgHandle.connectionString, max: 4 });
    await runMigrations(pool);
  });

  afterAll(async () => {
    if (pool) await pool.end();
    if (pgHandle) await pgHandle.stop();
  });

  it('TC-L1-03: creates all 13 tables, preserves 64-bit bigint, and enforces 0..10000 & range CHECKs', async () => {
    const db = createDatabaseClient(pool);
    const tableRes = await pool.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`,
    );
    const tableNames = tableRes.rows.map((r) => r.table_name);
    for (const expected of EXPECTED_TABLES) {
      expect(tableNames).toContain(expected);
    }

    const { user, template, species } = await seedSpaceAndSpecies(db, 'tc03');
    const largeRng = 9_007_199_254_740_993n;
    const [space] = await db
      .insert(growingSpaces)
      .values({
        userId: user.id,
        spaceTemplateId: template.id,
        customName: 'Rooftop',
        simClockMinutes: 120n,
        rngState: largeRng,
        weatherState: {},
      })
      .returning();
    expect(space!.rngState).toBe(largeRng);

    const basePlant = {
      growingSpaceId: space!.id,
      plantSpeciesId: species.id,
      growthStage: 'seed' as const,
      healthState: 'healthy' as const,
      soilType: 'loamy',
      vitalityBp: 5000,
      moistureBp: 5000,
      lightBp: 5000,
      nutrientBp: 5000,
      pestBp: 0,
      position3d: { slot: 0 },
    };
    await expectPgErrorCode(
      db.insert(plantInstances).values({ ...basePlant, vitalityBp: 10_001 }),
      '23514',
    );
    await expectPgErrorCode(
      db.insert(plantInstances).values({ ...basePlant, moistureBp: -1 }),
      '23514',
    );
    await expectPgErrorCode(
      db.insert(spaceTemplates).values({
        slug: 'bad-slots-tc03',
        environmentType: 'balcony',
        maxPlantSlots: 17,
        i18nContent: {},
        microclimateDefaults: {},
      }),
      '23514',
    );
    await expectPgErrorCode(
      db.insert(growingSpaces).values({
        userId: user.id,
        spaceTemplateId: template.id,
        customName: 'Bad Version',
        rngState: 1n,
        weatherState: {},
        version: 0,
      }),
      '23514',
    );
    await expectPgErrorCode(
      db.insert(users).values({
        email: 'UpperCase@example.test',
        displayName: 'Upper',
        ageGateMode: 'self_16_plus',
      }),
      '23514',
    );
  });

  it('TC-L1-04: allows multiple space_templates per environment_type and enforces slug/reward uniqueness', async () => {
    const db = createDatabaseClient(pool);
    const inserted = await db
      .insert(spaceTemplates)
      .values([
        {
          slug: 'balcony-a-tc04',
          environmentType: 'balcony',
          maxPlantSlots: 4,
          i18nContent: {},
          microclimateDefaults: {},
        },
        {
          slug: 'balcony-b-tc04',
          environmentType: 'balcony',
          maxPlantSlots: 8,
          i18nContent: {},
          microclimateDefaults: {},
        },
      ])
      .returning();
    expect(inserted).toHaveLength(2);

    await expectPgErrorCode(
      db.insert(spaceTemplates).values({
        slug: 'balcony-a-tc04',
        environmentType: 'greenhouse',
        maxPlantSlots: 6,
        i18nContent: {},
        microclimateDefaults: {},
      }),
      '23505',
    );

    const { user, species } = await seedSpaceAndSpecies(db, 'tc04');
    const [entry] = await db
      .insert(almanacEntries)
      .values({ plantSpeciesId: species.id, unlockStage: 'mature', i18nContent: {} })
      .returning();
    await db.insert(almanacProgress).values({ userId: user.id, almanacEntryId: entry!.id });
    await expectPgErrorCode(
      db.insert(almanacProgress).values({ userId: user.id, almanacEntryId: entry!.id }),
      '23505',
    );
    await db.insert(masteryBadges).values({ userId: user.id, badgeCode: 'FIRST_HARVEST' });
    await expectPgErrorCode(
      db.insert(masteryBadges).values({ userId: user.id, badgeCode: 'FIRST_HARVEST' }),
      '23505',
    );
  });

  it('TC-L1-05: enforces <16 guardian_consent_at, non-empty allowed_species_ids, and catalog ON DELETE RESTRICT', async () => {
    const db = createDatabaseClient(pool);
    await expectPgErrorCode(
      db.insert(users).values({
        email: 'missing-consent@example.test',
        displayName: 'Sprout',
        ageGateMode: 'guardian_consented',
        guardianConsentAt: null,
      }),
      '23514',
    );

    const { user, template, species } = await seedSpaceAndSpecies(db, 'tc05');
    await expectPgErrorCode(
      db.insert(careScenarios).values({
        slug: 'empty-species-tc05',
        spaceTemplateId: template.id,
        allowedSpeciesIds: [],
        initialState: {},
        winConditions: {},
        i18nContent: {},
      }),
      '23514',
    );

    const [space] = await db
      .insert(growingSpaces)
      .values({
        userId: user.id,
        spaceTemplateId: template.id,
        customName: 'Space TC05',
        rngState: 42n,
        weatherState: {},
      })
      .returning();
    await db.insert(plantInstances).values({
      growingSpaceId: space!.id,
      plantSpeciesId: species.id,
      growthStage: 'sprout',
      healthState: 'healthy',
      soilType: 'sandy',
      vitalityBp: 9000,
      moistureBp: 4000,
      lightBp: 8000,
      nutrientBp: 5000,
      pestBp: 0,
      position3d: { slot: 1 },
    });

    await expectPgErrorCode(
      pool.query('DELETE FROM plant_species WHERE id = $1', [species.id]),
      ['23001', '23503'],
    );
    await expectPgErrorCode(
      pool.query('DELETE FROM space_templates WHERE id = $1', [template.id]),
      ['23001', '23503'],
    );
  });

  it('TC-L1-06: enforces greenspace_app append-only audit_logs (42501) and FK-free user hard-delete cascade', async () => {
    const db = createDatabaseClient(pool);
    const { user, plant } = await seedFullUserGraph(db);
    const pseudonym = createAuditPseudonym(user.id, SYNTHETIC_HMAC_SECRET);

    const client = await pool.connect();
    try {
      await verifyAuditRolePermissions(client, user.id, pseudonym);
    } finally {
      client.release();
    }

    for (const [queryText, param] of [
      ['SELECT count(*)::int AS c FROM auth_sessions WHERE user_id = $1', user.id],
      ['SELECT count(*)::int AS c FROM growing_spaces WHERE user_id = $1', user.id],
      ['SELECT count(*)::int AS c FROM plant_instances WHERE id = $1', plant.id],
      ['SELECT count(*)::int AS c FROM diagnosis_reports WHERE plant_instance_id = $1', plant.id],
      ['SELECT count(*)::int AS c FROM almanac_progress WHERE user_id = $1', user.id],
      ['SELECT count(*)::int AS c FROM mastery_badges WHERE user_id = $1', user.id],
      ['SELECT count(*)::int AS c FROM scenario_attempts WHERE user_id = $1', user.id],
    ] as const) {
      const res = await pool.query<{ c: number }>(queryText, [param]);
      expect(res.rows[0]?.c).toBe(0);
    }
    expect(auditLogs).toBeDefined();
  });
});
