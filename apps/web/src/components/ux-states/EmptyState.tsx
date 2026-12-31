'use client';

import type { ReactNode } from 'react';
import { useI18n } from '../../i18n/context';

export interface EmptyStateAction {
  readonly label: string;
  readonly onClick: () => void;
}

export interface EmptyStateProps {
  readonly title?: string | undefined;
  readonly description?: string | undefined;
  readonly icon?: ReactNode | undefined;
  readonly action?: EmptyStateAction | undefined;
  readonly actionSlot?: ReactNode | undefined;
  readonly className?: string | undefined;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  actionSlot,
  className,
}: EmptyStateProps) {
  const { t } = useI18n();
  const resolvedTitle = title ?? t('ux.empty.defaultTitle');
  const resolvedDescription = description ?? t('ux.empty.defaultDescription');

  return (
    <section
      className={[
        'flex flex-col items-center justify-center rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-surface)] px-6 py-8 text-center text-[var(--text-primary)]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      data-ux-state="empty"
    >
      <div
        aria-hidden="true"
        className="mb-3 flex h-10 w-10 items-center justify-center rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-subtle)] text-[var(--accent-primary)]"
      >
        {icon ?? (
          <svg
            aria-hidden="true"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            viewBox="0 0 24 24"
          >
            <path d="M12 20V10" strokeLinecap="round" />
            <path d="M12 12C12 7.5 15.5 5 20 5C20 9.5 17.5 13 12 13" strokeLinecap="round" />
            <path d="M12 15C12 11 9 8.5 5 8.5C5 12.5 7.5 15.5 12 15.5" strokeLinecap="round" />
          </svg>
        )}
      </div>

      <h2 className="font-display text-lg font-semibold leading-snug text-[var(--text-primary)]">
        {resolvedTitle}
      </h2>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[var(--text-muted)]">
        {resolvedDescription}
      </p>

      {action ? (
        <button
          type="button"
          onClick={action.onClick}
          className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-sm border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white transition-colors duration-[var(--motion-fast)] hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
        >
          {action.label}
        </button>
      ) : null}

      {actionSlot ? <div className="mt-5">{actionSlot}</div> : null}
    </section>
  );
}
