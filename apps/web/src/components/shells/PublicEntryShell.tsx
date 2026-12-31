'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useI18n } from '@/i18n/context';
import { LocaleSwitchButton } from './LocaleSwitchButton';

export interface PublicEntryShellProps {
  readonly title?: string | undefined;
  readonly description?: string | undefined;
  readonly children: ReactNode;
}

function PublicEntryHeader() {
  const { t } = useI18n();

  return (
    <header className="w-full border-b border-[var(--border-hairline-color)] bg-[var(--bg-surface)]">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--accent-primary)]"
          />
          <span className="font-display text-lg font-semibold tracking-tight text-[var(--text-primary)]">
            {t('brand.name')}
          </span>
          <span className="hidden truncate text-xs text-[var(--text-muted)] sm:inline">
            {t('brand.tagline')}
          </span>
        </div>

        <LocaleSwitchButton />
      </div>
    </header>
  );
}

function PublicEntryFooter() {
  const { t } = useI18n();

  return (
    <footer className="w-full border-t border-[var(--border-hairline-color)] bg-[var(--bg-surface)]">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-4 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>{t('shell.public.footerNote')}</p>
        <div className="flex items-center gap-2">
          <div className="stable-hover-anchor">
            <Link
              href="/privacy"
              className="stable-hover-inner inline-flex min-h-[44px] items-center rounded px-3 text-xs font-medium text-[var(--text-primary)] lg:min-h-[36px]"
            >
              {t('legal.privacy')}
            </Link>
          </div>
          <div className="stable-hover-anchor">
            <Link
              href="/terms"
              className="stable-hover-inner inline-flex min-h-[44px] items-center rounded px-3 text-xs font-medium text-[var(--text-primary)] lg:min-h-[36px]"
            >
              {t('legal.terms')}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function PublicEntryShell({ title, description, children }: PublicEntryShellProps) {
  const { t } = useI18n();

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a
        href="#public-main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded focus:border focus:border-[var(--accent-primary)] focus:bg-[var(--bg-surface)] focus:px-3 focus:py-2 focus:text-sm focus:font-medium"
      >
        {t('shell.public.skipToContent')}
      </a>

      <PublicEntryHeader />

      <main
        id="public-main-content"
        className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-8 sm:px-6"
      >
        <section className="rounded-md border border-[var(--border-hairline-color)] bg-[var(--bg-surface)] p-6">
          {title ? (
            <h1 className="font-display text-[28px] leading-[1.2] font-semibold text-[var(--text-primary)]">
              {title}
            </h1>
          ) : null}
          {description ? (
            <p className="mt-2 text-sm leading-[1.5] text-[var(--text-muted)]">{description}</p>
          ) : null}
          <div className={title || description ? 'mt-5' : undefined}>{children}</div>
        </section>
      </main>

      <PublicEntryFooter />
    </div>
  );
}
