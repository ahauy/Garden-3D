import { pgEnum } from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', ['player', 'admin']);
export const localeCodeEnum = pgEnum('locale_code', ['vi-VN', 'en-US']);
export const ageGateModeEnum = pgEnum('age_gate_mode', ['self_16_plus', 'guardian_consented']);
export const userStatusEnum = pgEnum('user_status', ['active', 'pending_erasure']);

export const catalogStatusEnum = pgEnum('catalog_status', ['draft', 'published', 'archived']);

export const spaceEnvironmentTypeEnum = pgEnum('space_environment_type', [
  'mini_rooftop',
  'balcony',
  'open_plot',
  'greenhouse',
]);
export const spaceModeEnum = pgEnum('space_mode', ['sandbox', 'scenario']);
export const spaceStatusEnum = pgEnum('space_status', ['active', 'archived']);

export const plantCategoryEnum = pgEnum('plant_category', [
  'leafy',
  'fruiting_root',
  'flower',
  'succulent',
]);
export const growthStageEnum = pgEnum('growth_stage', [
  'seed',
  'sprout',
  'vegetative',
  'flowering_fruiting',
  'mature',
]);
export const healthStateEnum = pgEnum('health_state', ['healthy', 'stressed', 'wilting', 'dead']);

export const diagnosisCauseEnum = pgEnum('diagnosis_cause', [
  'overwater',
  'underwater',
  'low_light',
  'sunburn',
  'poor_soil',
  'nutrient_deficit',
  'nutrient_burn',
  'pest_infestation',
  'thermal_stress',
]);
export const diagnosisSeverityEnum = pgEnum('diagnosis_severity', ['stressed', 'wilting', 'dead']);
export const diagnosisOutcomeEnum = pgEnum('diagnosis_outcome', [
  'open',
  'recovered',
  'died',
  'replanted',
]);

export const scenarioAttemptStatusEnum = pgEnum('scenario_attempt_status', [
  'in_progress',
  'completed',
  'failed',
  'abandoned',
]);

export const auditActorRoleEnum = pgEnum('audit_actor_role', ['player', 'admin', 'system_cli']);
