'use client';

import { useI18n } from '../../i18n/context';
import { useReducedMotion } from '../../lib/reduced-motion';

const SKELETON_WIDTH_CLASSES = ['w-2/3', 'w-full', 'w-5/6', 'w-3/4'] as const;

export interface LoadingStateProps {
  readonly label?: string | undefined;
  readonly rows?: number | undefined;
  readonly progressPercent?: number | undefined;
  readonly className?: string | undefined;
}

function clampRows(rows: number): number {
  if (!Number.isFinite(rows)) {
    return 3;
  }
  return Math.min(8, Math.max(1, Math.trunc(rows)));
}

function clampPercent(value: number | undefined): number | null {
  if (value === undefined || !Number.isFinite(value)) {
    return null;
  }
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function LoadingState({
  label,
  rows = 3,
  progressPercent,
  className,
}: LoadingStateProps) {
  const { t } = useI18n();
  const reducedMotion = useReducedMotion();
  const resolvedLabel = label ?? t('ux.loading.defaultLabel');
  const rowCount = clampRows(rows);
  const percent = clampPercent(progressPercent);

  return (
    <section
      role="status"
      aria-busy="true"
      aria-live="polite"
      className={[
        'rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-surface)] p-5 text-[var(--text-primary)]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      data-ux-state="loading"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-[var(--text-primary)]">{resolvedLabel}</p>
        {percent !== null ? (
          <span className="font-mono-telemetry tabular-nums text-xs text-[var(--text-muted)]">
            {t('ux.loading.progress', { percent })}
          </span>
        ) : null}
      </div>

      {percent !== null ? (
        <div
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-3 h-2 w-full overflow-hidden rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-subtle)]"
        >
          <div
            className="h-full w-full origin-left bg-[var(--accent-primary)] transition-transform duration-[var(--motion-fast)]"
            style={{ transform: `scaleX(${percent / 100})` }}
          />
        </div>
      ) : null}

      <div className="mt-4 space-y-2.5" aria-hidden="true">
        {Array.from({ length: rowCount }, (_, index) => {
          const widthClass = SKELETON_WIDTH_CLASSES[index % SKELETON_WIDTH_CLASSES.length] ?? 'w-full';
          return (
            <div
              key={index}
              data-skeleton-bar="true"
              className={[
                'h-3.5 rounded-sm bg-[var(--bg-subtle)]',
                widthClass,
                reducedMotion ? null : 'animate-pulse',
              ]
                .filter(Boolean)
                .join(' ')}
            />
          );
        })}
      </div>
    </section>
  );
}
