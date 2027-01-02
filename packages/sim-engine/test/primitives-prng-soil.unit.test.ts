import { describe, expect, it } from 'vitest';
import {
  addBasisPoints,
  assertBasisPoints,
  BP_MAX,
  BP_MIN,
  clampBasisPoints,
  isBasisPoints,
  scaleBasisPoints,
} from '../src/basis-points.js';
import { nextRngInt, nextRngValue, normalizeRngState } from '../src/prng.js';
import {
  formatPhTenths,
  getSoilProfile,
  isSoilType,
  SOIL_PROFILES,
  SOIL_TYPES,
} from '../src/soil.js';
import {
  DIAGNOSIS_CAUSE_PRECEDENCE,
  GROWTH_STAGES,
  HEALTH_STATES,
  MAX_BATCH_COMMANDS,
  MAX_BATCH_MINUTES,
  MAX_PLANT_SLOTS,
  POOR_SOIL_DEVIATION_BP,
  SimValidationError,
  SOIL_TYPES as TYPES_SOIL_TYPES,
  SPACE_ENVIRONMENT_TYPES,
  TICK_MINUTES,
} from '../src/types.js';

const INT64_MIN = -(1n << 63n);
const INT64_MAX = (1n << 63n) - 1n;

describe('TC-SIM-01: Integer basis-point primitives (REQ-SIM-001)', () => {
  it('preserves existing L1 exports and guards', () => {
    expect(BP_MIN).toBe(0);
    expect(BP_MAX).toBe(10_000);
    expect(isBasisPoints(0)).toBe(true);
    expect(isBasisPoints(10_000)).toBe(true);
    expect(isBasisPoints(-1)).toBe(false);
    expect(isBasisPoints(10_001)).toBe(false);
    expect(isBasisPoints(1.5)).toBe(false);
    expect(isBasisPoints('5000')).toBe(false);
    expect(assertBasisPoints(4_200)).toBe(4_200);
    expect(Object.is(assertBasisPoints(-0), 0)).toBe(true);
    expect(() => assertBasisPoints(-1)).toThrow(RangeError);
  });

  it('clamps integer values to [0..10000] and normalizes -0 to 0', () => {
    expect(clampBasisPoints(-5_000)).toBe(0);
    expect(clampBasisPoints(-1)).toBe(0);
    expect(Object.is(clampBasisPoints(-0), 0)).toBe(true);
    expect(clampBasisPoints(0)).toBe(0);
    expect(clampBasisPoints(1)).toBe(1);
    expect(clampBasisPoints(6_500)).toBe(6_500);
    expect(clampBasisPoints(10_000)).toBe(10_000);
    expect(clampBasisPoints(10_001)).toBe(10_000);
    expect(clampBasisPoints(999_999)).toBe(10_000);
  });

  it('rejects non-integers and unsafe integers in clampBasisPoints', () => {
    for (const invalid of [
      0.1,
      -0.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      Number.MAX_SAFE_INTEGER + 1,
      Number.MIN_SAFE_INTEGER - 1,
    ]) {
      expect(() => clampBasisPoints(invalid)).toThrow(RangeError);
    }
  });

  it('adds signed integer deltas to valid basis points and clamps to [0..10000]', () => {
    expect(addBasisPoints(5_000, 1_500)).toBe(6_500);
    expect(addBasisPoints(9_000, 2_500)).toBe(10_000);
    expect(addBasisPoints(1_000, -2_500)).toBe(0);
    expect(Object.is(addBasisPoints(0, -0), 0)).toBe(true);
  });

  it('rejects invalid base, non-integer, or unsafe integer delta in addBasisPoints', () => {
    expect(() => addBasisPoints(-1, 100)).toThrow(RangeError);
    expect(() => addBasisPoints(10_001, 100)).toThrow(RangeError);
    expect(() => addBasisPoints(5_000, 12.5)).toThrow(RangeError);
    expect(() => addBasisPoints(5_000, Number.NaN)).toThrow(RangeError);
    expect(() => addBasisPoints(5_000, Number.MAX_SAFE_INTEGER + 1)).toThrow(RangeError);
  });

  it('scales integers by basis-point multipliers with truncation toward zero, BigInt exactness, and -0 normalization', () => {
    expect(scaleBasisPoints(1_000, 10_000)).toBe(1_000);
    expect(scaleBasisPoints(1_000, 12_500)).toBe(1_250);
    expect(scaleBasisPoints(1_000, 7_500)).toBe(750);
    expect(scaleBasisPoints(333, 3_333)).toBe(110);
    expect(scaleBasisPoints(-333, 3_333)).toBe(-110);
    expect(Object.is(scaleBasisPoints(-1, 5_000), 0)).toBe(true);
    expect(Object.is(scaleBasisPoints(0, 10_000), 0)).toBe(true);
    expect(scaleBasisPoints(10_000, 15_000)).toBe(15_000);
    expect(scaleBasisPoints(Number.MAX_SAFE_INTEGER, 5_000)).toBe(4_503_599_627_370_495);
    expect(scaleBasisPoints(Number.MIN_SAFE_INTEGER, 5_000)).toBe(-4_503_599_627_370_495);
    expect(scaleBasisPoints(Number.MAX_SAFE_INTEGER, 9_999)).toBe(9_006_298_534_815_516);
    expect(scaleBasisPoints(Number.MIN_SAFE_INTEGER, 9_999)).toBe(-9_006_298_534_815_516);
  });

  it('rejects non-integers, unsafe integer inputs, and unsafe scaled results in scaleBasisPoints', () => {
    expect(() => scaleBasisPoints(10.5, 10_000)).toThrow(RangeError);
    expect(() => scaleBasisPoints(100, 0.5)).toThrow(RangeError);
    expect(() => scaleBasisPoints(Number.POSITIVE_INFINITY, 10_000)).toThrow(RangeError);
    expect(() => scaleBasisPoints(100, Number.NaN)).toThrow(RangeError);
    expect(() => scaleBasisPoints(Number.MAX_SAFE_INTEGER + 1, 10_000)).toThrow(RangeError);
    expect(() => scaleBasisPoints(100, Number.MAX_SAFE_INTEGER + 1)).toThrow(RangeError);
    expect(() => scaleBasisPoints(Number.MAX_SAFE_INTEGER, 20_000)).toThrow(RangeError);
    expect(() => scaleBasisPoints(Number.MIN_SAFE_INTEGER, 20_000)).toThrow(RangeError);
  });
});

describe('TC-SIM-02: SplitMix64 signed 64-bit BigInt PRNG (REQ-SIM-002)', () => {
  it('normalizes arbitrary BigInt seeds into signed 64-bit PostgreSQL bigint bounds', () => {
    expect(normalizeRngState(0n)).toBe(0n);
    expect(normalizeRngState(INT64_MAX)).toBe(INT64_MAX);
    expect(normalizeRngState(INT64_MIN)).toBe(INT64_MIN);
    expect(normalizeRngState(INT64_MAX + 1n)).toBe(INT64_MIN);
    expect(normalizeRngState(INT64_MIN - 1n)).toBe(INT64_MAX);
  });

  it('produces bit-identical sequences from the same seed and keeps nextState in signed 64-bit bounds', () => {
    const runSequence = (seed: bigint, count: number) => {
      let state = seed;
      const values: bigint[] = [];
      for (let i = 0; i < count; i += 1) {
        const step = nextRngValue(state);
        expect(step.nextState >= INT64_MIN && step.nextState <= INT64_MAX).toBe(true);
        expect(step.value >= 0n && step.value <= 0xffff_ffff_ffff_ffffn).toBe(true);
        values.push(step.value);
        state = step.nextState;
      }
      return { values, finalState: state };
    };

    const runA = runSequence(42n, 64);
    const runB = runSequence(42n, 64);
    const runDifferent = runSequence(43n, 64);

    expect(runA).toEqual(runB);
    expect(runA.values).not.toEqual(runDifferent.values);
  });

  it('produces deterministic bounded integers in [min..max] across negative, zero, and positive spans', () => {
    let state = -123_456_789_012_345n;
    const seen = new Set<number>();
    for (let i = 0; i < 400; i += 1) {
      const step = nextRngInt(state, -10, 10);
      expect(Number.isInteger(step.value)).toBe(true);
      expect(step.value).toBeGreaterThanOrEqual(-10);
      expect(step.value).toBeLessThanOrEqual(10);
      expect(Object.is(step.value, -0)).toBe(false);
      expect(step.nextState >= INT64_MIN && step.nextState <= INT64_MAX).toBe(true);
      seen.add(step.value);
      state = step.nextState;
    }

    expect(seen.size).toBe(21);

    const singleZero = nextRngInt(0n, -0, 0);
    expect(Object.is(singleZero.value, 0)).toBe(true);
    expect(singleZero.nextState).not.toBe(0n);

    const singlePositive = nextRngInt(0n, 7, 7);
    expect(singlePositive.value).toBe(7);

    const fullSafeSpan = nextRngInt(99n, Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER);
    expect(Number.isSafeInteger(fullSafeSpan.value)).toBe(true);
  });

  it('rejects non-safe-integer or inverted bounds in nextRngInt', () => {
    expect(() => nextRngInt(1n, 1.5, 10)).toThrow(RangeError);
    expect(() => nextRngInt(1n, 0, 10.5)).toThrow(RangeError);
    expect(() => nextRngInt(1n, Number.NaN, 10)).toThrow(RangeError);
    expect(() => nextRngInt(1n, 0, Number.POSITIVE_INFINITY)).toThrow(RangeError);
    expect(() => nextRngInt(1n, 11, 10)).toThrow(RangeError);
  });
});

describe('TC-SIM-03: Canonical soils and static read-only pH lookup (REQ-SIM-003)', () => {
  it('exposes the 5 canonical soils with exact phTenths, phDisplay, and moisture modifiers', () => {
    expect(SOIL_TYPES).toEqual(['loamy', 'sandy', 'clay', 'peat', 'chalky']);
    expect(SOIL_TYPES).toBe(TYPES_SOIL_TYPES);
    expect(Object.isFrozen(SOIL_TYPES)).toBe(true);
    expect(Object.isFrozen(SOIL_PROFILES)).toBe(true);

    const expected = [
      { soilType: 'loamy', phTenths: 65, phDisplay: '6.5', evaporationMultiplierBp: 10_000, drainageDeltaBp: 0 },
      { soilType: 'sandy', phTenths: 60, phDisplay: '6.0', evaporationMultiplierBp: 12_500, drainageDeltaBp: 25 },
      { soilType: 'clay', phTenths: 72, phDisplay: '7.2', evaporationMultiplierBp: 7_500, drainageDeltaBp: -15 },
      { soilType: 'peat', phTenths: 52, phDisplay: '5.2', evaporationMultiplierBp: 8_500, drainageDeltaBp: -10 },
      { soilType: 'chalky', phTenths: 78, phDisplay: '7.8', evaporationMultiplierBp: 11_500, drainageDeltaBp: 15 },
    ] as const;

    for (const item of expected) {
      expect(isSoilType(item.soilType)).toBe(true);
      const profile = getSoilProfile(item.soilType);
      expect(profile).toEqual(item);
      expect(Object.isFrozen(profile)).toBe(true);
    }
  });

  it('rejects unknown soils and prototype keys with SimValidationError(ERR_SPACE_002)', () => {
    for (const invalid of ['volcanic', 'silt', '', 'toString', '__proto__', 'constructor', null, 42]) {
      expect(isSoilType(invalid)).toBe(false);
      expect(() => getSoilProfile(invalid)).toThrow(SimValidationError);
      try {
        getSoilProfile(invalid);
      } catch (error) {
        expect(error).toBeInstanceOf(SimValidationError);
        expect((error as SimValidationError).code).toBe('ERR_SPACE_002');
      }
    }
  });

  it('formats valid integer pH tenths without floats and rejects out-of-range inputs', () => {
    expect(formatPhTenths(0)).toBe('0.0');
    expect(formatPhTenths(52)).toBe('5.2');
    expect(formatPhTenths(60)).toBe('6.0');
    expect(formatPhTenths(65)).toBe('6.5');
    expect(formatPhTenths(72)).toBe('7.2');
    expect(formatPhTenths(78)).toBe('7.8');
    expect(formatPhTenths(140)).toBe('14.0');

    for (const invalid of [-1, 141, 6.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => formatPhTenths(invalid)).toThrow(RangeError);
    }
  });
});

describe('Domain constants and SimValidationError (REQ-SIM-004..010)', () => {
  it('defines locked simulation invariants and diagnosis precedence order', () => {
    expect(TICK_MINUTES).toBe(10);
    expect(MAX_BATCH_COMMANDS).toBe(100);
    expect(MAX_BATCH_MINUTES).toBe(10_080);
    expect(MAX_PLANT_SLOTS).toBe(16);
    expect(POOR_SOIL_DEVIATION_BP).toBe(1_500);

    expect(SPACE_ENVIRONMENT_TYPES).toEqual(['mini_rooftop', 'balcony', 'open_plot', 'greenhouse']);
    expect(GROWTH_STAGES).toEqual(['seed', 'sprout', 'vegetative', 'flowering_fruiting', 'mature']);
    expect(HEALTH_STATES).toEqual(['healthy', 'stressed', 'wilting', 'dead']);
    expect(DIAGNOSIS_CAUSE_PRECEDENCE).toEqual([
      'overwater',
      'underwater',
      'thermal_stress',
      'sunburn',
      'low_light',
      'nutrient_burn',
      'nutrient_deficit',
      'pest_infestation',
      'poor_soil',
    ]);
  });

  it('constructs SimValidationError with code, name, and Error prototype chain', () => {
    const errSim = new SimValidationError('ERR_SIM_001', 'invalid batch');
    expect(errSim).toBeInstanceOf(Error);
    expect(errSim).toBeInstanceOf(SimValidationError);
    expect(errSim.name).toBe('SimValidationError');
    expect(errSim.code).toBe('ERR_SIM_001');
    expect(errSim.message).toBe('invalid batch');

    const errSpace = new SimValidationError('ERR_SPACE_002', 'invalid slot');
    expect(errSpace.code).toBe('ERR_SPACE_002');
  });
});
