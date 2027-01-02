'use client';

import { type RefObject, useEffect, useRef, useState } from 'react';
import { useI18n } from '@/i18n/context';

export interface ErasureConfirmDialogProps {
  readonly open: boolean;
  readonly submitting: boolean;
  readonly returnFocusRef: RefObject<HTMLButtonElement | null>;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const nodes = container.querySelectorAll<HTMLElement>(
    'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
  );
  return Array.from(nodes);
}

export function ErasureConfirmDialog({
  open,
  submitting,
  returnFocusRef,
  onCancel,
  onConfirm,
}: ErasureConfirmDialogProps) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const checkboxRef = useRef<HTMLInputElement | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmed(false);
      return undefined;
    }
    checkboxRef.current?.focus();
    const restoreTarget = returnFocusRef.current;
    return () => {
      restoreTarget?.focus();
    };
  }, [open, returnFocusRef]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const handleWindowKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        event.preventDefault();
        onCancel();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) {
        return;
      }
      const focusables = getFocusableElements(dialogRef.current);
      if (focusables.length === 0) {
        return;
      }
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      const activeEl = document.activeElement;
      const focusInside = activeEl instanceof Node && dialogRef.current.contains(activeEl);

      if (!focusInside) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && activeEl === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && activeEl === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleWindowKeyDown);
    return () => {
      window.removeEventListener('keydown', handleWindowKeyDown);
    };
  }, [open, submitting, onCancel]);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="erasure-dialog-title"
        aria-describedby="erasure-dialog-body"
        className="w-full max-w-md rounded-md border border-[var(--border-hairline-color)] border-t-2 border-t-[var(--status-error)] bg-[var(--bg-surface)] p-6 text-[var(--text-primary)]"
      >
        <h2
          id="erasure-dialog-title"
          className="font-display text-[20px] leading-[1.25] font-semibold text-[var(--text-primary)]"
        >
          {t('settings.erasure.dialogTitle')}
        </h2>
        <p id="erasure-dialog-body" className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
          {t('settings.erasure.dialogBody')}
        </p>

        <label className="mt-4 flex min-h-[44px] cursor-pointer items-start gap-3 rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-subtle)] p-3">
          <input
            ref={checkboxRef}
            type="checkbox"
            checked={confirmed}
            disabled={submitting}
            onChange={(event) => setConfirmed(event.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 accent-[var(--status-error)]"
          />
          <span className="text-xs leading-relaxed font-medium text-[var(--text-primary)]">
            {t('settings.erasure.dialogCheckbox')}
          </span>
        </label>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
          >
            {t('settings.erasure.dialogCancel')}
          </button>

          <button
            type="button"
            disabled={!confirmed || submitting}
            onClick={onConfirm}
            className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-[var(--status-error)] bg-[var(--status-error)] px-4 py-2 text-sm font-medium text-white transition-opacity duration-[var(--motion-fast)] hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--status-error)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting
              ? t('settings.erasure.dialogSubmitting')
              : t('settings.erasure.dialogConfirm')}
          </button>
        </div>
      </div>
    </div>
  );
}
