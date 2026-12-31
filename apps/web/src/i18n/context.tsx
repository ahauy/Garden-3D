'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  DEFAULT_LOCALE,
  getMessages,
  translate,
  type Locale,
  type MessageDictionary,
  type MessageKey,
} from './index';

export interface I18nContextValue {
  readonly locale: Locale;
  readonly setLocale: (next: Locale) => void;
  readonly messages: MessageDictionary;
  readonly t: (key: MessageKey, params?: Readonly<Record<string, string | number>>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export interface I18nProviderProps {
  readonly initialLocale?: Locale | undefined;
  readonly children: ReactNode;
}

export function I18nProvider({ initialLocale = DEFAULT_LOCALE, children }: I18nProviderProps) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      messages: getMessages(locale),
      t: (key, params) => translate(locale, key, params),
    }),
    [locale, setLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (ctx !== null) {
    return ctx;
  }
  return {
    locale: DEFAULT_LOCALE,
    setLocale: () => {},
    messages: getMessages(DEFAULT_LOCALE),
    t: (key, params) => translate(DEFAULT_LOCALE, key, params),
  };
}
