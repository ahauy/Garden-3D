import type { BasisPoints } from './basis-points.js';

export const SOIL_TYPES = Object.freeze([
  'loamy',
  'sandy',
  'clay',
  'peat',
  'chalky',
] as const);

export type SoilType = (typeof SOIL_TYPES)[number];

export const TICK_MINUTES = 10;
export const MAX_BATCH_COMMANDS = 100;
export const MAX_BATCH_MINUTES = 10_080;
export const MAX_PLANT_SLOTS = 16;
export const POOR_SOIL_DEVIATION_BP = 1_500;

export const SPACE_ENVIRONMENT_TYPES = Object.freeze([
  'mini_rooftop',
  'balcony',
  'open_plot',
  'greenhouse',
] as const);

export type SpaceEnvironmentType = (typeof SPACE_ENVIRONMENT_TYPES)[number];

export const GROWTH_STAGES = Object.freeze([
  'seed',
  'sprout',
  'vegetative',
  'flowering_fruiting',
  'mature',
] as const);

export type GrowthStage = (typeof GROWTH_STAGES)[number];

export const HEALTH_STATES = Object.freeze([
  'healthy',
  'stressed',
  'wilting',
  'dead',
] as const);

export type HealthState = (typeof HEALTH_STATES)[number];

export const DIAGNOSIS_CAUSE_PRECEDENCE = Object.freeze([
  'overwater',
  'underwater',
  'thermal_stress',
  'sunburn',
  'low_light',
  'nutrient_burn',
  'nutrient_deficit',
  'pest_infestation',
  'poor_soil',
] as const);

export type DiagnosisCause = (typeof DIAGNOSIS_CAUSE_PRECEDENCE)[number];

export const DIAGNOSIS_SEVERITIES = Object.freeze([
  'stressed',
  'wilting',
  'dead',
] as const);

export type DiagnosisSeverity = (typeof DIAGNOSIS_SEVERITIES)[number];

export const STRESS_EPISODE_OUTCOMES = Object.freeze([
  'recovered',
  'died',
  'replanted',
] as const);

export type StressEpisodeCloseOutcome = (typeof STRESS_EPISODE_OUTCOMES)[number];
export type DiagnosisOutcome = 'open' | StressEpisodeCloseOutcome;

export type SimErrorCode = 'ERR_SIM_001' | 'ERR_SPACE_002';

export class SimValidationError extends Error {
  readonly code: SimErrorCode;

  constructor(code: SimErrorCode, message: string) {
    super(message);
    this.name = 'SimValidationError';
    this.code = code;
  }
}

export interface MicroclimateState {
  readonly temperatureBp: BasisPoints;
  readonly humidityBp: BasisPoints;
  readonly weatherExposureBp: BasisPoints;
  readonly ambientLightBp: BasisPoints;
}

export interface FactorSnapshot {
  readonly moistureBp: BasisPoints;
  readonly lightBp: BasisPoints;
  readonly nutrientBp: BasisPoints;
  readonly pestBp: BasisPoints;
  readonly temperatureBp: BasisPoints;
  readonly humidityBp: BasisPoints;
  readonly weatherExposureBp: BasisPoints;
  readonly ambientLightBp: BasisPoints;
  readonly soilType: SoilType;
  readonly soilPhTenths: number;
}

export interface ActiveStressEpisode {
  readonly primaryCause: DiagnosisCause;
  readonly severityPeak: DiagnosisSeverity;
  readonly startedAtSimMin: bigint;
  readonly factorSnapshot: FactorSnapshot;
}

export interface PlantInstanceState {
  readonly id: string;
  readonly speciesId: string;
  readonly slotIndex: number;
  readonly soilType: SoilType;
  readonly growthStage: GrowthStage;
  readonly healthState: HealthState;
  readonly vitalityBp: BasisPoints;
  readonly moistureBp: BasisPoints;
  readonly lightBp: BasisPoints;
  readonly nutrientBp: BasisPoints;
  readonly pestBp: BasisPoints;
  readonly stressTicks: number;
  readonly stageTicks: number;
  readonly matureUnlocked: boolean;
  readonly activeStressEpisode: ActiveStressEpisode | null;
}

export interface SimulationSpaceState {
  readonly spaceId: string;
  readonly environmentType: SpaceEnvironmentType;
  readonly maxPlantSlots: number;
  readonly allowedSpeciesIds?: readonly string[];
  readonly simClockMinutes: bigint;
  readonly rngState: bigint;
  readonly microclimate: MicroclimateState;
  readonly plants: readonly PlantInstanceState[];
}

export interface GrowthStageThresholds {
  readonly sproutTicks: number;
  readonly vegetativeTicks: number;
  readonly floweringFruitingTicks: number;
  readonly matureTicks: number;
}

export interface SpeciesSimConfig {
  readonly id: string;
  readonly optimalSoilTypes: readonly SoilType[];
  readonly moistureMinBp: BasisPoints;
  readonly moistureMaxBp: BasisPoints;
  readonly lightMinBp: BasisPoints;
  readonly lightMaxBp: BasisPoints;
  readonly nutrientMinBp: BasisPoints;
  readonly nutrientMaxBp: BasisPoints;
  readonly pestMaxBp: BasisPoints;
  readonly temperatureMinBp: BasisPoints;
  readonly temperatureMaxBp: BasisPoints;
  readonly moistureDecayPerTickBp: BasisPoints;
  readonly nutrientDecayPerTickBp: BasisPoints;
  readonly pestGrowthPerTickBp: BasisPoints;
  readonly wiltingStressTicks: number;
  readonly vitalityDecayPerTickBp: BasisPoints;
  readonly vitalityRecoveryPerTickBp: BasisPoints;
  readonly stageThresholds: GrowthStageThresholds;
}

export type SpeciesCatalog = Readonly<Record<string, SpeciesSimConfig>>;

export interface CauseEvaluation {
  readonly cause: DiagnosisCause;
  readonly deviationBp: number;
}

export interface PlantCommand {
  readonly type: 'plant';
  readonly plantId: string;
  readonly speciesId: string;
  readonly slotIndex: number;
  readonly soilType: SoilType;
}

export interface WaterCommand {
  readonly type: 'water';
  readonly plantId: string;
  readonly amountBp: BasisPoints;
}

export interface AdjustLightCommand {
  readonly type: 'adjust_light';
  readonly plantId: string;
  readonly targetLightBp: BasisPoints;
}

export interface FertilizeCommand {
  readonly type: 'fertilize';
  readonly plantId: string;
  readonly amountBp: BasisPoints;
}

export interface TreatPestsCommand {
  readonly type: 'treat_pests';
  readonly plantId: string;
  readonly amountBp: BasisPoints;
}

export interface HarvestOrClearCommand {
  readonly type: 'harvest_or_clear';
  readonly plantId: string;
}

export interface AdvanceMinutesCommand {
  readonly type: 'advance_minutes';
  readonly minutes: number;
}

export type SimulationCommand =
  | PlantCommand
  | WaterCommand
  | AdjustLightCommand
  | FertilizeCommand
  | TreatPestsCommand
  | HarvestOrClearCommand
  | AdvanceMinutesCommand;

export interface StressEpisodeOpenedEvent {
  readonly type: 'stress_episode_opened';
  readonly plantId: string;
  readonly primaryCause: DiagnosisCause;
  readonly severityPeak: DiagnosisSeverity;
  readonly simClockMinutes: bigint;
  readonly factorSnapshot: FactorSnapshot;
}

export interface StressEpisodeEscalatedEvent {
  readonly type: 'stress_episode_escalated';
  readonly plantId: string;
  readonly primaryCause: DiagnosisCause;
  readonly previousSeverity: DiagnosisSeverity;
  readonly severityPeak: DiagnosisSeverity;
  readonly simClockMinutes: bigint;
  readonly factorSnapshot: FactorSnapshot;
}

export interface StressEpisodeClosedEvent {
  readonly type: 'stress_episode_closed';
  readonly plantId: string;
  readonly primaryCause: DiagnosisCause;
  readonly severityPeak: DiagnosisSeverity;
  readonly outcome: StressEpisodeCloseOutcome;
  readonly startedAtSimMin: bigint;
  readonly endedAtSimMin: bigint;
  readonly factorSnapshot: FactorSnapshot;
}

export interface PlantStageChangedEvent {
  readonly type: 'plant_stage_changed';
  readonly plantId: string;
  readonly fromStage: GrowthStage;
  readonly toStage: GrowthStage;
  readonly simClockMinutes: bigint;
}

export interface PlantMaturedEvent {
  readonly type: 'plant_matured';
  readonly plantId: string;
  readonly speciesId: string;
  readonly simClockMinutes: bigint;
}

export interface PlantHarvestedOrClearedEvent {
  readonly type: 'plant_harvested_or_cleared';
  readonly plantId: string;
  readonly speciesId: string;
  readonly slotIndex: number;
  readonly growthStage: GrowthStage;
  readonly healthState: HealthState;
  readonly matureUnlocked: boolean;
  readonly simClockMinutes: bigint;
}

export type SimulationEvent =
  | StressEpisodeOpenedEvent
  | StressEpisodeEscalatedEvent
  | StressEpisodeClosedEvent
  | PlantStageChangedEvent
  | PlantMaturedEvent
  | PlantHarvestedOrClearedEvent;

export interface SimulationBatchResult {
  readonly state: SimulationSpaceState;
  readonly events: readonly SimulationEvent[];
}
