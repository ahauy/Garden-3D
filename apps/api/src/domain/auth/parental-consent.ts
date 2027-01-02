import {
  type AgeGateMode,
  AgeGateModeSchema,
  DisplayNameSchema,
  EmailAddressSchema,
  type LocaleCode,
  LocaleCodeSchema,
} from '@greenspace/contracts';
import { ApiError } from '../../http/plugins/envelope.js';

const DEFAULT_DISPLAY_NAME = 'GreenSpace Learner';
// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_STRIP = /[\u0000-\u001f\u007f]/g;

export interface NewUserConsentInput {
  readonly email: string;
  readonly displayName?: string | null | undefined;
  readonly locale?: LocaleCode | undefined;
  readonly ageGateMode?: AgeGateMode | null | undefined;
  readonly guardianConsentAccepted?: boolean | undefined;
}

export interface ValidatedNewUserConsent {
  readonly email: string;
  readonly displayName: string;
  readonly locale: LocaleCode;
  readonly ageGateMode: AgeGateMode;
  readonly guardianConsentAt: Date | null;
}

export function sanitizeNonEmailDisplayName(rawName: string | null | undefined): string {
  if (typeof rawName !== 'string') {
    return DEFAULT_DISPLAY_NAME;
  }
  const cleaned = rawName.replace(CONTROL_CHAR_STRIP, '').trim().slice(0, 64);
  if (cleaned.length === 0 || cleaned.includes('@')) {
    return DEFAULT_DISPLAY_NAME;
  }
  const parsed = DisplayNameSchema.safeParse(cleaned);
  return parsed.success ? parsed.data : DEFAULT_DISPLAY_NAME;
}

export function validateNewUserConsent(
  input: NewUserConsentInput,
  now: Date = new Date(),
): ValidatedNewUserConsent {
  const emailResult = EmailAddressSchema.safeParse(input.email);
  if (!emailResult.success) {
    throw new ApiError('ERR_AUTH_002', 'A valid email address is required.', [
      { field: 'email', reason: 'Must be a valid email address.' },
    ]);
  }

  const modeResult = AgeGateModeSchema.safeParse(input.ageGateMode);
  if (!modeResult.success) {
    throw new ApiError(
      'ERR_AUTH_002',
      'Age confirmation (16+) or Parent/Guardian consent attestation is required to register.',
      [{ field: 'age_gate_mode', reason: 'Must be self_16_plus or guardian_consented.' }],
    );
  }

  if (modeResult.data === 'guardian_consented' && input.guardianConsentAccepted !== true) {
    throw new ApiError(
      'ERR_AUTH_002',
      'Explicit Parent/Guardian consent attestation is required for learners under 16.',
      [
        {
          field: 'guardian_consent_accepted',
          reason: 'Parent/Guardian consent checkbox must be checked.',
        },
      ],
    );
  }

  const localeResult = LocaleCodeSchema.safeParse(input.locale ?? 'vi-VN');
  const locale: LocaleCode = localeResult.success ? localeResult.data : 'vi-VN';

  if (input.displayName !== undefined && input.displayName !== null) {
    const trimmed = input.displayName.trim();
    if (trimmed.length > 0 && !DisplayNameSchema.safeParse(trimmed).success) {
      throw new ApiError('ERR_AUTH_002', 'Display name must be a non-email name up to 64 characters.', [
        { field: 'display_name', reason: 'Must not contain @ or control characters.' },
      ]);
    }
  }

  const displayName = sanitizeNonEmailDisplayName(input.displayName);

  return Object.freeze({
    email: emailResult.data,
    displayName,
    locale,
    ageGateMode: modeResult.data,
    guardianConsentAt: modeResult.data === 'guardian_consented' ? now : null,
  });
}
