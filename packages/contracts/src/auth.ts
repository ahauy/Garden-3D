import { z } from 'zod';

export const AGE_GATE_MODES = ['self_16_plus', 'guardian_consented'] as const;
export const AgeGateModeSchema = z.enum(AGE_GATE_MODES);
export type AgeGateMode = z.infer<typeof AgeGateModeSchema>;

export const LOCALE_CODES = ['vi-VN', 'en-US'] as const;
export const LocaleCodeSchema = z.enum(LOCALE_CODES);
export type LocaleCode = z.infer<typeof LocaleCodeSchema>;

export const USER_ROLES = ['player', 'admin'] as const;
export const UserRoleSchema = z.enum(USER_ROLES);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const USER_STATUSES = ['active', 'pending_erasure'] as const;
export const UserStatusSchema = z.enum(USER_STATUSES);
export type UserStatus = z.infer<typeof UserStatusSchema>;

// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/;

export const EmailAddressSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email()
  .max(254);

export const DisplayNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .refine((value) => !value.includes('@'), {
    message: 'Display name must not be an email address.',
  })
  .refine((value) => !CONTROL_CHAR_PATTERN.test(value), {
    message: 'Display name contains invalid control characters.',
  });

export const EmailAuthRequestSchema = z
  .object({
    email: EmailAddressSchema,
    display_name: DisplayNameSchema.optional(),
    locale: LocaleCodeSchema.default('vi-VN'),
    age_gate_mode: AgeGateModeSchema.optional(),
    guardian_consent_accepted: z.boolean().optional(),
  })
  .strict();

export type EmailAuthRequest = z.infer<typeof EmailAuthRequestSchema>;

export const GoogleAuthStartRequestSchema = z
  .object({
    display_name: DisplayNameSchema.optional(),
    locale: LocaleCodeSchema.default('vi-VN'),
    age_gate_mode: AgeGateModeSchema.optional(),
    guardian_consent_accepted: z.boolean().optional(),
  })
  .strict();

export type GoogleAuthStartRequest = z.infer<typeof GoogleAuthStartRequestSchema>;

export const MeProfileSchema = z
  .object({
    id: z.string().uuid(),
    email: EmailAddressSchema,
    display_name: z.string().min(1).max(64),
    role: UserRoleSchema,
    locale: LocaleCodeSchema,
    age_gate_mode: AgeGateModeSchema,
    guardian_consent_at: z.string().datetime().nullable(),
    status: UserStatusSchema,
    deletion_requested_at: z.string().datetime().nullable(),
    purge_after_at: z.string().datetime().nullable(),
    created_at: z.string().datetime(),
  })
  .strict();

export type MeProfile = z.infer<typeof MeProfileSchema>;

export const UpdateMeRequestSchema = z
  .object({
    display_name: DisplayNameSchema.optional(),
    locale: LocaleCodeSchema.optional(),
  })
  .strict()
  .refine((data) => data.display_name !== undefined || data.locale !== undefined, {
    message: 'At least one of display_name or locale must be provided.',
  });

export type UpdateMeRequest = z.infer<typeof UpdateMeRequestSchema>;

export const ErasureActionRequestSchema = z.object({}).strict().optional();
export type ErasureActionRequest = z.infer<typeof ErasureActionRequestSchema>;

export const AuthProvidersDataSchema = z
  .object({
    email: z.boolean(),
    google: z.boolean(),
  })
  .strict();

export type AuthProvidersData = z.infer<typeof AuthProvidersDataSchema>;

export const EmailRequestDataSchema = z
  .object({
    status: z.literal('verification_sent'),
    masked_email: z.string().min(1),
  })
  .strict();

export type EmailRequestData = z.infer<typeof EmailRequestDataSchema>;

export const GoogleStartDataSchema = z
  .object({
    authorization_url: z.string().url(),
  })
  .strict();

export type GoogleStartData = z.infer<typeof GoogleStartDataSchema>;

export const AuthSessionSuccessDataSchema = z
  .object({
    authenticated: z.literal(true),
    redirect_to: z.string().min(1),
  })
  .strict();

export type AuthSessionSuccessData = z.infer<typeof AuthSessionSuccessDataSchema>;

export const SignOutDataSchema = z
  .object({
    signed_out: z.literal(true),
  })
  .strict();

export type SignOutData = z.infer<typeof SignOutDataSchema>;

export const PUBLIC_PAGE_ROUTES = ['/', '/privacy', '/terms'] as const;
export const PROTECTED_PAGE_PREFIXES = [
  '/spaces',
  '/scenarios',
  '/almanac',
  '/settings',
  '/account',
  '/admin',
] as const;

Object.freeze(PUBLIC_PAGE_ROUTES);
Object.freeze(PROTECTED_PAGE_PREFIXES);

function normalizeRoutePath(pathname: string): string {
  const pathOnly = pathname.split('?')[0] ?? pathname;
  if (pathOnly.length > 1 && pathOnly.endsWith('/')) {
    return pathOnly.slice(0, -1);
  }
  return pathOnly;
}

export function isPublicPageRoute(pathname: string): boolean {
  const normalized = normalizeRoutePath(pathname);
  return (PUBLIC_PAGE_ROUTES as readonly string[]).includes(normalized);
}

export function isProtectedPageRoute(pathname: string): boolean {
  const normalized = normalizeRoutePath(pathname);
  return PROTECTED_PAGE_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`),
  );
}
