export const BP_MIN = 0;
export const BP_MAX = 10_000;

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
