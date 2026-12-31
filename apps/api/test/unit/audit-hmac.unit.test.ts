import { afterEach, describe, expect, it } from 'vitest';
import {
  AuditConfigError,
  createAuditPseudonym,
  MIN_AUDIT_HMAC_SECRET_LENGTH,
} from '../../src/infrastructure/audit/index.js';

const SYNTHETIC_SECRET = 'synthetic-test-only-hmac-secret-key-32chars!';
const SAMPLE_USER_ID = '01941234-5678-7abc-8def-0123456789ab';

describe('TC-L1-07: write-time HMAC-SHA256 audit pseudonymization', () => {
  const originalSecret = process.env.AUDIT_HMAC_SECRET;

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.AUDIT_HMAC_SECRET;
    } else {
      process.env.AUDIT_HMAC_SECRET = originalSecret;
    }
  });

  it('produces a deterministic 64-char hex HMAC-SHA256 digest unequal to raw identifier', () => {
    const first = createAuditPseudonym(SAMPLE_USER_ID, SYNTHETIC_SECRET);
    const second = createAuditPseudonym(SAMPLE_USER_ID, SYNTHETIC_SECRET);
    const other = createAuditPseudonym('01941234-5678-7abc-8def-ffffffffffff', SYNTHETIC_SECRET);

    expect(MIN_AUDIT_HMAC_SECRET_LENGTH).toBe(32);
    expect(first).toMatch(/^[0-9a-f]{64}$/);
    expect(first).toBe(second);
    expect(first).not.toBe(SAMPLE_USER_ID);
    expect(first).not.toBe(other);
  });

  it('reads process.env.AUDIT_HMAC_SECRET when secret parameter is omitted', () => {
    process.env.AUDIT_HMAC_SECRET = SYNTHETIC_SECRET;
    const fromEnv = createAuditPseudonym(SAMPLE_USER_ID);
    const explicit = createAuditPseudonym(SAMPLE_USER_ID, SYNTHETIC_SECRET);

    expect(fromEnv).toBe(explicit);
  });

  it('fails closed with AuditConfigError when secret is missing, short, or rawId is blank', () => {
    delete process.env.AUDIT_HMAC_SECRET;

    expect(() => createAuditPseudonym(SAMPLE_USER_ID)).toThrow(AuditConfigError);
    expect(() => createAuditPseudonym(SAMPLE_USER_ID, 'too-short-secret')).toThrow(AuditConfigError);
    expect(() => createAuditPseudonym('   ', SYNTHETIC_SECRET)).toThrow(AuditConfigError);

    try {
      createAuditPseudonym(SAMPLE_USER_ID, 'short-secret-value');
    } catch (err) {
      expect(err).toBeInstanceOf(AuditConfigError);
      expect((err as Error).message).not.toContain('short-secret-value');
    }
  });
});
