import { describe, expect, it } from 'vitest';
import {
  createSyntheticAccount,
  createSyntheticBotanicalFixtureSet,
  createSyntheticCareScenario,
  createSyntheticPlantSpecies,
  createSyntheticSpaceTemplate,
  SYNTHETIC_BP_MAX,
  SYNTHETIC_BP_MIN,
  SYNTHETIC_EMAIL_DOMAIN,
  SYNTHETIC_UUID_PLACEHOLDER_1,
  SyntheticAccountSchema,
  SyntheticBotanicalFixtureSetSchema,
  SyntheticCareScenarioSchema,
  SyntheticPlantSpeciesSchema,
  SyntheticSpaceTemplateSchema,
} from '../test-fixtures/index.js';

describe('TC-L4-04: synthetic botanical fixture factory', () => {
  it('builds deterministic, suffix-scoped botanical fixtures with synthetic emails only', () => {
    const first = createSyntheticBotanicalFixtureSet({ suffix: 'alpha' });
    const second = createSyntheticBotanicalFixtureSet({ suffix: 'alpha' });
    const other = createSyntheticBotanicalFixtureSet({ suffix: 'beta' });

    expect(first).toEqual(second);
    expect(first.account.email).toBe(`synthetic.alpha@${SYNTHETIC_EMAIL_DOMAIN}`);
    expect(first.account.email.endsWith('.test')).toBe(true);
    expect(first.account.email).not.toBe(other.account.email);
    expect(first.plantSpecies.slug).not.toBe(other.plantSpecies.slug);
    expect(first.spaceTemplate.slug).not.toBe(other.spaceTemplate.slug);
    expect(first.careScenario.slug).not.toBe(other.careScenario.slug);

    expect(SyntheticBotanicalFixtureSetSchema.parse(first)).toEqual(first);
    expect(SyntheticAccountSchema.parse(first.account)).toEqual(first.account);
    expect(SyntheticPlantSpeciesSchema.parse(first.plantSpecies)).toEqual(first.plantSpecies);
    expect(SyntheticSpaceTemplateSchema.parse(first.spaceTemplate)).toEqual(first.spaceTemplate);
    expect(SyntheticCareScenarioSchema.parse(first.careScenario)).toEqual(first.careScenario);
  });

  it('keeps bilingual copy complete and basis-point thresholds within 0..10000', () => {
    const fixture = createSyntheticBotanicalFixtureSet();

    for (const copy of [
      fixture.plantSpecies.i18nContent,
      fixture.spaceTemplate.i18nContent,
      fixture.careScenario.i18nContent,
    ]) {
      expect(copy['vi-VN'].name.length).toBeGreaterThan(0);
      expect(copy['vi-VN'].description.length).toBeGreaterThan(0);
      expect(copy['en-US'].name.length).toBeGreaterThan(0);
      expect(copy['en-US'].description.length).toBeGreaterThan(0);
    }

    expect(SYNTHETIC_BP_MIN).toBe(0);
    expect(SYNTHETIC_BP_MAX).toBe(10_000);
    for (const value of Object.values(fixture.plantSpecies.careThresholds)) {
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(SYNTHETIC_BP_MIN);
      expect(value).toBeLessThanOrEqual(SYNTHETIC_BP_MAX);
    }
    for (const value of Object.values(fixture.spaceTemplate.microclimateDefaults)) {
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(SYNTHETIC_BP_MIN);
      expect(value).toBeLessThanOrEqual(SYNTHETIC_BP_MAX);
    }
  });

  it('respects overrides without mutating caller inputs', () => {
    const speciesOverrides = {
      suffix: 'custom',
      category: 'flower' as const,
      i18nContent: {
        'vi-VN': { name: 'Hoa tổng hợp', description: 'Mô tả hoa tổng hợp.' },
        'en-US': { name: 'Synthetic flower', description: 'Synthetic flower description.' },
      },
      careThresholds: { moisture_bp: 3000, light_bp: 8000, nutrient_bp: 0, pest_bp: 10_000 },
    };
    const snapshot = structuredClone(speciesOverrides);
    const species = createSyntheticPlantSpecies(speciesOverrides);

    expect(species.category).toBe('flower');
    expect(species.careThresholds.moisture_bp).toBe(3000);
    expect(speciesOverrides).toEqual(snapshot);
    expect(speciesOverrides.careThresholds).not.toBe(species.careThresholds);

    const allowedSpeciesIds = [SYNTHETIC_UUID_PLACEHOLDER_1];
    const scenario = createSyntheticCareScenario({
      suffix: 'custom',
      spaceTemplateId: SYNTHETIC_UUID_PLACEHOLDER_1,
      allowedSpeciesIds,
    });
    expect(scenario.allowedSpeciesIds).toEqual(allowedSpeciesIds);
    expect(scenario.allowedSpeciesIds).not.toBe(allowedSpeciesIds);

    const template = createSyntheticSpaceTemplate({ suffix: 'custom', maxPlantSlots: 12 });
    expect(template.maxPlantSlots).toBe(12);
    expect(template.environmentType).toBe('balcony');
  });

  it('rejects invalid overrides via Zod schemas', () => {
    expect(() =>
      createSyntheticPlantSpecies({
        careThresholds: { moisture_bp: 10_001, light_bp: 0, nutrient_bp: 0, pest_bp: 0 },
      }),
    ).toThrow();
    expect(() => createSyntheticPlantSpecies({ careThresholds: { moisture_bp: 1.5, light_bp: 0, nutrient_bp: 0, pest_bp: 0 } })).toThrow();
    expect(() => createSyntheticAccount({ email: 'real.person@gmail.com' })).toThrow();
    expect(() => createSyntheticSpaceTemplate({ maxPlantSlots: 17 })).toThrow();
    expect(() => createSyntheticSpaceTemplate({ slug: 'Invalid Slug' })).toThrow();
    expect(() =>
      createSyntheticCareScenario({ allowedSpeciesIds: [] }),
    ).toThrow(RangeError);
    expect(() => createSyntheticCareScenario({ spaceTemplateId: '   ' })).toThrow(RangeError);
  });
});
