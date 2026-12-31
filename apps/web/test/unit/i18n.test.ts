import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import enUS from '../../src/i18n/messages/en-US.json';
import viVN from '../../src/i18n/messages/vi-VN.json';
import {
  DEFAULT_LOCALE,
  formatBasisPointsPercent,
  formatSoilPh,
  formatTemperatureC,
  getMessages,
  isSupportedLocale,
  translate,
} from '../../src/i18n';
import { checkI18nParity } from '../../src/i18n/parity';

const testDir = path.dirname(fileURLToPath(import.meta.url));
const parityScriptPath = path.resolve(testDir, '../../scripts/check-i18n-parity.mjs');

describe('bilingual i18n dictionaries & parity (L3-T02)', () => {
  it('defaults to vi-VN and validates supported locales', () => {
    expect(DEFAULT_LOCALE).toBe('vi-VN');
    expect(isSupportedLocale('vi-VN')).toBe(true);
    expect(isSupportedLocale('en-US')).toBe(true);
    expect(isSupportedLocale('fr-FR')).toBe(false);
  });

  it('maintains 100% key parity and non-empty values between vi-VN and en-US', () => {
    const result = checkI18nParity(viVN, enUS);
    expect(result).toEqual({
      ok: true,
      missingInSecondary: [],
      missingInPrimary: [],
      emptyInPrimary: [],
      emptyInSecondary: [],
    });
  });

  it('detects missing, extra, and empty keys during parity check', () => {
    const result = checkI18nParity(
      { 'a.one': 'Một', 'a.onlyVi': 'Thiếu EN', 'a.emptyVi': '   ' },
      { 'a.one': 'One', 'a.onlyEn': 'Missing VI', 'a.emptyVi': 'Valid EN' },
    );

    expect(result.ok).toBe(false);
    expect(result.missingInSecondary).toEqual(['a.onlyVi']);
    expect(result.missingInPrimary).toEqual(['a.onlyEn']);
    expect(result.emptyInPrimary).toEqual(['a.emptyVi']);
    expect(result.emptyInSecondary).toEqual([]);
  });

  it('runs standalone CLI parity script cleanly with exit 0', () => {
    const output = execFileSync(process.execPath, [parityScriptPath], { encoding: 'utf8' });
    expect(output).toContain('OK');
  });

  it('translates localized copy with parameter interpolation and formats telemetry via Intl', () => {
    const vi = getMessages('vi-VN');
    const en = getMessages('en-US');
    expect(vi['brand.name']).toBe('GreenSpace 3D');
    expect(en['brand.name']).toBe('GreenSpace 3D');
    expect(translate('vi-VN', 'shell.spacesLimit', { count: '3', max: '8' })).toContain('3');
    expect(translate('en-US', 'shell.spacesLimit', { count: '3', max: '8' })).toContain('8');

    expect(formatBasisPointsPercent(6450, 'en-US')).toContain('64.5%');
    expect(formatSoilPh(6.5, 'en-US')).toBe('pH 6.5');
    expect(formatTemperatureC(26.4, 'en-US')).toContain('26.4');
  });
});
