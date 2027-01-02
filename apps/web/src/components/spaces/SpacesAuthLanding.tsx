'use client';

import type { MeProfile } from '@greenspace/contracts';
import { useEffect, useState } from 'react';
import { WorkbenchShell } from '@/components/shells';
import { ErrorState, LoadingState, SuccessState } from '@/components/ux-states';
import { useI18n } from '@/i18n/context';

export interface SpacesAuthLandingProps {
  readonly onNavigate?: ((url: string) => void) | undefined;
}

type SessionViewState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'authenticated'; readonly profile: MeProfile }
  | { readonly kind: 'error'; readonly error: unknown };

function defaultNavigate(url: string): void {
  window.location.assign(url);
}

export function SpacesAuthLanding({ onNavigate = defaultNavigate }: SpacesAuthLandingProps) {
  const { t } = useI18n();
  const [state, setState] = useState<SessionViewState>({ kind: 'loading' });
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<unknown>(null);

  useEffect(() => {
    let active = true;

    async function loadSession() {
      try {
        const res = await fetch('/api/v1/me', {
          method: 'GET',
          headers: { accept: 'application/json' },
        });
        const payload = (await res.json().catch(() => ({}))) as {
          readonly data?: MeProfile;
          readonly error?: { readonly code?: string; readonly request_id?: string };
        };

        if (!active) {
          return;
        }
        if (res.status === 401 || payload.error?.code === 'ERR_AUTH_001') {
          onNavigate('/');
          return;
        }
        if (res.status === 403 && payload.error?.code === 'ERR_AUTH_004') {
          onNavigate('/account/recovery');
          return;
        }
        if (!res.ok || !payload.data) {
          setState({ kind: 'error', error: { ...payload, status: res.status } });
          return;
        }
        if (payload.data.status === 'pending_erasure') {
          onNavigate('/account/recovery');
          return;
        }
        setState({ kind: 'authenticated', profile: payload.data });
      } catch {
        if (active) {
          setState({ kind: 'error', error: { code: 'ERR_SYS_001', status: 503 } });
        }
      }
    }

    void loadSession();
    return () => {
      active = false;
    };
  }, [onNavigate]);

  async function handleSignOut(): Promise<void> {
    setSigningOut(true);
    setSignOutError(null);
    try {
      const res = await fetch('/api/auth/signout', {
        method: 'POST',
        headers: { accept: 'application/json' },
      });
      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        setSignOutError({ ...payload, status: res.status });
        setSigningOut(false);
        return;
      }
      onNavigate('/');
    } catch {
      setSignOutError({ code: 'ERR_SYS_001', status: 503 });
      setSigningOut(false);
    }
  }

  const localizedAgeMode =
    state.kind === 'authenticated'
      ? state.profile.age_gate_mode === 'guardian_consented'
        ? t('spaces.landing.ageMode.guardian_consented')
        : t('spaces.landing.ageMode.self_16_plus')
      : '';

  return (
    <WorkbenchShell
      activeNav="spaces"
      spacesCount={{ count: 0, max: 8 }}
      telemetryPanel={
        <div className="space-y-3">
          <p className="text-xs text-[var(--text-muted)]">{t('spaces.landing.nextStoryHint')}</p>
          <button
            type="button"
            disabled={signingOut}
            onClick={handleSignOut}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] disabled:opacity-70"
          >
            {signingOut ? t('spaces.landing.signingOut') : t('spaces.landing.signOut')}
          </button>
        </div>
      }
    >
      <div className="mx-auto max-w-2xl space-y-4 px-4 py-6 sm:px-6">
        <h1 className="font-display text-[28px] leading-[1.2] font-semibold text-[var(--text-primary)]">
          {t('spaces.landing.title')}
        </h1>

        {signOutError !== null ? (
          <ErrorState error={signOutError} onAction={() => void handleSignOut()} />
        ) : null}

        {state.kind === 'loading' ? (
          <LoadingState label={t('spaces.landing.loadingSession')} rows={3} />
        ) : null}

        {state.kind === 'error' ? (
          <ErrorState error={state.error} onAction={() => onNavigate('/')} />
        ) : null}

        {state.kind === 'authenticated' ? (
          <SuccessState
            badge="saved"
            title={t('spaces.landing.welcome', { name: state.profile.display_name })}
            description={t('spaces.landing.sessionVerified')}
            metric={{
              label: t('spaces.landing.ageModeLabel'),
              value: localizedAgeMode,
            }}
          />
        ) : null}
      </div>
    </WorkbenchShell>
  );
}
