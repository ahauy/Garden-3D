'use client';

import { translate, type Locale } from '../../i18n';
import { useI18n } from '../../i18n/context';
import {
  ERROR_ACTION_LABEL_KEYS,
  mapApiErrorToRecovery,
  type ErrorRecoveryActionKind,
} from './error-mapper';

export interface ErrorStateProps {
  readonly error: unknown;
  readonly locale?: Locale | undefined;
  readonly onAction?: ((actionKind: ErrorRecoveryActionKind) => void) | undefined;
  readonly actionKindOverride?: ErrorRecoveryActionKind | undefined;
  readonly actionLabelOverride?: string | undefined;
  readonly className?: string | undefined;
}

export function ErrorState({
  error,
  locale,
  onAction,
  actionKindOverride,
  actionLabelOverride,
  className,
}: ErrorStateProps) {
  const i18n = useI18n();
  const resolvedLocale = locale ?? i18n.locale;
  const recovery = mapApiErrorToRecovery(error, resolvedLocale);

  const effectiveActionKind = actionKindOverride ?? recovery.actionKind;
  const effectiveActionLabel =
    actionLabelOverride ??
    (actionKindOverride
      ? translate(resolvedLocale, ERROR_ACTION_LABEL_KEYS[actionKindOverride])
      : recovery.actionLabel);

  return (
    <section
      role="alert"
      className={[
        'rounded-sm border border-[var(--border-hairline-color)] border-l-2 border-l-[var(--status-error)] bg-[var(--bg-surface)] p-5 text-[var(--text-primary)]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      data-ux-state="error"
      data-error-code={recovery.code}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-subtle)] text-[var(--status-error)]"
        >
          <svg
            aria-hidden="true"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8V12.5" strokeLinecap="round" />
            <circle cx="12" cy="16" r="0.75" fill="currentColor" />
          </svg>
        </span>

        <div className="min-w-0 flex-1">
          <h2 className="font-display text-base font-semibold leading-snug text-[var(--text-primary)]">
            {recovery.title}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-[var(--text-muted)]">
            {recovery.message}
          </p>

          <dl className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-telemetry tabular-nums text-xs text-[var(--text-muted)]">
            <div>
              <dt className="sr-only">{translate(resolvedLocale, 'ux.error.codeLabel')}</dt>
              <dd>{recovery.code}</dd>
            </div>
            {recovery.httpStatus !== null ? (
              <div>
                <dt className="sr-only">{translate(resolvedLocale, 'ux.error.httpStatusLabel')}</dt>
                <dd>HTTP {recovery.httpStatus}</dd>
              </div>
            ) : null}
            {recovery.requestId !== null ? (
              <div className="flex items-center gap-1">
                <dt>{translate(resolvedLocale, 'ux.error.referenceId')}:</dt>
                <dd>{recovery.requestId}</dd>
              </div>
            ) : null}
          </dl>

          <div className="mt-4">
            <button
              type="button"
              disabled={onAction === undefined}
              onClick={onAction ? () => onAction(effectiveActionKind) : undefined}
              className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white transition-colors duration-[var(--motion-fast)] hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] disabled:cursor-default disabled:opacity-70"
            >
              {effectiveActionLabel}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
