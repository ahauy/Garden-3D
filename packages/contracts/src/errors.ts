import { z } from 'zod';

export const ERROR_CODES = [
  'ERR_AUTH_001',
  'ERR_AUTH_002',
  'ERR_AUTH_003',
  'ERR_AUTH_004',
  'ERR_AUTH_005',
  'ERR_SPACE_001',
  'ERR_SPACE_002',
  'ERR_SIM_001',
  'ERR_SIM_002',
  'ERR_CATALOG_001',
  'ERR_CATALOG_002',
  'ERR_RATE_001',
  'ERR_SYS_001',
] as const;

Object.freeze(ERROR_CODES);

export const ErrorCodeSchema = z.enum(ERROR_CODES);

export type ErrorCode = z.infer<typeof ErrorCodeSchema>;

export const ERROR_HTTP_STATUS = Object.freeze({
  ERR_AUTH_001: 401,
  ERR_AUTH_002: 400,
  ERR_AUTH_003: 403,
  ERR_AUTH_004: 403,
  ERR_AUTH_005: 403,
  ERR_SPACE_001: 404,
  ERR_SPACE_002: 422,
  ERR_SIM_001: 422,
  ERR_SIM_002: 409,
  ERR_CATALOG_001: 422,
  ERR_CATALOG_002: 409,
  ERR_RATE_001: 429,
  ERR_SYS_001: 503,
} as const satisfies Record<ErrorCode, number>);

export type ErrorHttpStatus = (typeof ERROR_HTTP_STATUS)[ErrorCode];
