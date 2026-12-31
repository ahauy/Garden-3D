'use client';

import type { MessageKey } from '../../i18n';
import { useI18n } from '../../i18n/context';

export type SuccessBadgeKind = 'saved' | 'running' | 'paused' | 'syncing' | 'conflict';

const BADGE_KEY_MAP: Readonly<Record<SuccessBadgeKind, MessageKey>> = Object.freeze({
  saved: 'ux.success.saved',
  running: 'ux.success.running',
  paused: 'ux.success.paused',
  syncing: 'ux.success.syncing',
  conflict: 'ux.success.conflict',
});

const BADGE_TONE_MAP: Readonly<Record<SuccessBadgeKind, string>> = Object.freeze({
  saved: 'text-[var(--status-success)]',
  running: 'text-[var(--status-success)]',
  paused: 'text-[var(--status-warning)]',
  syncing: 'text-[var(--status-info)]',
  conflict: 'text-[var(--status-error)]',
});

const BADGE_BORDER_MAP: Readonly<Record<SuccessBadgeKind, string>> = Object.freeze({
  saved: 'border-l-[var(--status-success)]',
  running: 'border-l-[var(--status-success)]',
  paused: 'border-l-[var(--status-warning)]',
  syncing: 'border-l-[var(--status-info)]',
  conflict: 'border-l-[var(--status-error)]',
});

function StatusBadgeIcon({ badge }: { readonly badge?: SuccessBadgeKind | undefined }) {
  if (badge === 'conflict') {
    return (
      <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8V12.5" strokeLinecap="round" />
        <circle cx="12" cy="16" r="0.75" fill="currentColor" />
      </svg>
    );
  }
  if (badge === 'paused') {
    return (
      <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path d="M9 6V18M15 6V18" strokeLinecap="round" />
      </svg>
    );
  }
  if (badge === 'syncing') {
    return (
      <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path d="M4 12a8 8 0 0 1 13.5-5.8M20 12a8 8 0 0 1-13.5 5.8" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path d="M5 12.5L9.5 17L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export interface SuccessStateMetric {
  readonly label: string;
  readonly value: string | number;
}

export interface SuccessStateAction {
  readonly label: string;
  readonly onClick: () => void;
}

export interface SuccessStateProps {
  readonly title?: string | undefined;
  readonly description?: string | undefined;
  readonly badge?: SuccessBadgeKind | undefined;
  readonly metric?: SuccessStateMetric | undefined;
  readonly action?: SuccessStateAction | undefined;
  readonly className?: string | undefined;
}

export function SuccessState({
  title,
  description,
  badge,
  metric,
  action,
  className,
}: SuccessStateProps) {
  const { t } = useI18n();
  const resolvedTitle = title ?? t('ux.success.defaultTitle');
  const badgeTone = badge ? BADGE_TONE_MAP[badge] : 'text-[var(--status-success)]';
  const borderAccent = badge ? BADGE_BORDER_MAP[badge] : 'border-l-[var(--status-success)]';

  return (
    <section
      role="status"
      aria-live="polite"
      className={[
        'rounded-sm border border-[var(--border-hairline-color)] border-l-2 bg-[var(--bg-surface)] p-4 text-[var(--text-primary)]',
        borderAccent,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      data-ux-state="success"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span
            aria-hidden="true"
            className={[
              'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-subtle)]',
              badgeTone,
            ].join(' ')}
          >
            <StatusBadgeIcon badge={badge} />
          </span>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-[var(--text-primary)]">{resolvedTitle}</p>
              {badge ? (
                <span
                  className={[
                    'inline-flex items-center rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-medium',
                    badgeTone,
                  ].join(' ')}
                >
                  {t(BADGE_KEY_MAP[badge])}
                </span>
              ) : null}
            </div>
            {description ? (
              <p className="mt-1 text-sm leading-relaxed text-[var(--text-muted)]">{description}</p>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-3">
          {metric ? (
            <div className="rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-subtle)] px-2.5 py-1 text-right">
              <span className="block text-[11px] text-[var(--text-muted)]">{metric.label}</span>
              <span className="font-mono-telemetry tabular-nums text-xs font-medium text-[var(--text-primary)]">
                {metric.value}
              </span>
            </div>
          ) : null}

          {action ? (
            <button
              type="button"
              onClick={action.onClick}
              className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-surface)] px-3 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors duration-[var(--motion-fast)] hover:border-[var(--accent-primary)] hover:bg-[var(--accent-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
            >
              {action.label}
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
