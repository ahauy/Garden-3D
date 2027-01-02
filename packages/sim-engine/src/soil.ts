import { SimValidationError, SOIL_TYPES, type SoilType } from './types.js';

export { SOIL_TYPES, type SoilType };

export interface SoilProfile {
  readonly soilType: SoilType;
  readonly phTenths: number;
  readonly phDisplay: string;
  readonly evaporationMultiplierBp: number;
  readonly drainageDeltaBp: number;
}

const PH_TENTHS_MIN = 0;
const PH_TENTHS_MAX = 140;

export function formatPhTenths(phTenths: number): string {
  if (!Number.isInteger(phTenths) || phTenths < PH_TENTHS_MIN || phTenths > PH_TENTHS_MAX) {
    throw new RangeError(
      `pH tenths must be an integer between ${String(PH_TENTHS_MIN)} and ${String(PH_TENTHS_MAX)}, received ${String(phTenths)}`,
    );
  }
  const whole = Math.trunc(phTenths / 10);
  const tenths = phTenths % 10;
  return `${String(whole)}.${String(tenths)}`;
}

function createSoilProfile(
  soilType: SoilType,
  phTenths: number,
  evaporationMultiplierBp: number,
  drainageDeltaBp: number,
): SoilProfile {
  return Object.freeze({
    soilType,
    phTenths,
    phDisplay: formatPhTenths(phTenths),
    evaporationMultiplierBp,
    drainageDeltaBp,
  });
}

export const SOIL_PROFILES: Readonly<Record<SoilType, SoilProfile>> = Object.freeze({
  loamy: createSoilProfile('loamy', 65, 10_000, 0),
  sandy: createSoilProfile('sandy', 60, 12_500, 25),
  clay: createSoilProfile('clay', 72, 7_500, -15),
  peat: createSoilProfile('peat', 52, 8_500, -10),
  chalky: createSoilProfile('chalky', 78, 11_500, 15),
});

export function isSoilType(value: unknown): value is SoilType {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(SOIL_PROFILES, value);
}

export function getSoilProfile(soilType: unknown): SoilProfile {
  if (!isSoilType(soilType)) {
    throw new SimValidationError('ERR_SPACE_002', `Unknown soilType: ${String(soilType)}`);
  }
  return SOIL_PROFILES[soilType];
}
