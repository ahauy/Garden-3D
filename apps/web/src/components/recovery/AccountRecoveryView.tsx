'use client';

import type { MeProfile } from '@greenspace/contracts';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { PublicEntryShell } from '@/components/shells';
import {
  EmptyState,
  type ErrorRecoveryActionKind,
  ErrorState,
  LoadingState,
  SuccessState,
} from '@/components/ux-states';
import { useI18n } from '@/i18n/context';
import { createIdempotencyKey } from '@/lib/idempotency';

export interface AccountRecoveryViewProps {
  readonly onNavigate?: ((url: string) => void) | undefined;
}

type RecoveryState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'pending'; readonly profile: MeProfile }
  | { readonly kind: 'active' }
  | { readonly kind: 'restored' }
  | { readonly kind: 'error'; readonly error: unknown };

interface ApiEnvelope {
  readonly data?: MeProfile;
  readonly error?: { readonly code?: string; readonly request_id?: string };
}

const DAY_MS = 24 * 60 * 60 * 1000;

function defaultNavigate(url: string): void {
  window.location.assign(url);
}

async function readJsonSafe(res: Response): Promise<ApiEnvelope> {
  try {
    return (await res.json()) as ApiEnvelope;
  } catch {
    return {};
  }
}

function computeDaysRemaining(purgeAfterIso: string | null): number {
  if (!purgeAfterIso) {
    return 14;
  }
  const diffMs = new Date(purgeAfterIso).getTime() - Date.now();
  return Math.max(0, Math.ceil(diffMs / DAY_MS));
}

function formatDeadline(purgeAfterIso: string | null, locale: 'vi-VN' | 'en-US'): string {
  if (!purgeAfterIso) {
    return '—';
  }
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date(purgeAfterIso));
}

export function AccountRecoveryView({ onNavigate = defaultNavigate }: AccountRecoveryViewProps) {
  const { locale, t } = useI18n();
  const [state, setState] = useState<RecoveryState>({ kind: 'loading' });
  const [restoring, setRestoring] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [actionError, setActionError] = useState<unknown>(null);

  const loadRecoveryStatus = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      const res = await fetch('/api/v1/me', {
        method: 'GET',
        headers: { accept: 'application/json' },
      });
      const payload = await readJsonSafe(res);
      if (res.status === 401 || payload.error?.code === 'ERR_AUTH_001') {
        onNavigate('/');
        return;
      }
      if (!res.ok || !payload.data) {
        setState({ kind: 'error', error: { ...payload, status: res.status } });
        return;
      }
      if (payload.data.status !== 'pending_erasure') {
        setState({ kind: 'active' });
        return;
      }
      setState({ kind: 'pending', profile: payload.data });
    } catch {
      setState({ kind: 'error', error: { code: 'ERR_SYS_001', status: 503 } });
    }
  }, [onNavigate]);

  useEffect(() => {
    void loadRecoveryStatus();
  }, [loadRecoveryStatus]);

  function handleErrorAction(actionKind: ErrorRecoveryActionKind, isLoadError: boolean): void {
    if (actionKind === 'sign_in') {
      onNavigate('/');
    } else if (actionKind === 'navigate_spaces') {
      onNavigate('/spaces');
    } else if (isLoadError) {
      void loadRecoveryStatus();
    } else {
      setActionError(null);
    }
  }

  async function handleRestore(): Promise<void> {
    setRestoring(true);
    setActionError(null);
    try {
      const res = await fetch('/api/v1/me/erasure-cancel', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
          'idempotency-key': createIdempotencyKey(),
        },
        body: JSON.stringify({}),
      });
      const payload = await readJsonSafe(res);
      if (res.status === 401 || payload.error?.code === 'ERR_AUTH_001') {
        onNavigate('/');
        return;
      }
      if (!res.ok) {
        setActionError({ ...payload, status: res.status });
        return;
      }
      setState({ kind: 'restored' });
      onNavigate('/spaces');
    } catch {
      setActionError({ code: 'ERR_SYS_001', status: 503 });
    } finally {
      setRestoring(false);
    }
  }

  async function handleSignOut(): Promise<void> {
    setSigningOut(true);
    setActionError(null);
    try {
      const res = await fetch('/api/auth/signout', {
        method: 'POST',
        headers: { accept: 'application/json' },
      });
      if (!res.ok) {
        const payload = await readJsonSafe(res);
        setActionError({ ...payload, status: res.status });
        return;
      }
      onNavigate('/');
    } catch {
      setActionError({ code: 'ERR_SYS_001', status: 503 });
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <PublicEntryShell title={t('recovery.title')} description={t('recovery.description')}>
      <div className="space-y-4">
        {actionError !== null ? (
          <ErrorState error={actionError} onAction={(kind) => handleErrorAction(kind, false)} />
        ) : null}

        {state.kind === 'loading' ? (
          <LoadingState label={t('recovery.loading')} rows={3} />
        ) : null}

        {state.kind === 'error' ? (
          <ErrorState error={state.error} onAction={(kind) => handleErrorAction(kind, true)} />
        ) : null}

        {state.kind === 'active' ? (
          <div className="space-y-4">
            <EmptyState
              title={t('recovery.activeTitle')}
              description={t('recovery.activeDescription')}
            />
            <Link
              href="/spaces"
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-sm border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white transition-opacity duration-[var(--motion-fast)] hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
            >
              {t('recovery.goToSpaces')}
            </Link>
          </div>
        ) : null}

        {state.kind === 'restored' ? (
          <SuccessState
            badge="saved"
            title={t('recovery.restoredTitle')}
            description={t('recovery.restoredDescription')}
          />
        ) : null}

        {state.kind === 'pending' ? (
          <div className="space-y-4">
            <dl className="grid grid-cols-1 gap-3 rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-subtle)] p-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-[var(--text-muted)]">{t('recovery.deadlineLabel')}</dt>
                <dd className="mt-1 font-mono-telemetry tabular-nums text-sm font-medium text-[var(--text-primary)]">
                  {formatDeadline(state.profile.purge_after_at, locale)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--text-muted)]">
                  {t('recovery.daysRemainingLabel')}
                </dt>
                <dd className="mt-1 font-mono-telemetry tabular-nums text-sm font-medium text-[var(--status-warning)]">
                  {t('recovery.daysRemainingValue', {
                    days: computeDaysRemaining(state.profile.purge_after_at),
                  })}
                </dd>
              </div>
            </dl>

            <p className="text-sm leading-relaxed text-[var(--text-muted)]">
              {t('recovery.notice')}
            </p>

            <div className="space-y-3 pt-1">
              <button
                type="button"
                disabled={restoring || signingOut}
                onClick={() => void handleRestore()}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-sm border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-medium text-white transition-opacity duration-[var(--motion-fast)] hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] disabled:opacity-70"
              >
                {restoring ? t('recovery.restoring') : t('recovery.restoreCta')}
              </button>

              <div className="stable-hover-anchor w-full">
                <button
                  type="button"
                  disabled={restoring || signingOut}
                  onClick={() => void handleSignOut()}
                  className="stable-hover-inner inline-flex min-h-[44px] w-full items-center justify-center rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] disabled:opacity-70"
                >
                  {signingOut ? t('recovery.signingOut') : t('recovery.signOutCta')}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </PublicEntryShell>
  );
}
