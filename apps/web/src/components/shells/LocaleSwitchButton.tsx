'use client';

import { useI18n } from '@/i18n/context';

export function LocaleSwitchButton() {
  const { locale, setLocale, t } = useI18n();
  const nextLocale = locale === 'vi-VN' ? 'en-US' : 'vi-VN';
  const nextLocaleLabel = nextLocale === 'vi-VN' ? t('locale.vi') : t('locale.en');

  return (
    <div className="stable-hover-anchor">
      <button
        type="button"
        onClick={() => setLocale(nextLocale)}
        aria-label={`${t('locale.switch')}: ${nextLocaleLabel}`}
        className="stable-hover-inner inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded px-2.5 text-xs font-medium text-[var(--text-primary)] lg:min-h-[36px]"
      >
        {nextLocaleLabel}
      </button>
    </div>
  );
}
