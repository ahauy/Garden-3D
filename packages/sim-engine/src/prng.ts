const SPLITMIX_INCREMENT = 0x9e3779b97f4a7c15n;
const SPLITMIX_MUL_1 = 0xbf58476d1ce4e5b9n;
const SPLITMIX_MUL_2 = 0x94d049bb133111ebn;

export interface RngUint64Result {
  readonly value: bigint;
  readonly nextState: bigint;
}

export interface RngIntResult {
  readonly value: number;
  readonly nextState: bigint;
}

export function normalizeRngState(state: bigint): bigint {
  return BigInt.asIntN(64, state);
}

export function nextRngValue(state: bigint): RngUint64Result {
  const nextUnsigned = BigInt.asUintN(64, BigInt.asUintN(64, state) + SPLITMIX_INCREMENT);
  let z = nextUnsigned;
  z = BigInt.asUintN(64, (z ^ (z >> 30n)) * SPLITMIX_MUL_1);
  z = BigInt.asUintN(64, (z ^ (z >> 27n)) * SPLITMIX_MUL_2);
  const value = BigInt.asUintN(64, z ^ (z >> 31n));
  return {
    value,
    nextState: BigInt.asIntN(64, nextUnsigned),
  };
}

export function nextRngInt(
  state: bigint,
  minInclusive: number,
  maxInclusive: number,
): RngIntResult {
  if (!Number.isSafeInteger(minInclusive) || !Number.isSafeInteger(maxInclusive)) {
    throw new RangeError(
      `PRNG bounds must be safe integers, received [${String(minInclusive)}, ${String(maxInclusive)}]`,
    );
  }
  if (minInclusive > maxInclusive) {
    throw new RangeError(
      `PRNG minInclusive (${String(minInclusive)}) must be <= maxInclusive (${String(maxInclusive)})`,
    );
  }
  const { value: raw, nextState } = nextRngValue(state);
  const span = BigInt(maxInclusive) - BigInt(minInclusive) + 1n;
  const result = Number(BigInt(minInclusive) + (raw % span));
  return {
    value: result === 0 ? 0 : result,
    nextState,
  };
}
