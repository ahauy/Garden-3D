import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  BasisPointsSchema,
  createSuccessEnvelopeSchema,
  ERROR_CODES,
  ERROR_HTTP_STATUS,
  ErrorCodeSchema,
  ErrorEnvelopeSchema,
} from '../src/index.js';

const PlantSummarySchema = z.object({
  id: z.string().min(1),
  health_bp: BasisPointsSchema,
});

describe('TC-L1-01: @greenspace/contracts envelopes, basis points & error catalog', () => {
  describe('createSuccessEnvelopeSchema', () => {
    const EnvelopeSchema = createSuccessEnvelopeSchema(PlantSummarySchema);

    it('parses valid success envelopes with null or string next_cursor', () => {
      const withoutCursor = EnvelopeSchema.parse({
        data: { id: 'plant_01', health_bp: 8500 },
        meta: { request_id: 'req_abc123', next_cursor: null },
      });
      expect(withoutCursor.data.health_bp).toBe(8500);
      expect(withoutCursor.meta.next_cursor).toBeNull();

      const withCursor = EnvelopeSchema.parse({
        data: { id: 'plant_02', health_bp: 10_000 },
        meta: { request_id: 'req_abc124', next_cursor: 'cursor_page_2' },
      });
      expect(withCursor.meta.next_cursor).toBe('cursor_page_2');
    });

    it('rejects missing meta fields, empty request_id, invalid data, or unknown keys', () => {
      expect(
        EnvelopeSchema.safeParse({
          data: { id: 'plant_01', health_bp: 5000 },
        }).success,
      ).toBe(false);

      expect(
        EnvelopeSchema.safeParse({
          data: { id: 'plant_01', health_bp: 5000 },
          meta: { request_id: '', next_cursor: null },
        }).success,
      ).toBe(false);

      expect(
        EnvelopeSchema.safeParse({
          data: { id: 'plant_01', health_bp: 5000 },
          meta: { request_id: 'req_1' },
        }).success,
      ).toBe(false);

      expect(
        EnvelopeSchema.safeParse({
          data: { id: 'plant_01', health_bp: 5000 },
          meta: { request_id: 'req_1', next_cursor: null },
          extra: true,
        }).success,
      ).toBe(false);
    });
  });

  describe('ErrorEnvelopeSchema', () => {
    it('parses valid error envelopes with optional field details', () => {
      const parsed = ErrorEnvelopeSchema.parse({
        error: {
          code: 'ERR_SPACE_002',
          message: 'Invalid plant slot placement',
          details: [
            { field: 'slot_index', reason: 'Slot exceeds template capacity' },
            { reason: 'Placement precondition failed' },
          ],
          request_id: 'req_err_01',
        },
      });

      expect(parsed.error.code).toBe('ERR_SPACE_002');
      expect(parsed.error.details).toHaveLength(2);
    });

    it('rejects unknown error codes, missing request_id, or malformed details', () => {
      expect(
        ErrorEnvelopeSchema.safeParse({
          error: {
            code: 'ERR_UNKNOWN_999',
            message: 'Unknown error',
            details: [],
            request_id: 'req_err_02',
          },
        }).success,
      ).toBe(false);

      expect(
        ErrorEnvelopeSchema.safeParse({
          error: {
            code: 'ERR_SYS_001',
            message: '',
            details: [],
            request_id: 'req_err_03',
          },
        }).success,
      ).toBe(false);

      expect(
        ErrorEnvelopeSchema.safeParse({
          error: {
            code: 'ERR_SYS_001',
            message: 'Service unavailable',
            details: [{ field: 'db' }],
            request_id: 'req_err_04',
          },
        }).success,
      ).toBe(false);
    });
  });

  describe('BasisPointsSchema', () => {
    it('accepts integer basis points within 0..10000 inclusive', () => {
      for (const valid of [0, 1, 5000, 9999, 10_000]) {
        expect(BasisPointsSchema.parse(valid)).toBe(valid);
      }
    });

    it('rejects negatives, >10000, floats, NaN, Infinity, and non-numbers', () => {
      const invalidValues: unknown[] = [
        -1,
        -100,
        10_001,
        50.5,
        0.0001,
        Number.NaN,
        Number.POSITIVE_INFINITY,
        Number.NEGATIVE_INFINITY,
        '5000',
        null,
        undefined,
      ];

      for (const invalid of invalidValues) {
        expect(BasisPointsSchema.safeParse(invalid).success).toBe(false);
      }
    });
  });

  describe('ERROR_CODES and ERROR_HTTP_STATUS', () => {
    it('maps all 13 documented ERR_<DOMAIN>_### codes to exact HTTP status codes', () => {
      const expectedMap = {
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
      } as const;

      expect(ERROR_CODES).toHaveLength(13);
      expect(new Set(ERROR_CODES).size).toBe(13);
      expect(Object.isFrozen(ERROR_CODES)).toBe(true);
      expect(Object.isFrozen(ERROR_HTTP_STATUS)).toBe(true);
      expect(ERROR_HTTP_STATUS).toEqual(expectedMap);

      for (const code of ERROR_CODES) {
        expect(ErrorCodeSchema.parse(code)).toBe(code);
        expect(ERROR_HTTP_STATUS[code]).toBe(expectedMap[code]);
      }
    });
  });
});
