export const BP_MIN = 0;
export const BP_MAX = 10_000;
const BP_MAX_BIGINT = BigInt(BP_MAX);

export type BasisPoints = number;

export function isBasisPoints(n: unknown): n is BasisPoints {
  return typeof n === 'number' && Number.isInteger(n) && n >= BP_MIN && n <= BP_MAX;
}

export function assertBasisPoints(n: number): BasisPoints {
  if (!isBasisPoints(n)) {
    throw new RangeError(
      `Basis points must be an integer between ${String(BP_MIN)} and ${String(BP_MAX)}, received ${String(n)}`,
    );
  }
  return n === 0 ? 0 : n;
}

function assertInteger(value: number, label: string): number {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${label} must be a safe integer, received ${String(value)}`);
  }
  return value === 0 ? 0 : value;
}

export function clampBasisPoints(value: number): BasisPoints {
  const integerValue = assertInteger(value, 'Basis points value');
  if (integerValue <= BP_MIN) {
    return BP_MIN;
  }
  if (integerValue >= BP_MAX) {
    return BP_MAX;
  }
  return integerValue;
}

export function addBasisPoints(base: BasisPoints, delta: number): BasisPoints {
  const validBase = assertBasisPoints(base);
  const validDelta = assertInteger(delta, 'Basis points delta');
  return clampBasisPoints(validBase + validDelta);
}

export function scaleBasisPoints(value: number, multiplierBp: number): number {
  const validValue = assertInteger(value, 'Scale value');
  const validMultiplier = assertInteger(multiplierBp, 'Scale multiplier');
  const scaled = (BigInt(validValue) * BigInt(validMultiplier)) / BP_MAX_BIGINT;
  return assertInteger(Number(scaled), 'Scaled basis points value');
}
