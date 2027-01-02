import { z } from 'zod';

export const SYNTHETIC_EMAIL_DOMAIN = 'example.test';
export const SYNTHETIC_BP_MIN = 0;
export const SYNTHETIC_BP_MAX = 10_000;
export const SYNTHETIC_UUID_PLACEHOLDER_1 = '00000000-0000-4000-8000-000000000001';
export const SYNTHETIC_UUID_PLACEHOLDER_2 = '00000000-0000-4000-8000-000000000002';

const BasisPointsSchema = z.number().int().min(SYNTHETIC_BP_MIN).max(SYNTHETIC_BP_MAX);

const BilingualCopySchema = z.object({
  'vi-VN': z.object({ name: z.string().min(1), description: z.string().min(1) }),
  'en-US': z.object({ name: z.string().min(1), description: z.string().min(1) }),
});

const SlugSchema = z.string().regex(/^[a-z0-9][a-z0-9-]{1,127}$/);

const CatalogStatusSchema = z.enum(['draft', 'published', 'archived']);

const PrimitiveRecordSchema = z
  .record(z.string(), z.union([z.number(), z.string(), z.boolean()]))
  .refine((value) => Object.keys(value).length > 0, 'Record must not be empty');

export const SyntheticAccountSchema = z.object({
  email: z
    .string()
    .email()
    .refine(
      (value) => value.endsWith(`@${SYNTHETIC_EMAIL_DOMAIN}`),
      `Synthetic email must end with @${SYNTHETIC_EMAIL_DOMAIN}`,
    ),
  displayName: z.string().min(1).max(64),
  role: z.enum(['player', 'admin']),
  locale: z.enum(['vi-VN', 'en-US']),
  ageGateMode: z.enum(['self_16_plus', 'guardian_consented']),
  guardianConsentAt: z.string().datetime().nullable(),
  status: z.enum(['active', 'pending_erasure']),
  deletionRequestedAt: z.string().datetime().nullable(),
  purgeAfterAt: z.string().datetime().nullable(),
});

export const SyntheticPlantSpeciesSchema = z.object({
  slug: SlugSchema,
  category: z.enum(['leafy', 'fruiting_root', 'flower', 'succulent']),
  i18nContent: BilingualCopySchema,
  careThresholds: z.object({
    moisture_bp: BasisPointsSchema,
    light_bp: BasisPointsSchema,
    nutrient_bp: BasisPointsSchema,
    pest_bp: BasisPointsSchema,
  }),
  status: CatalogStatusSchema,
});

export const SyntheticSpaceTemplateSchema = z.object({
  slug: SlugSchema,
  environmentType: z.enum(['mini_rooftop', 'balcony', 'open_plot', 'greenhouse']),
  maxPlantSlots: z.number().int().min(1).max(16),
  i18nContent: BilingualCopySchema,
  microclimateDefaults: z.object({
    temperature_bp: BasisPointsSchema,
    humidity_bp: BasisPointsSchema,
    airflow_bp: BasisPointsSchema,
  }),
  status: CatalogStatusSchema,
});

export const SyntheticCareScenarioSchema = z.object({
  slug: SlugSchema,
  spaceTemplateId: z.string().min(1),
  allowedSpeciesIds: z.array(z.string().min(1)).min(1),
  initialState: PrimitiveRecordSchema,
  winConditions: PrimitiveRecordSchema,
  i18nContent: BilingualCopySchema,
  status: CatalogStatusSchema,
});

export const SyntheticBotanicalFixtureSetSchema = z.object({
  account: SyntheticAccountSchema,
  plantSpecies: SyntheticPlantSpeciesSchema,
  spaceTemplate: SyntheticSpaceTemplateSchema,
  careScenario: SyntheticCareScenarioSchema,
});

export type SyntheticAccount = z.infer<typeof SyntheticAccountSchema>;
export type SyntheticPlantSpecies = z.infer<typeof SyntheticPlantSpeciesSchema>;
export type SyntheticSpaceTemplate = z.infer<typeof SyntheticSpaceTemplateSchema>;
export type SyntheticCareScenario = z.infer<typeof SyntheticCareScenarioSchema>;
export type SyntheticBotanicalFixtureSet = z.infer<typeof SyntheticBotanicalFixtureSetSchema>;

export type SyntheticAccountOverrides = Partial<SyntheticAccount> & { readonly suffix?: string };
export type SyntheticPlantSpeciesOverrides = Partial<SyntheticPlantSpecies> & {
  readonly suffix?: string;
};
export type SyntheticSpaceTemplateOverrides = Partial<SyntheticSpaceTemplate> & {
  readonly suffix?: string;
};
export type SyntheticCareScenarioOverrides = Partial<SyntheticCareScenario> & {
  readonly suffix?: string;
};
export interface SyntheticBotanicalFixtureSetOptions {
  readonly suffix?: string;
}

function resolveSuffix(suffix: string | undefined): string {
  const normalized = suffix?.trim();
  return normalized && normalized.length > 0 ? normalized : 'sample';
}

function cloneBilingualCopy(
  suffix: string,
  label: string,
): SyntheticPlantSpecies['i18nContent'] {
  return {
    'vi-VN': {
      name: `${label} ${suffix}`,
      description: `Nội dung mô phỏng tổng hợp cho ${label} ${suffix}.`,
    },
    'en-US': {
      name: `${label} ${suffix}`,
      description: `Synthetic botanical fixture content for ${label} ${suffix}.`,
    },
  };
}

export function createSyntheticAccount(
  overrides: SyntheticAccountOverrides = {},
): SyntheticAccount {
  const { suffix: rawSuffix, ...rest } = overrides;
  const suffix = resolveSuffix(rawSuffix);
  const candidate = {
    email: `synthetic.${suffix}@${SYNTHETIC_EMAIL_DOMAIN}`,
    displayName: `Synthetic Learner ${suffix}`,
    role: 'player' as const,
    locale: 'vi-VN' as const,
    ageGateMode: 'self_16_plus' as const,
    guardianConsentAt: null,
    status: 'active' as const,
    deletionRequestedAt: null,
    purgeAfterAt: null,
    ...rest,
  };
  return SyntheticAccountSchema.parse(candidate);
}

export function createSyntheticPlantSpecies(
  overrides: SyntheticPlantSpeciesOverrides = {},
): SyntheticPlantSpecies {
  const { suffix: rawSuffix, ...rest } = overrides;
  const suffix = resolveSuffix(rawSuffix);
  const candidate = {
    slug: `synthetic-species-${suffix}`,
    category: 'leafy' as const,
    i18nContent: cloneBilingualCopy(suffix, 'Synthetic species'),
    careThresholds: {
      moisture_bp: 4500,
      light_bp: 6000,
      nutrient_bp: 5000,
      pest_bp: 2000,
    },
    status: 'draft' as const,
    ...rest,
  };
  return SyntheticPlantSpeciesSchema.parse(candidate);
}

export function createSyntheticSpaceTemplate(
  overrides: SyntheticSpaceTemplateOverrides = {},
): SyntheticSpaceTemplate {
  const { suffix: rawSuffix, ...rest } = overrides;
  const suffix = resolveSuffix(rawSuffix);
  const candidate = {
    slug: `synthetic-template-${suffix}`,
    environmentType: 'balcony' as const,
    maxPlantSlots: 4,
    i18nContent: cloneBilingualCopy(suffix, 'Synthetic template'),
    microclimateDefaults: {
      temperature_bp: 5000,
      humidity_bp: 5500,
      airflow_bp: 4000,
    },
    status: 'draft' as const,
    ...rest,
  };
  return SyntheticSpaceTemplateSchema.parse(candidate);
}

export function createSyntheticCareScenario(
  overrides: SyntheticCareScenarioOverrides = {},
): SyntheticCareScenario {
  const { suffix: rawSuffix, allowedSpeciesIds: allowedOverride, ...rest } = overrides;
  const suffix = resolveSuffix(rawSuffix);
  const candidate = {
    slug: `synthetic-scenario-${suffix}`,
    spaceTemplateId: SYNTHETIC_UUID_PLACEHOLDER_1,
    initialState: {
      start_minute: 0,
      moisture_bp: 4500,
      light_bp: 6000,
    },
    winConditions: {
      min_vitality_bp: 7000,
      max_pest_bp: 2500,
    },
    i18nContent: cloneBilingualCopy(suffix, 'Synthetic scenario'),
    status: 'draft' as const,
    ...rest,
    allowedSpeciesIds: Array.isArray(allowedOverride)
      ? [...allowedOverride]
      : [SYNTHETIC_UUID_PLACEHOLDER_2],
  };

  if (candidate.spaceTemplateId.trim().length === 0) {
    throw new RangeError('Synthetic care scenario requires a non-empty spaceTemplateId');
  }
  if (
    candidate.allowedSpeciesIds.length === 0 ||
    candidate.allowedSpeciesIds.some((id) => id.trim().length === 0)
  ) {
    throw new RangeError('Synthetic care scenario requires at least one non-empty allowedSpeciesIds entry');
  }

  return SyntheticCareScenarioSchema.parse(candidate);
}

export function createSyntheticBotanicalFixtureSet(
  options: SyntheticBotanicalFixtureSetOptions = {},
): SyntheticBotanicalFixtureSet {
  const suffix = resolveSuffix(options.suffix);
  return SyntheticBotanicalFixtureSetSchema.parse({
    account: createSyntheticAccount({ suffix }),
    plantSpecies: createSyntheticPlantSpecies({ suffix }),
    spaceTemplate: createSyntheticSpaceTemplate({ suffix }),
    careScenario: createSyntheticCareScenario({
      suffix,
      spaceTemplateId: SYNTHETIC_UUID_PLACEHOLDER_1,
      allowedSpeciesIds: [SYNTHETIC_UUID_PLACEHOLDER_2],
    }),
  });
}
