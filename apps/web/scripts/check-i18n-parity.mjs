import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const messagesDir = path.resolve(scriptDir, '../src/i18n/messages');

function loadDictionary(filename) {
  const filePath = path.join(messagesDir, filename);
  return JSON.parse(readFileSync(filePath, 'utf8'));
}

function checkParity(primary, secondary) {
  const primaryKeys = Object.keys(primary).sort();
  const secondaryKeys = Object.keys(secondary).sort();
  const primarySet = new Set(primaryKeys);
  const secondarySet = new Set(secondaryKeys);

  const missingInSecondary = primaryKeys.filter((k) => !secondarySet.has(k));
  const missingInPrimary = secondaryKeys.filter((k) => !primarySet.has(k));
  const emptyInPrimary = primaryKeys.filter(
    (k) => typeof primary[k] !== 'string' || primary[k].trim().length === 0,
  );
  const emptyInSecondary = secondaryKeys.filter(
    (k) => typeof secondary[k] !== 'string' || secondary[k].trim().length === 0,
  );

  return {
    ok:
      missingInSecondary.length === 0 &&
      missingInPrimary.length === 0 &&
      emptyInPrimary.length === 0 &&
      emptyInSecondary.length === 0,
    totalKeys: primaryKeys.length,
    missingInSecondary,
    missingInPrimary,
    emptyInPrimary,
    emptyInSecondary,
  };
}

const viVN = loadDictionary('vi-VN.json');
const enUS = loadDictionary('en-US.json');
const report = checkParity(viVN, enUS);

if (!report.ok) {
  console.error('[i18n:check] FAILED key parity between vi-VN.json and en-US.json:');
  if (report.missingInSecondary.length > 0) {
    console.error('  Missing in en-US.json:', report.missingInSecondary.join(', '));
  }
  if (report.missingInPrimary.length > 0) {
    console.error('  Missing in vi-VN.json:', report.missingInPrimary.join(', '));
  }
  if (report.emptyInPrimary.length > 0) {
    console.error('  Empty values in vi-VN.json:', report.emptyInPrimary.join(', '));
  }
  if (report.emptyInSecondary.length > 0) {
    console.error('  Empty values in en-US.json:', report.emptyInSecondary.join(', '));
  }
  process.exit(1);
}

console.log(`[i18n:check] OK — ${report.totalKeys} keys matched between vi-VN and en-US.`);
