import { clampBasisPoints, scaleBasisPoints } from './basis-points.js';
import { nextRngInt } from './prng.js';
import { getSoilProfile } from './soil.js';
import {
  DIAGNOSIS_CAUSE_PRECEDENCE,
  DIAGNOSIS_SEVERITIES,
  POOR_SOIL_DEVIATION_BP,
  type ActiveStressEpisode,
  type CauseEvaluation,
  type DiagnosisCause,
  type DiagnosisSeverity,
  type FactorSnapshot,
  type GrowthStage,
  type GrowthStageThresholds,
  type MicroclimateState,
  type PlantInstanceState,
  type SimulationEvent,
  type SpeciesSimConfig,
} from './types.js';

const MICRO_JITTER_MIN = -10;
const MICRO_JITTER_MAX = 10;
const HUMIDITY_FACTOR_BASE_BP = 15_000;
const EXPOSURE_FACTOR_BASE_BP = 7_500;
const PEST_FACTOR_BASE_BP = 8_000;

export interface PlantTickResult {
  readonly plant: PlantInstanceState;
  readonly nextRngState: bigint;
  readonly events: readonly SimulationEvent[];
}

export function buildFactorSnapshot(
  plant: PlantInstanceState,
  microclimate: MicroclimateState,
): FactorSnapshot {
  const soil = getSoilProfile(plant.soilType);
  return {
    moistureBp: plant.moistureBp,
    lightBp: plant.lightBp,
    nutrientBp: plant.nutrientBp,
    pestBp: plant.pestBp,
    temperatureBp: microclimate.temperatureBp,
    humidityBp: microclimate.humidityBp,
    weatherExposureBp: microclimate.weatherExposureBp,
    ambientLightBp: microclimate.ambientLightBp,
    soilType: plant.soilType,
    soilPhTenths: soil.phTenths,
  };
}

function pushBandCause(
  causes: CauseEvaluation[],
  valueBp: number,
  minBp: number,
  maxBp: number,
  highCause: DiagnosisCause,
  lowCause: DiagnosisCause,
): void {
  if (valueBp > maxBp) {
    causes.push({ cause: highCause, deviationBp: valueBp - maxBp });
  } else if (valueBp < minBp) {
    causes.push({ cause: lowCause, deviationBp: minBp - valueBp });
  }
}

export function evaluateActiveCauses(
  plant: PlantInstanceState,
  microclimate: MicroclimateState,
  species: SpeciesSimConfig,
): readonly CauseEvaluation[] {
  const causes: CauseEvaluation[] = [];

  pushBandCause(causes, plant.moistureBp, species.moistureMinBp, species.moistureMaxBp, 'overwater', 'underwater');
  pushBandCause(
    causes,
    microclimate.temperatureBp,
    species.temperatureMinBp,
    species.temperatureMaxBp,
    'thermal_stress',
    'thermal_stress',
  );
  pushBandCause(causes, plant.lightBp, species.lightMinBp, species.lightMaxBp, 'sunburn', 'low_light');
  pushBandCause(
    causes,
    plant.nutrientBp,
    species.nutrientMinBp,
    species.nutrientMaxBp,
    'nutrient_burn',
    'nutrient_deficit',
  );

  if (plant.pestBp > species.pestMaxBp) {
    causes.push({ cause: 'pest_infestation', deviationBp: plant.pestBp - species.pestMaxBp });
  }
  if (!species.optimalSoilTypes.includes(plant.soilType)) {
    causes.push({ cause: 'poor_soil', deviationBp: POOR_SOIL_DEVIATION_BP });
  }

  return causes;
}

export function selectDominantCause(causes: readonly CauseEvaluation[]): CauseEvaluation | null {
  if (causes.length === 0) {
    return null;
  }

  let best = causes[0]!;
  for (let i = 1; i < causes.length; i += 1) {
    const candidate = causes[i]!;
    const hasHigherDeviation = candidate.deviationBp > best.deviationBp;
    const winsTieBreak =
      candidate.deviationBp === best.deviationBp &&
      DIAGNOSIS_CAUSE_PRECEDENCE.indexOf(candidate.cause) <
        DIAGNOSIS_CAUSE_PRECEDENCE.indexOf(best.cause);
    if (hasHigherDeviation || winsTieBreak) {
      best = candidate;
    }
  }
  return best;
}

function applyTickFactors(
  plant: PlantInstanceState,
  microclimate: MicroclimateState,
  species: SpeciesSimConfig,
  rngState: bigint,
): { readonly plant: PlantInstanceState; readonly nextRngState: bigint } {
  const soil = getSoilProfile(plant.soilType);
  const rngStep = nextRngInt(rngState, MICRO_JITTER_MIN, MICRO_JITTER_MAX);
  const microJitter = rngStep.value;

  const humidityFactorBp = HUMIDITY_FACTOR_BASE_BP - microclimate.humidityBp;
  const exposureFactorBp = EXPOSURE_FACTOR_BASE_BP + Math.trunc(microclimate.weatherExposureBp / 2);
  const evapStep = scaleBasisPoints(
    scaleBasisPoints(species.moistureDecayPerTickBp, soil.evaporationMultiplierBp),
    humidityFactorBp,
  );
  const moistureDrain = Math.max(
    0,
    scaleBasisPoints(evapStep, exposureFactorBp) + soil.drainageDeltaBp + microJitter,
  );
  const moistureBp = clampBasisPoints(plant.moistureBp - moistureDrain);
  const nutrientBp = clampBasisPoints(plant.nutrientBp - species.nutrientDecayPerTickBp);

  const pestFactorBp =
    PEST_FACTOR_BASE_BP +
    Math.trunc(microclimate.humidityBp / 4) +
    Math.trunc(microclimate.weatherExposureBp / 4);
  const pestIncrease = Math.max(
    0,
    scaleBasisPoints(species.pestGrowthPerTickBp, pestFactorBp) + Math.trunc(microJitter / 2),
  );
  const pestBp = clampBasisPoints(plant.pestBp + pestIncrease);

  return {
    plant: { ...plant, moistureBp, nutrientBp, pestBp },
    nextRngState: rngStep.nextState,
  };
}

function determineStressSeverity(
  vitalityBp: number,
  stressTicks: number,
  wiltingStressTicks: number,
): DiagnosisSeverity {
  if (vitalityBp === 0) {
    return 'dead';
  }
  if (stressTicks > wiltingStressTicks) {
    return 'wilting';
  }
  return 'stressed';
}

function openNewStressEpisode(
  plantId: string,
  primaryCause: DiagnosisCause,
  severity: DiagnosisSeverity,
  simClockMinutes: bigint,
  factorSnapshot: FactorSnapshot,
  events: SimulationEvent[],
): ActiveStressEpisode | null {
  events.push({
    type: 'stress_episode_opened',
    plantId,
    primaryCause,
    severityPeak: severity,
    simClockMinutes,
    factorSnapshot,
  });

  if (severity === 'dead') {
    events.push({
      type: 'stress_episode_closed',
      plantId,
      primaryCause,
      severityPeak: 'dead',
      outcome: 'died',
      startedAtSimMin: simClockMinutes,
      endedAtSimMin: simClockMinutes,
      factorSnapshot,
    });
    return null;
  }

  return {
    primaryCause,
    severityPeak: severity,
    startedAtSimMin: simClockMinutes,
    factorSnapshot,
  };
}

function continueActiveEpisode(
  plant: PlantInstanceState,
  episode: ActiveStressEpisode,
  severity: DiagnosisSeverity,
  microclimate: MicroclimateState,
  simClockMinutes: bigint,
  events: SimulationEvent[],
): ActiveStressEpisode | null {
  if (severity === 'dead') {
    events.push({
      type: 'stress_episode_closed',
      plantId: plant.id,
      primaryCause: episode.primaryCause,
      severityPeak: 'dead',
      outcome: 'died',
      startedAtSimMin: episode.startedAtSimMin,
      endedAtSimMin: simClockMinutes,
      factorSnapshot: buildFactorSnapshot(plant, microclimate),
    });
    return null;
  }

  if (
    DIAGNOSIS_SEVERITIES.indexOf(severity) >
    DIAGNOSIS_SEVERITIES.indexOf(episode.severityPeak)
  ) {
    const factorSnapshot = buildFactorSnapshot(plant, microclimate);
    events.push({
      type: 'stress_episode_escalated',
      plantId: plant.id,
      primaryCause: episode.primaryCause,
      previousSeverity: episode.severityPeak,
      severityPeak: severity,
      simClockMinutes,
      factorSnapshot,
    });
    return { ...episode, severityPeak: severity, factorSnapshot };
  }

  return episode;
}

function switchActiveEpisode(
  plant: PlantInstanceState,
  previousEpisode: ActiveStressEpisode,
  dominantCause: DiagnosisCause,
  severity: DiagnosisSeverity,
  microclimate: MicroclimateState,
  simClockMinutes: bigint,
  events: SimulationEvent[],
): ActiveStressEpisode | null {
  const snapshot = buildFactorSnapshot(plant, microclimate);
  events.push({
    type: 'stress_episode_closed',
    plantId: plant.id,
    primaryCause: previousEpisode.primaryCause,
    severityPeak: previousEpisode.severityPeak,
    outcome: 'recovered',
    startedAtSimMin: previousEpisode.startedAtSimMin,
    endedAtSimMin: simClockMinutes,
    factorSnapshot: snapshot,
  });
  return openNewStressEpisode(plant.id, dominantCause, severity, simClockMinutes, snapshot, events);
}

function resolveStressedTick(
  plant: PlantInstanceState,
  microclimate: MicroclimateState,
  species: SpeciesSimConfig,
  causes: readonly CauseEvaluation[],
  simClockMinutes: bigint,
  events: SimulationEvent[],
): PlantInstanceState {
  const stressTicks = plant.stressTicks + 1;
  const vitalityBp = clampBasisPoints(plant.vitalityBp - species.vitalityDecayPerTickBp);
  const severity = determineStressSeverity(vitalityBp, stressTicks, species.wiltingStressTicks);
  const existingEpisode = plant.activeStressEpisode;

  let nextEpisode: ActiveStressEpisode | null;
  if (existingEpisode === null) {
    const dominant = selectDominantCause(causes)!;
    const snapshot = buildFactorSnapshot(plant, microclimate);
    nextEpisode = openNewStressEpisode(plant.id, dominant.cause, severity, simClockMinutes, snapshot, events);
  } else if (causes.some((item) => item.cause === existingEpisode.primaryCause)) {
    nextEpisode = continueActiveEpisode(plant, existingEpisode, severity, microclimate, simClockMinutes, events);
  } else {
    const dominant = selectDominantCause(causes)!;
    nextEpisode = switchActiveEpisode(
      plant,
      existingEpisode,
      dominant.cause,
      severity,
      microclimate,
      simClockMinutes,
      events,
    );
  }

  return { ...plant, healthState: severity, vitalityBp, stressTicks, activeStressEpisode: nextEpisode };
}

function nextGrowthStage(
  currentStage: GrowthStage,
  stageTicks: number,
  thresholds: GrowthStageThresholds,
): GrowthStage {
  if (currentStage === 'seed' && stageTicks >= thresholds.sproutTicks) {
    return 'sprout';
  }
  if (currentStage === 'sprout' && stageTicks >= thresholds.vegetativeTicks) {
    return 'vegetative';
  }
  if (currentStage === 'vegetative' && stageTicks >= thresholds.floweringFruitingTicks) {
    return 'flowering_fruiting';
  }
  if (currentStage === 'flowering_fruiting' && stageTicks >= thresholds.matureTicks) {
    return 'mature';
  }
  return currentStage;
}

function advanceHealthyGrowth(
  plant: PlantInstanceState,
  vitalityBp: number,
  species: SpeciesSimConfig,
  simClockMinutes: bigint,
  events: SimulationEvent[],
): PlantInstanceState {
  const stageTicks = plant.stageTicks + 1;
  const toStage = nextGrowthStage(plant.growthStage, stageTicks, species.stageThresholds);
  let matureUnlocked = plant.matureUnlocked;

  if (toStage !== plant.growthStage) {
    events.push({
      type: 'plant_stage_changed',
      plantId: plant.id,
      fromStage: plant.growthStage,
      toStage,
      simClockMinutes,
    });
    if (toStage === 'mature') {
      matureUnlocked = true;
      events.push({
        type: 'plant_matured',
        plantId: plant.id,
        speciesId: plant.speciesId,
        simClockMinutes,
      });
    }
  }

  return {
    ...plant,
    healthState: 'healthy',
    vitalityBp,
    stressTicks: 0,
    stageTicks,
    growthStage: toStage,
    matureUnlocked,
    activeStressEpisode: null,
  };
}

function resolveHealthyOrRecoveryTick(
  plant: PlantInstanceState,
  microclimate: MicroclimateState,
  species: SpeciesSimConfig,
  simClockMinutes: bigint,
  events: SimulationEvent[],
): PlantInstanceState {
  const vitalityBp = clampBasisPoints(plant.vitalityBp + species.vitalityRecoveryPerTickBp);

  if (plant.healthState === 'wilting') {
    return {
      ...plant,
      healthState: 'stressed',
      vitalityBp,
      stressTicks: species.wiltingStressTicks,
    };
  }

  if (plant.healthState === 'stressed' && plant.activeStressEpisode !== null) {
    events.push({
      type: 'stress_episode_closed',
      plantId: plant.id,
      primaryCause: plant.activeStressEpisode.primaryCause,
      severityPeak: plant.activeStressEpisode.severityPeak,
      outcome: 'recovered',
      startedAtSimMin: plant.activeStressEpisode.startedAtSimMin,
      endedAtSimMin: simClockMinutes,
      factorSnapshot: buildFactorSnapshot(plant, microclimate),
    });
  }

  return advanceHealthyGrowth(plant, vitalityBp, species, simClockMinutes, events);
}

export function stepLivingPlantTick(
  plant: PlantInstanceState,
  microclimate: MicroclimateState,
  species: SpeciesSimConfig,
  rngState: bigint,
  simClockMinutes: bigint,
): PlantTickResult {
  const { plant: factoredPlant, nextRngState } = applyTickFactors(
    plant,
    microclimate,
    species,
    rngState,
  );
  const causes = evaluateActiveCauses(factoredPlant, microclimate, species);
  const events: SimulationEvent[] = [];

  const nextPlant =
    causes.length > 0
      ? resolveStressedTick(factoredPlant, microclimate, species, causes, simClockMinutes, events)
      : resolveHealthyOrRecoveryTick(factoredPlant, microclimate, species, simClockMinutes, events);

  return {
    plant: nextPlant,
    nextRngState,
    events,
  };
}
