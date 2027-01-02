import { addBasisPoints, BP_MAX, BP_MIN, isBasisPoints } from './basis-points.js';
import { buildFactorSnapshot, stepLivingPlantTick } from './evaluation.js';
import { normalizeRngState } from './prng.js';
import { getSoilProfile, isSoilType } from './soil.js';
import {
  MAX_BATCH_COMMANDS,
  MAX_BATCH_MINUTES,
  MAX_PLANT_SLOTS,
  SimValidationError,
  TICK_MINUTES,
  type AdjustLightCommand,
  type AdvanceMinutesCommand,
  type FertilizeCommand,
  type HarvestOrClearCommand,
  type MicroclimateState,
  type PlantCommand,
  type PlantInstanceState,
  type SimulationBatchResult,
  type SimulationCommand,
  type SimulationEvent,
  type SimulationSpaceState,
  type SpeciesCatalog,
  type SpeciesSimConfig,
  type TreatPestsCommand,
  type WaterCommand,
} from './types.js';

interface WorkingContext {
  readonly maxPlantSlots: number;
  readonly allowedSpeciesIds: readonly string[] | undefined;
  readonly microclimate: MicroclimateState;
  readonly catalog: SpeciesCatalog;
  readonly plants: PlantInstanceState[];
  readonly events: SimulationEvent[];
  simClockMinutes: bigint;
  rngState: bigint;
}

function assertBpParam(value: unknown, label: string): number {
  if (!isBasisPoints(value)) {
    throw new SimValidationError(
      'ERR_SIM_001',
      `${label} must be an integer in [${String(BP_MIN)}..${String(BP_MAX)}], received ${String(value)}`,
    );
  }
  return value === 0 ? 0 : value;
}

function assertNonNegativeInt(value: unknown, label: string): void {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new SimValidationError(
      'ERR_SIM_001',
      `${label} must be a non-negative integer, received ${String(value)}`,
    );
  }
}

function assertBpRange(minBp: unknown, maxBp: unknown, label: string): void {
  const validMin = assertBpParam(minBp, `${label}MinBp`);
  const validMax = assertBpParam(maxBp, `${label}MaxBp`);
  if (validMin > validMax) {
    throw new SimValidationError(
      'ERR_SIM_001',
      `${label}MinBp (${String(validMin)}) must be <= ${label}MaxBp (${String(validMax)})`,
    );
  }
}

function validateStageThresholds(species: SpeciesSimConfig): void {
  const { sproutTicks, vegetativeTicks, floweringFruitingTicks, matureTicks } =
    species.stageThresholds;
  const ticks = [sproutTicks, vegetativeTicks, floweringFruitingTicks, matureTicks];
  const allPositiveInts = ticks.every((tick) => Number.isInteger(tick) && tick > 0);
  const strictlyIncreasing =
    sproutTicks < vegetativeTicks &&
    vegetativeTicks < floweringFruitingTicks &&
    floweringFruitingTicks < matureTicks;

  if (!allPositiveInts || !strictlyIncreasing) {
    throw new SimValidationError('ERR_SIM_001', `Invalid stageThresholds in species ${species.id}`);
  }
}

function validateSpeciesConfig(species: SpeciesSimConfig): SpeciesSimConfig {
  assertBpRange(species.moistureMinBp, species.moistureMaxBp, 'moisture');
  assertBpRange(species.lightMinBp, species.lightMaxBp, 'light');
  assertBpRange(species.nutrientMinBp, species.nutrientMaxBp, 'nutrient');
  assertBpRange(species.temperatureMinBp, species.temperatureMaxBp, 'temperature');
  assertBpParam(species.pestMaxBp, 'pestMaxBp');
  assertBpParam(species.moistureDecayPerTickBp, 'moistureDecayPerTickBp');
  assertBpParam(species.nutrientDecayPerTickBp, 'nutrientDecayPerTickBp');
  assertBpParam(species.pestGrowthPerTickBp, 'pestGrowthPerTickBp');
  assertBpParam(species.vitalityDecayPerTickBp, 'vitalityDecayPerTickBp');
  assertBpParam(species.vitalityRecoveryPerTickBp, 'vitalityRecoveryPerTickBp');
  assertNonNegativeInt(species.wiltingStressTicks, 'wiltingStressTicks');

  for (const soilType of species.optimalSoilTypes) {
    if (!isSoilType(soilType)) {
      throw new SimValidationError(
        'ERR_SIM_001',
        `Invalid optimalSoilType in species ${species.id}: ${String(soilType)}`,
      );
    }
  }

  validateStageThresholds(species);
  return species;
}

function getValidatedSpecies(catalog: SpeciesCatalog, speciesId: string): SpeciesSimConfig {
  if (!Object.prototype.hasOwnProperty.call(catalog, speciesId)) {
    throw new SimValidationError('ERR_SIM_001', `Unknown speciesId: ${speciesId}`);
  }
  return validateSpeciesConfig(catalog[speciesId]!);
}

function assertValidSlotIndex(slotIndex: unknown, maxPlantSlots: number): number {
  if (
    typeof slotIndex !== 'number' ||
    !Number.isInteger(slotIndex) ||
    slotIndex < 0 ||
    slotIndex >= maxPlantSlots
  ) {
    throw new SimValidationError(
      'ERR_SPACE_002',
      `slotIndex must be an integer in [0..${String(maxPlantSlots - 1)}], received ${String(slotIndex)}`,
    );
  }
  return slotIndex === 0 ? 0 : slotIndex;
}

function validateInitialPlant(
  plant: PlantInstanceState,
  maxPlantSlots: number,
  catalog: SpeciesCatalog,
  seenIds: Set<string>,
  seenSlots: Set<number>,
): PlantInstanceState {
  if (plant.id.trim().length === 0 || seenIds.has(plant.id)) {
    throw new SimValidationError('ERR_SIM_001', `Invalid or duplicate plantId: ${plant.id}`);
  }
  seenIds.add(plant.id);

  const slot = assertValidSlotIndex(plant.slotIndex, maxPlantSlots);
  if (seenSlots.has(slot)) {
    throw new SimValidationError('ERR_SPACE_002', `Duplicate occupied slotIndex: ${String(slot)}`);
  }
  seenSlots.add(slot);

  getSoilProfile(plant.soilType);
  getValidatedSpecies(catalog, plant.speciesId);
  assertBpParam(plant.vitalityBp, 'plant.vitalityBp');
  assertBpParam(plant.moistureBp, 'plant.moistureBp');
  assertBpParam(plant.lightBp, 'plant.lightBp');
  assertBpParam(plant.nutrientBp, 'plant.nutrientBp');
  assertBpParam(plant.pestBp, 'plant.pestBp');
  assertNonNegativeInt(plant.stressTicks, 'plant.stressTicks');
  assertNonNegativeInt(plant.stageTicks, 'plant.stageTicks');

  return { ...plant };
}

function validateInitialSpaceState(
  state: SimulationSpaceState,
  catalog: SpeciesCatalog,
): PlantInstanceState[] {
  if (
    !Number.isInteger(state.maxPlantSlots) ||
    state.maxPlantSlots < 1 ||
    state.maxPlantSlots > MAX_PLANT_SLOTS
  ) {
    throw new SimValidationError(
      'ERR_SPACE_002',
      `maxPlantSlots must be an integer in [1..${String(MAX_PLANT_SLOTS)}], received ${String(state.maxPlantSlots)}`,
    );
  }
  if (state.simClockMinutes < 0n) {
    throw new SimValidationError(
      'ERR_SIM_001',
      `simClockMinutes must be >= 0n, received ${String(state.simClockMinutes)}`,
    );
  }

  assertBpParam(state.microclimate.temperatureBp, 'microclimate.temperatureBp');
  assertBpParam(state.microclimate.humidityBp, 'microclimate.humidityBp');
  assertBpParam(state.microclimate.weatherExposureBp, 'microclimate.weatherExposureBp');
  assertBpParam(state.microclimate.ambientLightBp, 'microclimate.ambientLightBp');

  const seenIds = new Set<string>();
  const seenSlots = new Set<number>();
  const clonedPlants = state.plants.map((plant) =>
    validateInitialPlant(plant, state.maxPlantSlots, catalog, seenIds, seenSlots),
  );
  clonedPlants.sort((a, b) => a.slotIndex - b.slotIndex);
  return clonedPlants;
}

function validateCommandBatch(commands: readonly SimulationCommand[]): void {
  if (commands.length > MAX_BATCH_COMMANDS) {
    throw new SimValidationError(
      'ERR_SIM_001',
      `Batch exceeds MAX_BATCH_COMMANDS (${String(MAX_BATCH_COMMANDS)}), received ${String(commands.length)}`,
    );
  }

  let totalAdvanceMinutes = 0;
  for (const command of commands) {
    if (command.type !== 'advance_minutes') {
      continue;
    }
    if (
      !Number.isInteger(command.minutes) ||
      command.minutes <= 0 ||
      command.minutes % TICK_MINUTES !== 0
    ) {
      throw new SimValidationError(
        'ERR_SIM_001',
        `advance_minutes must be a positive multiple of ${String(TICK_MINUTES)}, received ${String(command.minutes)}`,
      );
    }
    totalAdvanceMinutes += command.minutes;
    if (totalAdvanceMinutes > MAX_BATCH_MINUTES) {
      throw new SimValidationError(
        'ERR_SIM_001',
        `Cumulative advance_minutes (${String(totalAdvanceMinutes)}) exceeds MAX_BATCH_MINUTES (${String(MAX_BATCH_MINUTES)})`,
      );
    }
  }
}

function findPlantIndexOrThrow(plants: readonly PlantInstanceState[], plantId: string): number {
  const index = plants.findIndex((plant) => plant.id === plantId);
  if (index === -1) {
    throw new SimValidationError('ERR_SIM_001', `Unknown plantId: ${plantId}`);
  }
  return index;
}

function findLivingPlantIndexOrThrow(plants: readonly PlantInstanceState[], plantId: string): number {
  const index = findPlantIndexOrThrow(plants, plantId);
  if (plants[index]!.healthState === 'dead') {
    throw new SimValidationError('ERR_SIM_001', `Cannot apply care command to dead plant: ${plantId}`);
  }
  return index;
}

function handlePlantCommand(ctx: WorkingContext, cmd: PlantCommand): void {
  if (cmd.plantId.trim().length === 0) {
    throw new SimValidationError('ERR_SIM_001', 'plantId must be non-empty');
  }
  if (ctx.plants.some((plant) => plant.id === cmd.plantId)) {
    throw new SimValidationError('ERR_SIM_001', `Duplicate plantId: ${cmd.plantId}`);
  }

  const slotIndex = assertValidSlotIndex(cmd.slotIndex, ctx.maxPlantSlots);
  if (ctx.plants.some((plant) => plant.slotIndex === slotIndex)) {
    throw new SimValidationError('ERR_SPACE_002', `Slot ${String(slotIndex)} is already occupied`);
  }

  getSoilProfile(cmd.soilType);
  const species = getValidatedSpecies(ctx.catalog, cmd.speciesId);

  if (ctx.allowedSpeciesIds !== undefined && !ctx.allowedSpeciesIds.includes(cmd.speciesId)) {
    throw new SimValidationError(
      'ERR_SIM_001',
      `Species ${cmd.speciesId} is not allowed in this space`,
    );
  }

  ctx.plants.push({
    id: cmd.plantId,
    speciesId: cmd.speciesId,
    slotIndex,
    soilType: cmd.soilType,
    growthStage: 'seed',
    healthState: 'healthy',
    vitalityBp: BP_MAX,
    moistureBp: Math.trunc((species.moistureMinBp + species.moistureMaxBp) / 2),
    lightBp: ctx.microclimate.ambientLightBp,
    nutrientBp: Math.trunc((species.nutrientMinBp + species.nutrientMaxBp) / 2),
    pestBp: BP_MIN,
    stressTicks: 0,
    stageTicks: 0,
    matureUnlocked: false,
    activeStressEpisode: null,
  });
  ctx.plants.sort((a, b) => a.slotIndex - b.slotIndex);
}

function handleWaterCommand(ctx: WorkingContext, cmd: WaterCommand): void {
  const amountBp = assertBpParam(cmd.amountBp, 'water.amountBp');
  const index = findLivingPlantIndexOrThrow(ctx.plants, cmd.plantId);
  const plant = ctx.plants[index]!;
  ctx.plants[index] = { ...plant, moistureBp: addBasisPoints(plant.moistureBp, amountBp) };
}

function handleFertilizeCommand(ctx: WorkingContext, cmd: FertilizeCommand): void {
  const amountBp = assertBpParam(cmd.amountBp, 'fertilize.amountBp');
  const index = findLivingPlantIndexOrThrow(ctx.plants, cmd.plantId);
  const plant = ctx.plants[index]!;
  ctx.plants[index] = { ...plant, nutrientBp: addBasisPoints(plant.nutrientBp, amountBp) };
}

function handleTreatPestsCommand(ctx: WorkingContext, cmd: TreatPestsCommand): void {
  const amountBp = assertBpParam(cmd.amountBp, 'treat_pests.amountBp');
  const index = findLivingPlantIndexOrThrow(ctx.plants, cmd.plantId);
  const plant = ctx.plants[index]!;
  ctx.plants[index] = { ...plant, pestBp: addBasisPoints(plant.pestBp, -amountBp) };
}

function handleAdjustLightCommand(ctx: WorkingContext, cmd: AdjustLightCommand): void {
  const targetLightBp = assertBpParam(cmd.targetLightBp, 'adjust_light.targetLightBp');
  const index = findLivingPlantIndexOrThrow(ctx.plants, cmd.plantId);
  const plant = ctx.plants[index]!;
  ctx.plants[index] = { ...plant, lightBp: targetLightBp };
}

function handleHarvestOrClearCommand(ctx: WorkingContext, cmd: HarvestOrClearCommand): void {
  const index = findPlantIndexOrThrow(ctx.plants, cmd.plantId);
  const plant = ctx.plants[index]!;

  if (plant.activeStressEpisode !== null) {
    ctx.events.push({
      type: 'stress_episode_closed',
      plantId: plant.id,
      primaryCause: plant.activeStressEpisode.primaryCause,
      severityPeak: plant.activeStressEpisode.severityPeak,
      outcome: 'replanted',
      startedAtSimMin: plant.activeStressEpisode.startedAtSimMin,
      endedAtSimMin: ctx.simClockMinutes,
      factorSnapshot: buildFactorSnapshot(plant, ctx.microclimate),
    });
  }

  ctx.events.push({
    type: 'plant_harvested_or_cleared',
    plantId: plant.id,
    speciesId: plant.speciesId,
    slotIndex: plant.slotIndex,
    growthStage: plant.growthStage,
    healthState: plant.healthState,
    matureUnlocked: plant.matureUnlocked,
    simClockMinutes: ctx.simClockMinutes,
  });

  ctx.plants.splice(index, 1);
}

function stepSpaceTick(ctx: WorkingContext): void {
  ctx.simClockMinutes += BigInt(TICK_MINUTES);
  for (let i = 0; i < ctx.plants.length; i += 1) {
    const plant = ctx.plants[i]!;
    if (plant.healthState === 'dead') {
      continue;
    }
    const species = ctx.catalog[plant.speciesId]!;
    const result = stepLivingPlantTick(
      plant,
      ctx.microclimate,
      species,
      ctx.rngState,
      ctx.simClockMinutes,
    );
    ctx.plants[i] = result.plant;
    ctx.rngState = result.nextRngState;
    ctx.events.push(...result.events);
  }
}

function handleAdvanceMinutesCommand(ctx: WorkingContext, cmd: AdvanceMinutesCommand): void {
  const tickCount = cmd.minutes / TICK_MINUTES;
  for (let tick = 0; tick < tickCount; tick += 1) {
    stepSpaceTick(ctx);
  }
}

function applyCommand(ctx: WorkingContext, command: SimulationCommand): void {
  switch (command.type) {
    case 'plant':
      handlePlantCommand(ctx, command);
      return;
    case 'water':
      handleWaterCommand(ctx, command);
      return;
    case 'fertilize':
      handleFertilizeCommand(ctx, command);
      return;
    case 'treat_pests':
      handleTreatPestsCommand(ctx, command);
      return;
    case 'adjust_light':
      handleAdjustLightCommand(ctx, command);
      return;
    case 'harvest_or_clear':
      handleHarvestOrClearCommand(ctx, command);
      return;
    case 'advance_minutes':
      handleAdvanceMinutesCommand(ctx, command);
      return;
    default:
      throw new SimValidationError(
        'ERR_SIM_001',
        `Unknown command type: ${String((command as { readonly type?: unknown }).type)}`,
      );
  }
}

export function stepSimulationBatch(
  state: SimulationSpaceState,
  commands: readonly SimulationCommand[],
  catalog: SpeciesCatalog,
): SimulationBatchResult {
  const clonedPlants = validateInitialSpaceState(state, catalog);
  validateCommandBatch(commands);

  const ctx: WorkingContext = {
    maxPlantSlots: state.maxPlantSlots,
    allowedSpeciesIds: state.allowedSpeciesIds,
    microclimate: { ...state.microclimate },
    catalog,
    plants: clonedPlants,
    events: [],
    simClockMinutes: state.simClockMinutes,
    rngState: normalizeRngState(state.rngState),
  };

  for (const command of commands) {
    applyCommand(ctx, command);
  }

  const nextState: SimulationSpaceState = {
    spaceId: state.spaceId,
    environmentType: state.environmentType,
    maxPlantSlots: state.maxPlantSlots,
    ...(state.allowedSpeciesIds !== undefined
      ? { allowedSpeciesIds: [...state.allowedSpeciesIds] }
      : {}),
    simClockMinutes: ctx.simClockMinutes,
    rngState: ctx.rngState,
    microclimate: ctx.microclimate,
    plants: ctx.plants,
  };

  return {
    state: nextState,
    events: ctx.events,
  };
}
