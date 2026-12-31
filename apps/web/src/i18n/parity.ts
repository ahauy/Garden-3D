export interface I18nParityReport {
  readonly ok: boolean;
  readonly missingInSecondary: readonly string[];
  readonly missingInPrimary: readonly string[];
  readonly emptyInPrimary: readonly string[];
  readonly emptyInSecondary: readonly string[];
}

export function checkI18nParity(
  primary: Readonly<Record<string, string>>,
  secondary: Readonly<Record<string, string>>,
): I18nParityReport {
  const primaryKeys = Object.keys(primary).sort();
  const secondaryKeys = Object.keys(secondary).sort();
  const primarySet = new Set(primaryKeys);
  const secondarySet = new Set(secondaryKeys);

  const missingInSecondary = primaryKeys.filter((key) => !secondarySet.has(key));
  const missingInPrimary = secondaryKeys.filter((key) => !primarySet.has(key));
  const emptyInPrimary = primaryKeys.filter((key) => {
    const value = primary[key];
    return typeof value !== 'string' || value.trim().length === 0;
  });
  const emptyInSecondary = secondaryKeys.filter((key) => {
    const value = secondary[key];
    return typeof value !== 'string' || value.trim().length === 0;
  });

  const ok =
    missingInSecondary.length === 0 &&
    missingInPrimary.length === 0 &&
    emptyInPrimary.length === 0 &&
    emptyInSecondary.length === 0;

  return {
    ok,
    missingInSecondary,
    missingInPrimary,
    emptyInPrimary,
    emptyInSecondary,
  };
}
