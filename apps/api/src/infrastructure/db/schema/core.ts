import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import {
  ageGateModeEnum,
  catalogStatusEnum,
  diagnosisCauseEnum,
  diagnosisOutcomeEnum,
  diagnosisSeverityEnum,
  growthStageEnum,
  healthStateEnum,
  localeCodeEnum,
  plantCategoryEnum,
  scenarioAttemptStatusEnum,
  spaceEnvironmentTypeEnum,
  spaceModeEnum,
  spaceStatusEnum,
  userRoleEnum,
  userStatusEnum,
} from './enums';

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: varchar('email', { length: 254 }).notNull().unique(),
    displayName: varchar('display_name', { length: 64 }).notNull(),
    role: userRoleEnum('role').notNull().default('player'),
    locale: localeCodeEnum('locale').notNull().default('vi-VN'),
    ageGateMode: ageGateModeEnum('age_gate_mode').notNull(),
    guardianConsentAt: timestamp('guardian_consent_at', { withTimezone: true }),
    status: userStatusEnum('status').notNull().default('active'),
    deletionRequestedAt: timestamp('deletion_requested_at', { withTimezone: true }),
    purgeAfterAt: timestamp('purge_after_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('users_email_lowercase_chk', sql`${table.email} = lower(${table.email})`),
    check(
      'users_guardian_consent_chk',
      sql`${table.ageGateMode} = 'self_16_plus' OR ${table.guardianConsentAt} IS NOT NULL`,
    ),
  ],
);

export const authSessions = pgTable(
  'auth_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    sessionTokenHash: text('session_token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('auth_sessions_user_id_idx').on(table.userId)],
);

export const authAccounts = pgTable(
  'auth_accounts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    provider: varchar('provider', { length: 64 }).notNull(),
    providerAccountId: varchar('provider_account_id', { length: 255 }).notNull(),
    type: varchar('type', { length: 32 }).notNull().default('oauth'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique('auth_accounts_provider_account_uk').on(table.provider, table.providerAccountId),
    index('auth_accounts_user_id_idx').on(table.userId),
  ],
);

export const authVerificationTokens = pgTable(
  'auth_verification_tokens',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    identifier: varchar('identifier', { length: 254 }).notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    ageGateMode: ageGateModeEnum('age_gate_mode'),
    guardianConsentAccepted: boolean('guardian_consent_accepted').notNull().default(false),
    displayName: varchar('display_name', { length: 64 }),
    locale: localeCodeEnum('locale').notNull().default('vi-VN'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('auth_verification_tokens_identifier_idx').on(table.identifier)],
);

export const spaceTemplates = pgTable(
  'space_templates',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: varchar('slug', { length: 128 }).notNull().unique(),
    environmentType: spaceEnvironmentTypeEnum('environment_type').notNull(),
    maxPlantSlots: integer('max_plant_slots').notNull(),
    i18nContent: jsonb('i18n_content').notNull(),
    microclimateDefaults: jsonb('microclimate_defaults').notNull(),
    status: catalogStatusEnum('status').notNull().default('draft'),
  },
  (table) => [
    check(
      'space_templates_max_plant_slots_chk',
      sql`${table.maxPlantSlots} >= 1 AND ${table.maxPlantSlots} <= 16`,
    ),
  ],
);

export const growingSpaces = pgTable(
  'growing_spaces',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    spaceTemplateId: uuid('space_template_id')
      .notNull()
      .references(() => spaceTemplates.id, { onDelete: 'restrict' }),
    customName: varchar('custom_name', { length: 120 }).notNull(),
    mode: spaceModeEnum('mode').notNull().default('sandbox'),
    status: spaceStatusEnum('status').notNull().default('active'),
    simClockMinutes: bigint('sim_clock_minutes', { mode: 'bigint' }).notNull().default(sql`0`),
    rngState: bigint('rng_state', { mode: 'bigint' }).notNull(),
    weatherState: jsonb('weather_state').notNull(),
    version: integer('version').notNull().default(1),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('growing_spaces_user_status_idx').on(table.userId, table.status),
    check('growing_spaces_sim_clock_nonneg_chk', sql`${table.simClockMinutes} >= 0`),
    check('growing_spaces_version_pos_chk', sql`${table.version} >= 1`),
  ],
);

export const plantSpecies = pgTable('plant_species', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: varchar('slug', { length: 128 }).notNull().unique(),
  category: plantCategoryEnum('category').notNull(),
  i18nContent: jsonb('i18n_content').notNull(),
  careThresholds: jsonb('care_thresholds').notNull(),
  status: catalogStatusEnum('status').notNull().default('draft'),
});

export const plantInstances = pgTable(
  'plant_instances',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    growingSpaceId: uuid('growing_space_id')
      .notNull()
      .references(() => growingSpaces.id, { onDelete: 'cascade' }),
    plantSpeciesId: uuid('plant_species_id')
      .notNull()
      .references(() => plantSpecies.id, { onDelete: 'restrict' }),
    growthStage: growthStageEnum('growth_stage').notNull(),
    healthState: healthStateEnum('health_state').notNull(),
    soilType: varchar('soil_type', { length: 64 }).notNull(),
    vitalityBp: integer('vitality_bp').notNull(),
    moistureBp: integer('moisture_bp').notNull(),
    lightBp: integer('light_bp').notNull(),
    nutrientBp: integer('nutrient_bp').notNull(),
    pestBp: integer('pest_bp').notNull(),
    stressTicks: integer('stress_ticks').notNull().default(0),
    stageTicks: integer('stage_ticks').notNull().default(0),
    matureUnlocked: boolean('mature_unlocked').notNull().default(false),
    position3d: jsonb('position_3d').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('plant_instances_growing_space_idx').on(table.growingSpaceId),
    check('plant_instances_vitality_bp_chk', sql`${table.vitalityBp} BETWEEN 0 AND 10000`),
    check('plant_instances_moisture_bp_chk', sql`${table.moistureBp} BETWEEN 0 AND 10000`),
    check('plant_instances_light_bp_chk', sql`${table.lightBp} BETWEEN 0 AND 10000`),
    check('plant_instances_nutrient_bp_chk', sql`${table.nutrientBp} BETWEEN 0 AND 10000`),
    check('plant_instances_pest_bp_chk', sql`${table.pestBp} BETWEEN 0 AND 10000`),
    check('plant_instances_stress_ticks_chk', sql`${table.stressTicks} >= 0`),
    check('plant_instances_stage_ticks_chk', sql`${table.stageTicks} >= 0`),
  ],
);

export const diagnosisReports = pgTable(
  'diagnosis_reports',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    plantInstanceId: uuid('plant_instance_id')
      .notNull()
      .references(() => plantInstances.id, { onDelete: 'cascade' }),
    primaryCause: diagnosisCauseEnum('primary_cause').notNull(),
    severityPeak: diagnosisSeverityEnum('severity_peak').notNull(),
    outcome: diagnosisOutcomeEnum('outcome').notNull(),
    openedSimMinute: bigint('opened_sim_minute', { mode: 'bigint' }).notNull(),
    resolvedSimMinute: bigint('resolved_sim_minute', { mode: 'bigint' }),
    factorSnapshot: jsonb('factor_snapshot').notNull(),
    i18nGuidance: jsonb('i18n_guidance').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (table) => [
    index('diagnosis_reports_plant_outcome_idx').on(table.plantInstanceId, table.outcome),
    check('diagnosis_reports_opened_sim_minute_chk', sql`${table.openedSimMinute} >= 0`),
  ],
);

export const almanacEntries = pgTable('almanac_entries', {
  id: uuid('id').defaultRandom().primaryKey(),
  plantSpeciesId: uuid('plant_species_id')
    .notNull()
    .references(() => plantSpecies.id, { onDelete: 'restrict' }),
  unlockStage: varchar('unlock_stage', { length: 64 }).notNull(),
  i18nContent: jsonb('i18n_content').notNull(),
  status: catalogStatusEnum('status').notNull().default('draft'),
});

export const almanacProgress = pgTable(
  'almanac_progress',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    almanacEntryId: uuid('almanac_entry_id')
      .notNull()
      .references(() => almanacEntries.id, { onDelete: 'restrict' }),
    unlockedAt: timestamp('unlocked_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique('almanac_progress_user_entry_uk').on(table.userId, table.almanacEntryId)],
);

export const masteryBadges = pgTable(
  'mastery_badges',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    badgeCode: varchar('badge_code', { length: 128 }).notNull(),
    earnedAt: timestamp('earned_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique('mastery_badges_user_code_uk').on(table.userId, table.badgeCode)],
);

export const careScenarios = pgTable(
  'care_scenarios',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: varchar('slug', { length: 128 }).notNull().unique(),
    spaceTemplateId: uuid('space_template_id')
      .notNull()
      .references(() => spaceTemplates.id, { onDelete: 'restrict' }),
    allowedSpeciesIds: jsonb('allowed_species_ids').notNull(),
    initialState: jsonb('initial_state').notNull(),
    winConditions: jsonb('win_conditions').notNull(),
    i18nContent: jsonb('i18n_content').notNull(),
    status: catalogStatusEnum('status').notNull().default('draft'),
  },
  (table) => [
    check(
      'care_scenarios_allowed_species_nonempty_chk',
      sql`jsonb_typeof(${table.allowedSpeciesIds}) = 'array' AND jsonb_array_length(${table.allowedSpeciesIds}) >= 1`,
    ),
  ],
);

export const scenarioAttempts = pgTable('scenario_attempts', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  careScenarioId: uuid('care_scenario_id')
    .notNull()
    .references(() => careScenarios.id, { onDelete: 'restrict' }),
  growingSpaceId: uuid('growing_space_id')
    .notNull()
    .unique()
    .references(() => growingSpaces.id, { onDelete: 'cascade' }),
  status: scenarioAttemptStatusEnum('status').notNull(),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
});
