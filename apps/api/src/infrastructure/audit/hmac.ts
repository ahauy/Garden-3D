import { createHmac } from 'node:crypto';

export const MIN_AUDIT_HMAC_SECRET_LENGTH = 32;

export class AuditConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuditConfigError';
  }
}

export function createAuditPseudonym(rawIdentifier: string, secret?: string): string {
  const normalizedId = rawIdentifier.trim();
  if (normalizedId.length === 0) {
    throw new AuditConfigError('Audit pseudonymization requires a non-empty identifier.');
  }

  const resolvedSecret = (secret ?? process.env.AUDIT_HMAC_SECRET ?? '').trim();
  if (resolvedSecret.length < MIN_AUDIT_HMAC_SECRET_LENGTH) {
    throw new AuditConfigError(
      `AUDIT_HMAC_SECRET must be configured with at least ${MIN_AUDIT_HMAC_SECRET_LENGTH} characters.`,
    );
  }

  return createHmac('sha256', resolvedSecret).update(normalizedId, 'utf8').digest('hex');
}
