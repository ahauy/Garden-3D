import enUS from './messages/en-US.json';
import viVN from './messages/vi-VN.json';

export const SUPPORTED_LOCALES = ['vi-VN', 'en-US'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'vi-VN';

export type MessageDictionary = typeof viVN;
export type MessageKey = keyof MessageDictionary;

const DICTIONARIES: Readonly<Record<Locale, MessageDictionary>> = Object.freeze({
  'vi-VN': viVN,
  'en-US': enUS,
});

export function isSupportedLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

export function getMessages(locale: Locale = DEFAULT_LOCALE): MessageDictionary {
  return DICTIONARIES[locale];
}

export function translate(
  locale: Locale,
  key: MessageKey,
  params?: Readonly<Record<string, string | number>>,
): string {
  const template = DICTIONARIES[locale][key];
  if (!params) {
    return template;
  }
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, token: string) => {
    const replacement = params[token];
    return replacement !== undefined ? String(replacement) : match;
  });
}

export function formatBasisPointsPercent(basisPoints: number, locale: Locale = DEFAULT_LOCALE): string {
  const ratio = basisPoints / 10_000;
  return new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }).format(ratio);
}

export function formatSoilPh(ph: number, locale: Locale = DEFAULT_LOCALE): string {
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(ph);
  return `pH ${formatted}`;
}

export function formatTemperatureC(celsius: number, locale: Locale = DEFAULT_LOCALE): string {
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(celsius);
  return `${formatted}°C`;
}

export function formatShortDate(date: Date, locale: Locale = DEFAULT_LOCALE): string {
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}
