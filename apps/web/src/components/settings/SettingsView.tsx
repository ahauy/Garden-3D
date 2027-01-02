'use client';

import type { LocaleCode, MeProfile } from '@greenspace/contracts';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { WorkbenchShell } from '@/components/shells';
import {
  type ErrorRecoveryActionKind,
  ErrorState,
  LoadingState,
  SuccessState,
} from '@/components/ux-states';
import type { MessageKey } from '@/i18n';
import { useI18n } from '@/i18n/context';
import {
  GRAPHICS_QUALITY_TIERS,
  type GraphicsQualityTier,
  useGraphicsPreference,
} from '@/lib/graphics-prefs';
import { createIdempotencyKey } from '@/lib/idempotency';
import { ErasureConfirmDialog } from './ErasureConfirmDialog';

export interface SettingsViewProps {
  readonly onNavigate?: ((url: string) => void) | undefined;
}

type LoadState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly profile: MeProfile }
  | { readonly kind: 'error'; readonly error: unknown };

interface ApiEnvelope {
  readonly data?: MeProfile;
  readonly error?: { readonly code?: string; readonly request_id?: string };
}

const GRAPHICS_LABELS: Readonly<Record<GraphicsQualityTier, MessageKey>> = Object.freeze({
  high: 'graphics.high',
  balanced: 'graphics.balanced',
  low: 'graphics.low',
  '2d-fallback': 'graphics.2d-fallback',
});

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

function GraphicsPreferenceSection({
  tier,
  onChangeTier,
  onReset,
}: {
  readonly tier: GraphicsQualityTier;
  readonly onChangeTier: (next: GraphicsQualityTier) => void;
  readonly onReset: () => void;
}) {
  const { t } = useI18n();

  return (
    <section className="rounded-md border border-[var(--border-hairline-color)] bg-[var(--bg-surface)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-[20px] leading-[1.25] font-semibold text-[var(--text-primary)]">
          {t('settings.graphics.title')}
        </h2>
        <span className="rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-subtle)] px-2 py-0.5 text-xs text-[var(--text-muted)]">
          {t('settings.graphics.localBadge')}
        </span>
      </div>
      <p className="mt-1.5 text-sm text-[var(--text-muted)]">{t('settings.graphics.description')}</p>

      <fieldset className="mt-4">
        <legend className="sr-only">{t('graphics.label')}</legend>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {GRAPHICS_QUALITY_TIERS.map((option) => {
            const selected = tier === option;
            return (
              <label
                key={option}
                className={[
                  'inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-sm border px-3 py-2 text-sm font-medium transition-colors duration-[var(--motion-fast)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--accent-primary)]',
                  selected
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                    : 'border-[var(--border-hairline-color)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]',
                ].join(' ')}
              >
                <input
                  type="radio"
                  name="device_graphics_tier"
                  value={option}
                  checked={selected}
                  onChange={() => onChangeTier(option)}
                  className="sr-only"
                />
                <span>{t(GRAPHICS_LABELS[option])}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-3">
        <button
          type="button"
          onClick={onReset}
          className="inline-flex min-h-[44px] items-center rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
        >
          {t('settings.graphics.reset')}
        </button>
      </div>
    </section>
  );
}

export function SettingsView({ onNavigate = defaultNavigate }: SettingsViewProps) {
  const { setLocale, t } = useI18n();
  const { tier, setTier, resetTier } = useGraphicsPreference();
  const deleteTriggerRef = useRef<HTMLButtonElement | null>(null);

  const [loadState, setLoadState] = useState<LoadState>({ kind: 'loading' });
  const [displayName, setDisplayName] = useState('');
  const [selectedLocale, setSelectedLocale] = useState<LocaleCode>('vi-VN');
  const [savingProfile, setSavingProfile] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<'idle' | 'saved'>('idle');
  const [actionError, setActionError] = useState<unknown>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [requestingErasure, setRequestingErasure] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoadState({ kind: 'loading' });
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
      if (res.status === 403 && payload.error?.code === 'ERR_AUTH_004') {
        onNavigate('/account/recovery');
        return;
      }
      if (!res.ok || !payload.data) {
        setLoadState({ kind: 'error', error: { ...payload, status: res.status } });
        return;
      }
      if (payload.data.status === 'pending_erasure') {
        onNavigate('/account/recovery');
        return;
      }
      setDisplayName(payload.data.display_name);
      setSelectedLocale(payload.data.locale);
      setLoadState({ kind: 'ready', profile: payload.data });
    } catch {
      setLoadState({ kind: 'error', error: { code: 'ERR_SYS_001', status: 503 } });
    }
  }, [onNavigate]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  function handleErrorAction(actionKind: ErrorRecoveryActionKind, isLoadError: boolean): void {
    if (actionKind === 'sign_in') {
      onNavigate('/');
    } else if (actionKind === 'cancel_erasure') {
      onNavigate('/account/recovery');
    } else if (actionKind === 'navigate_spaces') {
      onNavigate('/spaces');
    } else if (isLoadError) {
      void loadProfile();
    } else {
      setActionError(null);
    }
  }

  async function handleProfileSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const trimmed = displayName.trim();
    if (trimmed.length === 0 || trimmed.length > 64 || trimmed.includes('@')) {
      setActionError({ code: 'ERR_SPACE_002', status: 422 });
      return;
    }

    setSavingProfile(true);
    setActionError(null);
    setSaveFeedback('idle');
    try {
      const res = await fetch('/api/v1/me', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ display_name: trimmed, locale: selectedLocale }),
      });
      const payload = await readJsonSafe(res);
      if (res.status === 401 || payload.error?.code === 'ERR_AUTH_001') {
        onNavigate('/');
        return;
      }
      if (res.status === 403 && payload.error?.code === 'ERR_AUTH_004') {
        onNavigate('/account/recovery');
        return;
      }
      if (!res.ok || !payload.data) {
        setActionError({ ...payload, status: res.status });
        return;
      }
      setLoadState({ kind: 'ready', profile: payload.data });
      setLocale(payload.data.locale);
      setSaveFeedback('saved');
    } catch {
      setActionError({ code: 'ERR_SYS_001', status: 503 });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleConfirmErasure(): Promise<void> {
    setRequestingErasure(true);
    setActionError(null);
    try {
      const res = await fetch('/api/v1/me/erasure-request', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
          'idempotency-key': createIdempotencyKey(),
        },
        body: JSON.stringify({}),
      });
      const payload = await readJsonSafe(res);
      setDialogOpen(false);
      if (res.status === 401 || payload.error?.code === 'ERR_AUTH_001') {
        onNavigate('/');
        return;
      }
      if (res.status === 403 && payload.error?.code === 'ERR_AUTH_004') {
        onNavigate('/account/recovery');
        return;
      }
      if (!res.ok) {
        setActionError({ ...payload, status: res.status });
        return;
      }
      onNavigate('/account/recovery');
    } catch {
      setDialogOpen(false);
      setActionError({ code: 'ERR_SYS_001', status: 503 });
    } finally {
      setRequestingErasure(false);
    }
  }

  return (
    <WorkbenchShell
      activeNav="settings"
      graphicsTier={tier}
      telemetryPanel={
        <div className="space-y-3 text-xs text-[var(--text-muted)]">
          <p className="font-medium text-[var(--text-primary)]">{t('settings.graphics.localBadge')}</p>
          <p>{t('settings.graphics.description')}</p>
        </div>
      }
    >
      <div className="mx-auto max-w-2xl space-y-6 px-4 py-6 sm:px-6">
        <header>
          <h1 className="font-display text-[28px] leading-[1.2] font-semibold text-[var(--text-primary)]">
            {t('settings.title')}
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-muted)]">{t('settings.description')}</p>
        </header>

        {loadState.kind === 'loading' ? (
          <LoadingState label={t('settings.loadingProfile')} rows={4} />
        ) : null}

        {loadState.kind === 'error' ? (
          <ErrorState
            error={loadState.error}
            onAction={(kind) => handleErrorAction(kind, true)}
          />
        ) : null}

        {actionError !== null ? (
          <ErrorState error={actionError} onAction={(kind) => handleErrorAction(kind, false)} />
        ) : null}

        {saveFeedback === 'saved' ? (
          <SuccessState
            badge="saved"
            title={t('settings.profile.savedTitle')}
            description={t('settings.profile.savedDescription')}
          />
        ) : null}

        {loadState.kind === 'ready' ? (
          <>
            <section className="rounded-md border border-[var(--border-hairline-color)] bg-[var(--bg-surface)] p-5">
              <h2 className="font-display text-[20px] leading-[1.25] font-semibold text-[var(--text-primary)]">
                {t('settings.profile.title')}
              </h2>
              <form onSubmit={handleProfileSubmit} noValidate className="mt-4 space-y-4">
                <div>
                  <label htmlFor="settings-display-name" className="block text-sm font-medium text-[var(--text-primary)]">
                    {t('settings.profile.displayNameLabel')}
                  </label>
                  <input
                    id="settings-display-name"
                    type="text"
                    maxLength={64}
                    disabled={savingProfile}
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                  />
                </div>

                <div>
                  <label htmlFor="settings-locale" className="block text-sm font-medium text-[var(--text-primary)]">
                    {t('settings.profile.localeLabel')}
                  </label>
                  <select
                    id="settings-locale"
                    disabled={savingProfile}
                    value={selectedLocale}
                    onChange={(event) => setSelectedLocale(event.target.value as LocaleCode)}
                    className="mt-1 min-h-[44px] w-full rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                  >
                    <option value="vi-VN">{t('locale.vi')}</option>
                    <option value="en-US">{t('locale.en')}</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white transition-opacity duration-[var(--motion-fast)] hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] disabled:opacity-70"
                >
                  {savingProfile ? t('settings.profile.saving') : t('settings.profile.save')}
                </button>
              </form>
            </section>

            <GraphicsPreferenceSection tier={tier} onChangeTier={setTier} onReset={resetTier} />

            <section className="rounded-md border border-[var(--border-hairline-color)] border-l-2 border-l-[var(--status-error)] bg-[var(--bg-surface)] p-5">
              <h2 className="font-display text-[20px] leading-[1.25] font-semibold text-[var(--text-primary)]">
                {t('settings.erasure.title')}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">
                {t('settings.erasure.description')}
              </p>
              <div className="mt-4">
                <button
                  ref={deleteTriggerRef}
                  type="button"
                  onClick={() => setDialogOpen(true)}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-[var(--status-error)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--status-error)] transition-colors duration-[var(--motion-fast)] hover:bg-[var(--status-error)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--status-error)]"
                >
                  {t('settings.erasure.openDialog')}
                </button>
              </div>
            </section>
          </>
        ) : null}
      </div>

      <ErasureConfirmDialog
        open={dialogOpen}
        submitting={requestingErasure}
        returnFocusRef={deleteTriggerRef}
        onCancel={() => setDialogOpen(false)}
        onConfirm={() => void handleConfirmErasure()}
      />
    </WorkbenchShell>
  );
}
