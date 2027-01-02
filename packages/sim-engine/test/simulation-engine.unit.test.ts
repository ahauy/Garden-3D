import { describe, expect, it } from 'vitest';
import * as simEngine from '../src/index.js';
import {
  BP_MAX,
  BP_MIN,
  DIAGNOSIS_CAUSE_PRECEDENCE,
  MAX_BATCH_COMMANDS,
  MAX_BATCH_MINUTES,
  nextRngInt,
  POOR_SOIL_DEVIATION_BP,
  SimValidationError,
  TICK_MINUTES,
  buildFactorSnapshot,
  evaluateActiveCauses,
  selectDominantCause,
  stepLivingPlantTick,
  stepSimulationBatch,
  type CauseEvaluation,
  type DiagnosisCause,
  type MicroclimateState,
  type PlantInstanceState,
  type SimulationCommand,
  type SimulationSpaceState,
  type SpeciesCatalog,
  type SpeciesSimConfig,
} from '../src/index.js';

function createBaseSpecies(overrides: Partial<SpeciesSimConfig> = {}): SpeciesSimConfig {
  return {
    id: 'sp-basil',
    optimalSoilTypes: ['loamy', 'peat'],
    moistureMinBp: 4_000,
    moistureMaxBp: 7_500,
    lightMinBp: 4_500,
    lightMaxBp: 8_000,
    nutrientMinBp: 3_500,
    nutrientMaxBp: 7_500,
    pestMaxBp: 2_000,
    temperatureMinBp: 4_000,
    temperatureMaxBp: 7_000,
    moistureDecayPerTickBp: 100,
    nutrientDecayPerTickBp: 20,
    pestGrowthPerTickBp: 10,
    wiltingStressTicks: 2,
    vitalityDecayPerTickBp: 1_000,
    vitalityRecoveryPerTickBp: 500,
    stageThresholds: { sproutTicks: 2, vegetativeTicks: 4, floweringFruitingTicks: 6, matureTicks: 8 },
    ...overrides,
  };
}

function createBaseMicroclimate(overrides: Partial<MicroclimateState> = {}): MicroclimateState {
  return {
    temperatureBp: 5_500,
    humidityBp: 5_000,
    weatherExposureBp: 5_000,
    ambientLightBp: 6_000,
    ...overrides,
  };
}

function createBasePlant(overrides: Partial<PlantInstanceState> = {}): PlantInstanceState {
  return {
    id: 'plant-1',
    speciesId: 'sp-basil',
    slotIndex: 0,
    soilType: 'loamy',
    growthStage: 'seed',
    healthState: 'healthy',
    vitalityBp: BP_MAX,
    moistureBp: 6_000,
    lightBp: 6_000,
    nutrientBp: 5_500,
    pestBp: 0,
    stressTicks: 0,
    stageTicks: 0,
    matureUnlocked: false,
    activeStressEpisode: null,
    ...overrides,
  };
}

function createBaseState(overrides: Partial<SimulationSpaceState> = {}): SimulationSpaceState {
  return {
    spaceId: 'space-1',
    environmentType: 'balcony',
    maxPlantSlots: 4,
    simClockMinutes: 0n,
    rngState: 12_345n,
    microclimate: createBaseMicroclimate(),
    plants: [],
    ...overrides,
  };
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object') {
    Object.freeze(value);
    for (const key of Object.keys(value as Record<string, unknown>)) {
      deepFreeze((value as Record<string, unknown>)[key]);
    }
  }
  return value;
}

function expectSimError(fn: () => unknown, code: 'ERR_SIM_001' | 'ERR_SPACE_002'): void {
  try {
    fn();
    expect.unreachable(`Expected SimValidationError(${code})`);
  } catch (error) {
    expect(error).toBeInstanceOf(SimValidationError);
    expect((error as SimValidationError).code).toBe(code);
  }
}

describe('TC-SIM-04: Batch, space, and catalog validation invariants (REQ-SIM-004)', () => {
  const catalog: SpeciesCatalog = { 'sp-basil': createBaseSpecies() };

  it('rejects > 100 commands, invalid advance_minutes, and > 10,080 cumulative minutes with ERR_SIM_001', () => {
    const state = createBaseState();
    const tooMany: SimulationCommand[] = Array.from({ length: MAX_BATCH_COMMANDS + 1 }, () => ({
      type: 'advance_minutes',
      minutes: TICK_MINUTES,
    }));
    expectSimError(() => stepSimulationBatch(state, tooMany, catalog), 'ERR_SIM_001');

    for (const minutes of [0, -10, 5, 15, 10.5, Number.NaN]) {
      expectSimError(() => stepSimulationBatch(state, [{ type: 'advance_minutes', minutes }], catalog), 'ERR_SIM_001');
    }

    expectSimError(
      () => stepSimulationBatch(state, [{ type: 'advance_minutes', minutes: 6_000 }, { type: 'advance_minutes', minutes: 4_090 }], catalog),
      'ERR_SIM_001',
    );

    const exactCmds: SimulationCommand[] = Array.from({ length: MAX_BATCH_COMMANDS }, () => ({
      type: 'advance_minutes',
      minutes: TICK_MINUTES,
    }));
    expect(stepSimulationBatch(state, exactCmds, catalog).state.simClockMinutes).toBe(1_000n);
    expect(stepSimulationBatch(state, [{ type: 'advance_minutes', minutes: MAX_BATCH_MINUTES }], catalog).state.simClockMinutes).toBe(10_080n);
  });

  it('validates maxPlantSlots (ERR_SPACE_002), simClockMinutes, microclimate, initial plants, species config, and unknown commands', () => {
    for (const badSlots of [0, -1, 17, 2.5]) {
      expectSimError(() => stepSimulationBatch(createBaseState({ maxPlantSlots: badSlots }), [], catalog), 'ERR_SPACE_002');
    }

    const spaceErrStates: SimulationSpaceState[] = [
      createBaseState({ plants: [createBasePlant({ slotIndex: 4 })] }),
      createBaseState({ plants: [createBasePlant({ id: 'p1', slotIndex: 1 }), createBasePlant({ id: 'p2', slotIndex: 1 })] }),
    ];
    for (const badState of spaceErrStates) {
      expectSimError(() => stepSimulationBatch(badState, [], catalog), 'ERR_SPACE_002');
    }

    const simErrStates: SimulationSpaceState[] = [
      createBaseState({ simClockMinutes: -10n }),
      createBaseState({ microclimate: createBaseMicroclimate({ temperatureBp: 10_001 }) }),
      createBaseState({ plants: [createBasePlant({ id: ' ' })] }),
      createBaseState({ plants: [createBasePlant({ id: 'dup', slotIndex: 0 }), createBasePlant({ id: 'dup', slotIndex: 1 })] }),
      createBaseState({ plants: [createBasePlant({ speciesId: 'missing' })] }),
      createBaseState({ plants: [createBasePlant({ moistureBp: -1 })] }),
      createBaseState({ plants: [createBasePlant({ stressTicks: -1 })] }),
    ];
    for (const badState of simErrStates) {
      expectSimError(() => stepSimulationBatch(badState, [], catalog), 'ERR_SIM_001');
    }

    const invalidSpecies: SpeciesSimConfig[] = [
      createBaseSpecies({ moistureMinBp: 8_000, moistureMaxBp: 4_000 }),
      createBaseSpecies({ pestMaxBp: 10_001 }),
      createBaseSpecies({ wiltingStressTicks: -1 }),
      createBaseSpecies({ optimalSoilTypes: ['volcanic' as unknown as 'loamy'] }),
      createBaseSpecies({ stageThresholds: { sproutTicks: 0, vegetativeTicks: 4, floweringFruitingTicks: 6, matureTicks: 8 } }),
      createBaseSpecies({ stageThresholds: { sproutTicks: 4, vegetativeTicks: 4, floweringFruitingTicks: 6, matureTicks: 8 } }),
    ];
    for (const badSpecies of invalidSpecies) {
      expectSimError(
        () => stepSimulationBatch(createBaseState({ plants: [createBasePlant()] }), [], { 'sp-basil': badSpecies }),
        'ERR_SIM_001',
      );
    }

    expectSimError(
      () => stepSimulationBatch(createBaseState(), [{ type: 'unknown_cmd' } as unknown as SimulationCommand], catalog),
      'ERR_SIM_001',
    );
  });
});

describe('TC-SIM-05: plant command validation and suboptimal soil planting (REQ-SIM-005)', () => {
  const catalog: SpeciesCatalog = { 'sp-basil': createBaseSpecies() };

  it('plants valid species in optimal or suboptimal soil cleanly as seed/healthy and triggers poor_soil on tick', () => {
    const state = createBaseState({ allowedSpeciesIds: ['sp-basil'] });
    const planted = stepSimulationBatch(
      state,
      [
        { type: 'plant', plantId: 'p-sub', speciesId: 'sp-basil', slotIndex: 2, soilType: 'chalky' },
        { type: 'plant', plantId: 'p-opt', speciesId: 'sp-basil', slotIndex: 0, soilType: 'loamy' },
      ],
      catalog,
    );

    expect(planted.state.plants.map((p) => p.slotIndex)).toEqual([0, 2]);
    const subPlant = planted.state.plants[1]!;
    expect(subPlant).toMatchObject({
      growthStage: 'seed',
      healthState: 'healthy',
      vitalityBp: BP_MAX,
      lightBp: state.microclimate.ambientLightBp,
      moistureBp: 5_750,
      nutrientBp: 5_500,
      pestBp: BP_MIN,
      matureUnlocked: false,
    });

    const ticked = stepSimulationBatch(planted.state, [{ type: 'advance_minutes', minutes: 10 }], catalog);
    expect(ticked.state.plants[0]!.healthState).toBe('healthy');
    expect(ticked.state.plants[1]!.healthState).toBe('stressed');
    expect(ticked.state.plants[1]!.activeStressEpisode?.primaryCause).toBe('poor_soil');
    expect(ticked.state.plants[1]!.activeStressEpisode?.factorSnapshot.soilPhTenths).toBe(78);
  });

  it('rejects invalid slot, occupied slot, unknown soil (ERR_SPACE_002), and invalid plantId/species/allowedSpeciesIds (ERR_SIM_001)', () => {
    const state = createBaseState({
      allowedSpeciesIds: ['sp-basil'],
      plants: [createBasePlant({ id: 'p-existing', slotIndex: 1 })],
    });
    const extendedCatalog: SpeciesCatalog = { ...catalog, 'sp-mint': createBaseSpecies({ id: 'sp-mint' }) };

    const spaceErrCmds: SimulationCommand[] = [
      { type: 'plant', plantId: 'p-new', speciesId: 'sp-basil', slotIndex: -1, soilType: 'loamy' },
      { type: 'plant', plantId: 'p-new', speciesId: 'sp-basil', slotIndex: 4, soilType: 'loamy' },
      { type: 'plant', plantId: 'p-new', speciesId: 'sp-basil', slotIndex: 1, soilType: 'loamy' },
      { type: 'plant', plantId: 'p-new', speciesId: 'sp-basil', slotIndex: 0, soilType: 'silt' as unknown as 'loamy' },
    ];
    for (const cmd of spaceErrCmds) {
      expectSimError(() => stepSimulationBatch(state, [cmd], extendedCatalog), 'ERR_SPACE_002');
    }

    const simErrCmds: SimulationCommand[] = [
      { type: 'plant', plantId: '', speciesId: 'sp-basil', slotIndex: 0, soilType: 'loamy' },
      { type: 'plant', plantId: 'p-existing', speciesId: 'sp-basil', slotIndex: 0, soilType: 'loamy' },
      { type: 'plant', plantId: 'p-new', speciesId: 'toString', slotIndex: 0, soilType: 'loamy' },
      { type: 'plant', plantId: 'p-new', speciesId: 'sp-mint', slotIndex: 0, soilType: 'loamy' },
    ];
    for (const cmd of simErrCmds) {
      expectSimError(() => stepSimulationBatch(state, [cmd], extendedCatalog), 'ERR_SIM_001');
    }
  });
});

describe('TC-SIM-06: Care commands and harvest_or_clear (REQ-SIM-006)', () => {
  const catalog: SpeciesCatalog = { 'sp-basil': createBaseSpecies() };

  it('applies water, fertilize, treat_pests, and adjust_light with [0..10000] clamping', () => {
    const state = createBaseState({
      plants: [createBasePlant({ moistureBp: 8_000, nutrientBp: 9_000, pestBp: 1_200, lightBp: 5_000 })],
    });
    const result = stepSimulationBatch(
      state,
      [
        { type: 'water', plantId: 'plant-1', amountBp: 5_000 },
        { type: 'fertilize', plantId: 'plant-1', amountBp: 2_500 },
        { type: 'treat_pests', plantId: 'plant-1', amountBp: 2_000 },
        { type: 'adjust_light', plantId: 'plant-1', targetLightBp: -0 },
      ],
      catalog,
    );

    const plant = result.state.plants[0]!;
    expect(plant.moistureBp).toBe(10_000);
    expect(plant.nutrientBp).toBe(10_000);
    expect(plant.pestBp).toBe(0);
    expect(Object.is(plant.lightBp, 0)).toBe(true);
  });

  it('rejects out-of-range payloads, missing plants, and dead plant care targets with ERR_SIM_001', () => {
    const state = createBaseState({
      plants: [
        createBasePlant({ id: 'alive-1' }),
        createBasePlant({ id: 'dead-1', slotIndex: 1, healthState: 'dead', vitalityBp: 0 }),
      ],
    });
    const invalidCmds: SimulationCommand[] = [
      { type: 'water', plantId: 'alive-1', amountBp: -1 },
      { type: 'fertilize', plantId: 'alive-1', amountBp: 10_001 },
      { type: 'treat_pests', plantId: 'alive-1', amountBp: 1.5 },
      { type: 'adjust_light', plantId: 'alive-1', targetLightBp: -5 },
      { type: 'water', plantId: 'missing', amountBp: 100 },
      { type: 'water', plantId: 'dead-1', amountBp: 100 },
      { type: 'fertilize', plantId: 'dead-1', amountBp: 100 },
      { type: 'treat_pests', plantId: 'dead-1', amountBp: 100 },
      { type: 'adjust_light', plantId: 'dead-1', targetLightBp: 5_000 },
      { type: 'harvest_or_clear', plantId: 'missing' },
    ];
    for (const cmd of invalidCmds) {
      expectSimError(() => stepSimulationBatch(state, [cmd], catalog), 'ERR_SIM_001');
    }
  });

  it('harvest_or_clear closes open StressEpisode as replanted, clears dead plants, and frees slot', () => {
    const stressedPlant = createBasePlant({
      id: 'p-stressed',
      slotIndex: 0,
      healthState: 'stressed',
      activeStressEpisode: {
        primaryCause: 'underwater',
        severityPeak: 'stressed',
        startedAtSimMin: 20n,
        factorSnapshot: buildFactorSnapshot(createBasePlant(), createBaseMicroclimate()),
      },
    });
    const deadPlant = createBasePlant({
      id: 'p-dead',
      slotIndex: 1,
      healthState: 'dead',
      vitalityBp: 0,
      matureUnlocked: true,
      growthStage: 'mature',
    });
    const state = createBaseState({ simClockMinutes: 50n, plants: [stressedPlant, deadPlant] });

    const result = stepSimulationBatch(
      state,
      [
        { type: 'harvest_or_clear', plantId: 'p-stressed' },
        { type: 'harvest_or_clear', plantId: 'p-dead' },
        { type: 'plant', plantId: 'p-replanted', speciesId: 'sp-basil', slotIndex: 0, soilType: 'loamy' },
      ],
      catalog,
    );

    expect(result.state.plants.map((p) => p.id)).toEqual(['p-replanted']);
    expect(result.events).toEqual([
      {
        type: 'stress_episode_closed',
        plantId: 'p-stressed',
        primaryCause: 'underwater',
        severityPeak: 'stressed',
        outcome: 'replanted',
        startedAtSimMin: 20n,
        endedAtSimMin: 50n,
        factorSnapshot: buildFactorSnapshot(stressedPlant, state.microclimate),
      },
      {
        type: 'plant_harvested_or_cleared',
        plantId: 'p-stressed',
        speciesId: 'sp-basil',
        slotIndex: 0,
        growthStage: 'seed',
        healthState: 'stressed',
        matureUnlocked: false,
        simClockMinutes: 50n,
      },
      {
        type: 'plant_harvested_or_cleared',
        plantId: 'p-dead',
        speciesId: 'sp-basil',
        slotIndex: 1,
        growthStage: 'mature',
        healthState: 'dead',
        matureUnlocked: true,
        simClockMinutes: 50n,
      },
    ]);
  });
});

describe('TC-SIM-07: Microclimate and soil tick dynamics (REQ-SIM-007)', () => {
  it('applies soil retention, humidity, exposure, and deterministic PRNG jitter with integer clamping', () => {
    const species = createBaseSpecies({
      optimalSoilTypes: ['loamy', 'sandy', 'clay'],
      moistureDecayPerTickBp: 100,
      pestGrowthPerTickBp: 40,
    });
    const micro = createBaseMicroclimate({ humidityBp: 2_000, weatherExposureBp: 8_000 });
    const seed = 777n;

    const sandy = stepLivingPlantTick(createBasePlant({ soilType: 'sandy', moistureBp: 6_000 }), micro, species, seed, 10n);
    const loamy = stepLivingPlantTick(createBasePlant({ soilType: 'loamy', moistureBp: 6_000 }), micro, species, seed, 10n);
    const clay = stepLivingPlantTick(createBasePlant({ soilType: 'clay', moistureBp: 6_000 }), micro, species, seed, 10n);

    expect(sandy.plant.moistureBp).toBeLessThan(loamy.plant.moistureBp);
    expect(loamy.plant.moistureBp).toBeLessThan(clay.plant.moistureBp);
    expect(sandy.nextRngState).toBe(loamy.nextRngState);
    expect(sandy.plant.pestBp).toBeGreaterThan(0);

    let negativeJitterSeed = 0n;
    while (nextRngInt(negativeJitterSeed, -10, 10).value > -4) {
      negativeJitterSeed += 1n;
    }
    const zeroDrainSpecies = createBaseSpecies({
      optimalSoilTypes: ['clay'],
      moistureDecayPerTickBp: 0,
      pestGrowthPerTickBp: 0,
    });
    const clampedTick = stepLivingPlantTick(
      createBasePlant({ soilType: 'clay', moistureBp: 6_000, pestBp: 0 }),
      createBaseMicroclimate({ humidityBp: 10_000, weatherExposureBp: 0 }),
      zeroDrainSpecies,
      negativeJitterSeed,
      10n,
    );
    expect(clampedTick.plant.moistureBp).toBe(6_000);
    expect(clampedTick.plant.pestBp).toBe(0);
  });

  it('skips dead plants without advancing rngState or mutating factors', () => {
    const catalog: SpeciesCatalog = { 'sp-basil': createBaseSpecies() };
    const deadPlant = createBasePlant({ healthState: 'dead', vitalityBp: 0, moistureBp: 5_000, stageTicks: 3, stressTicks: 5 });
    const result = stepSimulationBatch(createBaseState({ plants: [deadPlant], rngState: 999n }), [{ type: 'advance_minutes', minutes: 30 }], catalog);

    expect(result.state.simClockMinutes).toBe(30n);
    expect(result.state.rngState).toBe(999n);
    expect(result.state.plants[0]).toEqual(deadPlant);
    expect(result.events).toEqual([]);
  });
});

describe('TC-SIM-08: All 9 DiagnosisCause rules, max deviation, and tie-break precedence (REQ-SIM-008)', () => {
  const species = createBaseSpecies();

  it('triggers every one of the 9 DiagnosisCause values accurately', () => {
    const cases: readonly {
      readonly expected: DiagnosisCause;
      readonly plant?: Partial<PlantInstanceState>;
      readonly micro?: Partial<MicroclimateState>;
      readonly expectedDeviation: number;
    }[] = [
      { expected: 'overwater', plant: { moistureBp: 8_200 }, expectedDeviation: 700 },
      { expected: 'underwater', plant: { moistureBp: 3_100 }, expectedDeviation: 900 },
      { expected: 'thermal_stress', micro: { temperatureBp: 7_800 }, expectedDeviation: 800 },
      { expected: 'thermal_stress', micro: { temperatureBp: 3_200 }, expectedDeviation: 800 },
      { expected: 'sunburn', plant: { lightBp: 8_600 }, expectedDeviation: 600 },
      { expected: 'low_light', plant: { lightBp: 4_000 }, expectedDeviation: 500 },
      { expected: 'nutrient_burn', plant: { nutrientBp: 8_400 }, expectedDeviation: 900 },
      { expected: 'nutrient_deficit', plant: { nutrientBp: 2_500 }, expectedDeviation: 1_000 },
      { expected: 'pest_infestation', plant: { pestBp: 3_100 }, expectedDeviation: 1_100 },
      { expected: 'poor_soil', plant: { soilType: 'chalky' }, expectedDeviation: POOR_SOIL_DEVIATION_BP },
    ];

    for (const item of cases) {
      const causes = evaluateActiveCauses(createBasePlant(item.plant), createBaseMicroclimate(item.micro), species);
      expect(causes).toEqual([{ cause: item.expected, deviationBp: item.expectedDeviation }]);
      expect(selectDominantCause(causes)?.cause).toBe(item.expected);
    }

    expect(evaluateActiveCauses(createBasePlant(), createBaseMicroclimate(), species)).toEqual([]);
    expect(selectDominantCause([])).toBeNull();
  });

  it('selects largest deviation first and breaks exact ties by DIAGNOSIS_CAUSE_PRECEDENCE', () => {
    expect(
      selectDominantCause([
        { cause: 'overwater', deviationBp: 500 },
        { cause: 'poor_soil', deviationBp: 1_500 },
        { cause: 'low_light', deviationBp: 900 },
      ]),
    ).toEqual({ cause: 'poor_soil', deviationBp: 1_500 });

    const allTiedReversed: CauseEvaluation[] = [...DIAGNOSIS_CAUSE_PRECEDENCE]
      .reverse()
      .map((cause) => ({ cause, deviationBp: 1_500 }));
    expect(selectDominantCause(allTiedReversed)?.cause).toBe('overwater');

    for (let i = 0; i < DIAGNOSIS_CAUSE_PRECEDENCE.length - 1; i += 1) {
      const higher = DIAGNOSIS_CAUSE_PRECEDENCE[i]!;
      const lower = DIAGNOSIS_CAUSE_PRECEDENCE[i + 1]!;
      expect(selectDominantCause([{ cause: lower, deviationBp: 800 }, { cause: higher, deviationBp: 800 }])?.cause).toBe(higher);
      expect(selectDominantCause([{ cause: higher, deviationBp: 800 }, { cause: lower, deviationBp: 800 }])?.cause).toBe(higher);
    }
  });
});

describe('TC-SIM-09: Dual Health lifecycle and deduplicated single-open StressEpisode (REQ-SIM-009)', () => {
  it('escalates healthy -> stressed -> wilting -> dead with single open episode and zero duplicate opened events', () => {
    const species = createBaseSpecies({
      moistureDecayPerTickBp: 0,
      nutrientDecayPerTickBp: 0,
      pestGrowthPerTickBp: 0,
      wiltingStressTicks: 2,
      vitalityDecayPerTickBp: 2_500,
    });
    const result = stepSimulationBatch(
      createBaseState({ plants: [createBasePlant({ moistureBp: 2_000 })] }),
      [{ type: 'advance_minutes', minutes: 50 }],
      { 'sp-basil': species },
    );

    const plant = result.state.plants[0]!;
    expect(plant).toMatchObject({ healthState: 'dead', vitalityBp: 0, activeStressEpisode: null });
    expect(result.events).toEqual([
      expect.objectContaining({ type: 'stress_episode_opened', primaryCause: 'underwater', severityPeak: 'stressed', simClockMinutes: 10n }),
      expect.objectContaining({ type: 'stress_episode_escalated', primaryCause: 'underwater', previousSeverity: 'stressed', severityPeak: 'wilting', simClockMinutes: 30n }),
      expect.objectContaining({ type: 'stress_episode_closed', primaryCause: 'underwater', severityPeak: 'dead', outcome: 'died', startedAtSimMin: 10n, endedAtSimMin: 40n }),
    ]);
  });

  it('supports wilting -> stressed -> healthy recovery, partial-recovery re-stress without downgrade, and cause switching', () => {
    const species = createBaseSpecies({
      moistureDecayPerTickBp: 0,
      nutrientDecayPerTickBp: 0,
      pestGrowthPerTickBp: 0,
      wiltingStressTicks: 1,
      vitalityDecayPerTickBp: 1_000,
      vitalityRecoveryPerTickBp: 500,
    });
    const catalog: SpeciesCatalog = { 'sp-basil': species };
    const wilting = stepSimulationBatch(
      createBaseState({ plants: [createBasePlant({ moistureBp: 2_000 })] }),
      [{ type: 'advance_minutes', minutes: 20 }],
      catalog,
    );
    expect(wilting.state.plants[0]!.healthState).toBe('wilting');

    const step1 = stepSimulationBatch(
      wilting.state,
      [{ type: 'water', plantId: 'plant-1', amountBp: 4_000 }, { type: 'advance_minutes', minutes: 10 }],
      catalog,
    );
    expect(step1.state.plants[0]!.healthState).toBe('stressed');
    expect(step1.state.plants[0]!.activeStressEpisode?.severityPeak).toBe('wilting');
    expect(step1.events).toEqual([]);

    const reStressed = stepSimulationBatch(
      { ...step1.state, plants: [{ ...step1.state.plants[0]!, moistureBp: 2_000, stressTicks: 0 }] },
      [{ type: 'advance_minutes', minutes: 10 }],
      catalog,
    );
    expect(reStressed.state.plants[0]!.healthState).toBe('stressed');
    expect(reStressed.state.plants[0]!.activeStressEpisode?.severityPeak).toBe('wilting');
    expect(reStressed.events).toEqual([]);

    const recovered = stepSimulationBatch(
      reStressed.state,
      [{ type: 'water', plantId: 'plant-1', amountBp: 4_000 }, { type: 'advance_minutes', minutes: 10 }],
      catalog,
    );
    expect(recovered.state.plants[0]!).toMatchObject({ healthState: 'healthy', stressTicks: 0, activeStressEpisode: null });
    expect(recovered.events).toEqual([
      expect.objectContaining({ type: 'stress_episode_closed', primaryCause: 'underwater', severityPeak: 'wilting', outcome: 'recovered' }),
    ]);

    const switching = stepSimulationBatch(
      wilting.state,
      [
        { type: 'water', plantId: 'plant-1', amountBp: 4_000 },
        { type: 'adjust_light', plantId: 'plant-1', targetLightBp: 1_000 },
        { type: 'advance_minutes', minutes: 10 },
      ],
      catalog,
    );
    expect(switching.events).toEqual([
      expect.objectContaining({ type: 'stress_episode_closed', primaryCause: 'underwater', outcome: 'recovered' }),
      expect.objectContaining({ type: 'stress_episode_opened', primaryCause: 'low_light', severityPeak: 'wilting' }),
    ]);
  });

  it('handles instant lethal stress from healthy and stressed recovery with null activeStressEpisode', () => {
    const catalog: SpeciesCatalog = {
      'sp-basil': createBaseSpecies({
        moistureDecayPerTickBp: 0,
        nutrientDecayPerTickBp: 0,
        pestGrowthPerTickBp: 0,
        vitalityDecayPerTickBp: 10_000,
      }),
    };

    const instantDead = stepSimulationBatch(
      createBaseState({ plants: [createBasePlant({ moistureBp: 1_000 })] }),
      [{ type: 'advance_minutes', minutes: 10 }],
      catalog,
    );
    expect(instantDead.state.plants[0]!).toMatchObject({ healthState: 'dead', activeStressEpisode: null });
    expect(instantDead.events.map((e) => e.type)).toEqual(['stress_episode_opened', 'stress_episode_closed']);
    expect(instantDead.events[1]).toMatchObject({ severityPeak: 'dead', outcome: 'died' });

    const stressedNoEpisode = stepSimulationBatch(
      createBaseState({ plants: [createBasePlant({ healthState: 'stressed', activeStressEpisode: null, stressTicks: 1 })] }),
      [{ type: 'advance_minutes', minutes: 10 }],
      catalog,
    );
    expect(stressedNoEpisode.state.plants[0]!.healthState).toBe('healthy');
    expect(stressedNoEpisode.events).toEqual([]);
  });
});

describe('TC-SIM-10: Growth lifecycle and permanent matureUnlocked (REQ-SIM-010)', () => {
  it('advances seed -> sprout -> vegetative -> flowering_fruiting -> mature only while healthy and preserves matureUnlocked', () => {
    const catalog: SpeciesCatalog = {
      'sp-basil': createBaseSpecies({
        moistureDecayPerTickBp: 0,
        nutrientDecayPerTickBp: 0,
        pestGrowthPerTickBp: 0,
        wiltingStressTicks: 2,
        vitalityDecayPerTickBp: 1_000,
        stageThresholds: { sproutTicks: 1, vegetativeTicks: 2, floweringFruitingTicks: 3, matureTicks: 4 },
      }),
    };

    const t1 = stepSimulationBatch(createBaseState({ plants: [createBasePlant()] }), [{ type: 'advance_minutes', minutes: 10 }], catalog);
    expect(t1.state.plants[0]!).toMatchObject({ growthStage: 'sprout', stageTicks: 1 });

    const stressed = stepSimulationBatch(
      t1.state,
      [{ type: 'adjust_light', plantId: 'plant-1', targetLightBp: 1_000 }, { type: 'advance_minutes', minutes: 20 }],
      catalog,
    );
    expect(stressed.state.plants[0]!).toMatchObject({ healthState: 'stressed', stageTicks: 1 });

    const matured = stepSimulationBatch(
      stressed.state,
      [{ type: 'adjust_light', plantId: 'plant-1', targetLightBp: 6_000 }, { type: 'advance_minutes', minutes: 50 }],
      catalog,
    );
    expect(matured.state.plants[0]!).toMatchObject({ growthStage: 'mature', matureUnlocked: true, healthState: 'healthy' });
    expect(matured.events.filter((e) => e.type === 'plant_matured')).toHaveLength(1);
    expect(matured.events.filter((e) => e.type === 'plant_stage_changed').map((e) => `${e.fromStage}->${e.toStage}`)).toEqual([
      'sprout->vegetative',
      'vegetative->flowering_fruiting',
      'flowering_fruiting->mature',
    ]);

    const killedMature = stepSimulationBatch(
      { ...matured.state, plants: [{ ...matured.state.plants[0]!, vitalityBp: 1_000 }] },
      [{ type: 'adjust_light', plantId: 'plant-1', targetLightBp: 500 }, { type: 'advance_minutes', minutes: 10 }],
      catalog,
    );
    expect(killedMature.state.plants[0]!).toMatchObject({ healthState: 'dead', growthStage: 'mature', matureUnlocked: true });
  });
});

describe('TC-SIM-11 & TC-SIM-12: Deep immutability, bit-identical 7-day replay, < 100ms benchmark, and barrel exports', () => {
  it('never mutates deeply frozen inputs and replays 10,080 minutes across 16 plants bit-identically in < 100ms', () => {
    const catalog: SpeciesCatalog = deepFreeze({
      'sp-basil': createBaseSpecies({
        moistureDecayPerTickBp: 4,
        nutrientDecayPerTickBp: 2,
        pestGrowthPerTickBp: 1,
        stageThresholds: { sproutTicks: 100, vegetativeTicks: 300, floweringFruitingTicks: 600, matureTicks: 900 },
      }),
    });
    const plants = Array.from({ length: 16 }, (_, slotIndex) =>
      createBasePlant({
        id: `plant-${String(slotIndex)}`,
        slotIndex,
        soilType: slotIndex % 2 === 0 ? 'loamy' : 'peat',
        moistureBp: 7_000,
        nutrientBp: 7_000,
      }),
    );
    const frozenState = deepFreeze(createBaseState({ maxPlantSlots: 16, rngState: 987_654_321_012_345n, plants }));
    const frozenCommands: readonly SimulationCommand[] = deepFreeze([
      { type: 'water', plantId: 'plant-0', amountBp: 200 },
      { type: 'advance_minutes', minutes: MAX_BATCH_MINUTES },
    ]);

    const startMs = performance.now();
    const runA = stepSimulationBatch(frozenState, frozenCommands, catalog);
    const elapsedMs = performance.now() - startMs;
    const runB = stepSimulationBatch(frozenState, frozenCommands, catalog);

    expect(runA).toEqual(runB);
    expect(runA.state.simClockMinutes).toBe(10_080n);
    expect(runA.state.plants).toHaveLength(16);
    expect(elapsedMs).toBeLessThan(100);
  });

  it('exports complete public API surface from package barrel (TC-SIM-12)', () => {
    const expectedRuntimeExports = [
      'BP_MIN', 'BP_MAX', 'isBasisPoints', 'assertBasisPoints', 'clampBasisPoints', 'addBasisPoints', 'scaleBasisPoints',
      'normalizeRngState', 'nextRngValue', 'nextRngInt',
      'SOIL_TYPES', 'SOIL_PROFILES', 'isSoilType', 'getSoilProfile', 'formatPhTenths',
      'TICK_MINUTES', 'MAX_BATCH_COMMANDS', 'MAX_BATCH_MINUTES', 'MAX_PLANT_SLOTS', 'POOR_SOIL_DEVIATION_BP',
      'SPACE_ENVIRONMENT_TYPES', 'GROWTH_STAGES', 'HEALTH_STATES', 'DIAGNOSIS_CAUSE_PRECEDENCE',
      'DIAGNOSIS_SEVERITIES', 'STRESS_EPISODE_OUTCOMES', 'SimValidationError',
      'buildFactorSnapshot', 'evaluateActiveCauses', 'selectDominantCause', 'stepLivingPlantTick', 'stepSimulationBatch',
    ] as const;

    for (const key of expectedRuntimeExports) {
      expect(simEngine[key], `Missing export ${key}`).toBeDefined();
    }
  });
});
