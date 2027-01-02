'use client';

import type { AgeGateMode } from '@greenspace/contracts';
import Link from 'next/link';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { PublicEntryShell } from '@/components/shells';
import { EmptyState, ErrorState, LoadingState, SuccessState } from '@/components/ux-states';
import { useI18n } from '@/i18n/context';
import { ParentalConsentFieldset } from './ParentalConsentFieldset';

export interface LandingAuthViewProps {
  readonly initialAuthError?: string | undefined;
  readonly initialFallback?: string | undefined;
  readonly onNavigate?: ((url: string) => void) | undefined;
}

type AuthUiState =
  | { readonly kind: 'empty' }
  | { readonly kind: 'loading'; readonly provider: 'email' | 'google' }
  | { readonly kind: 'error'; readonly error: unknown; readonly showEmailFallback: boolean }
  | { readonly kind: 'success'; readonly maskedEmail: string };

interface AuthApiResponse {
  readonly data?: { readonly masked_email?: string; readonly authorization_url?: string };
  readonly error?: { readonly code?: string; readonly request_id?: string };
}

function defaultNavigate(url: string): void {
  window.location.assign(url);
}

function buildInitialUiState(initialAuthError?: string, initialFallback?: string): AuthUiState {
  if (!initialAuthError) {
    return { kind: 'empty' };
  }
  return {
    kind: 'error',
    error: { code: initialAuthError },
    showEmailFallback: initialFallback === 'email' || initialAuthError === 'ERR_SYS_001',
  };
}

async function postAuthJson(
  url: string,
  body: Readonly<Record<string, unknown>>,
): Promise<{ readonly ok: boolean; readonly status: number; readonly payload: AuthApiResponse }> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(body),
  });
  const payload = (await response.json()) as AuthApiResponse;
  return { ok: response.ok, status: response.status, payload };
}

export function LandingAuthView({
  initialAuthError,
  initialFallback,
  onNavigate = defaultNavigate,
}: LandingAuthViewProps) {
  const { locale, t } = useI18n();
  const emailInputRef = useRef<HTMLInputElement | null>(null);

  const [ageGateMode, setAgeGateMode] = useState<AgeGateMode | ''>('');
  const [guardianConsentAccepted, setGuardianConsentAccepted] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [uiState, setUiState] = useState<AuthUiState>(() =>
    buildInitialUiState(initialAuthError, initialFallback),
  );

  useEffect(() => {
    if (initialAuthError !== undefined || typeof window === 'undefined') {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const queryError = params.get('authError');
    if (queryError) {
      setUiState(buildInitialUiState(queryError, params.get('fallback') ?? undefined));
    }
  }, [initialAuthError]);

  function focusEmailInput(): void {
    setUiState({ kind: 'empty' });
    emailInputRef.current?.focus();
  }

  function showConsentValidationError(): void {
    setUiState({ kind: 'error', error: { code: 'ERR_AUTH_002', status: 400 }, showEmailFallback: false });
  }

  function hasValidConsentInput(): boolean {
    if (ageGateMode !== 'self_16_plus' && ageGateMode !== 'guardian_consented') {
      showConsentValidationError();
      return false;
    }
    if (ageGateMode === 'guardian_consented' && !guardianConsentAccepted) {
      showConsentValidationError();
      return false;
    }
    if (displayName.trim().includes('@')) {
      showConsentValidationError();
      return false;
    }
    return true;
  }

  function buildConsentPayload(): Record<string, unknown> {
    const trimmedName = displayName.trim();
    return {
      ...(trimmedName.length > 0 ? { display_name: trimmedName } : {}),
      locale,
      age_gate_mode: ageGateMode,
      guardian_consent_accepted:
        ageGateMode === 'guardian_consented' ? guardianConsentAccepted : undefined,
    };
  }

  async function handleEmailSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const trimmedEmail = email.trim().toLowerCase();
    if (!hasValidConsentInput() || !trimmedEmail.includes('@')) {
      showConsentValidationError();
      return;
    }

    setUiState({ kind: 'loading', provider: 'email' });
    try {
      const { ok, status, payload } = await postAuthJson('/api/auth/email/request', {
        email: trimmedEmail,
        ...buildConsentPayload(),
      });
      if (!ok) {
        setUiState({ kind: 'error', error: { ...payload, status }, showEmailFallback: false });
        return;
      }
      setUiState({ kind: 'success', maskedEmail: payload.data?.masked_email ?? trimmedEmail });
    } catch {
      setUiState({ kind: 'error', error: { code: 'ERR_SYS_001', status: 503 }, showEmailFallback: false });
    }
  }

  async function handleGoogleStart(): Promise<void> {
    if (!hasValidConsentInput()) {
      return;
    }

    setUiState({ kind: 'loading', provider: 'google' });
    try {
      const { ok, status, payload } = await postAuthJson(
        '/api/auth/google/start',
        buildConsentPayload(),
      );
      if (!ok || !payload.data?.authorization_url) {
        setUiState({
          kind: 'error',
          error: { ...payload, status },
          showEmailFallback: status >= 500 || payload.error?.code === 'ERR_SYS_001',
        });
        return;
      }
      onNavigate(payload.data.authorization_url);
    } catch {
      setUiState({ kind: 'error', error: { code: 'ERR_SYS_001', status: 503 }, showEmailFallback: true });
    }
  }

  const isLoading = uiState.kind === 'loading';

  return (
    <PublicEntryShell title={t('shell.home.heading')} description={t('shell.home.description')}>
      <div className="space-y-5">
        {uiState.kind === 'empty' ? (
          <EmptyState title={t('auth.empty.title')} description={t('auth.empty.description')} />
        ) : null}

        {uiState.kind === 'loading' ? (
          <LoadingState
            label={uiState.provider === 'google' ? t('auth.loading.google') : t('auth.loading.email')}
            rows={2}
          />
        ) : null}

        {uiState.kind === 'error' ? (
          <div className="space-y-3">
            <ErrorState
              error={uiState.error}
              actionLabelOverride={uiState.showEmailFallback ? t('auth.fallback.useEmailCta') : undefined}
              onAction={focusEmailInput}
            />
            {uiState.showEmailFallback ? (
              <p
                role="status"
                className="rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
              >
                {t('auth.fallback.googleNotice')}
              </p>
            ) : null}
          </div>
        ) : null}

        {uiState.kind === 'success' ? (
          <SuccessState
            badge="saved"
            title={t('auth.success.emailTitle')}
            description={t('auth.success.emailDescription', { maskedEmail: uiState.maskedEmail })}
            action={{ label: t('auth.success.resetAction'), onClick: focusEmailInput }}
          />
        ) : null}

        <form onSubmit={handleEmailSubmit} noValidate className="space-y-4">
          <ParentalConsentFieldset
            ageGateMode={ageGateMode}
            guardianConsentAccepted={guardianConsentAccepted}
            disabled={isLoading}
            onChangeMode={(mode) => {
              setAgeGateMode(mode);
              if (mode === 'self_16_plus') {
                setGuardianConsentAccepted(false);
              }
            }}
            onChangeGuardianAccepted={setGuardianConsentAccepted}
          />

          <div className="space-y-3">
            <div>
              <label htmlFor="auth-display-name" className="block text-sm font-medium text-[var(--text-primary)]">
                {t('auth.form.displayNameLabel')}
              </label>
              <input
                id="auth-display-name"
                name="display_name"
                type="text"
                maxLength={64}
                autoComplete="nickname"
                disabled={isLoading}
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder={t('auth.form.displayNamePlaceholder')}
                className="mt-1 min-h-[44px] w-full rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
              />
            </div>

            <div>
              <label htmlFor="auth-email" className="block text-sm font-medium text-[var(--text-primary)]">
                {ageGateMode === 'guardian_consented'
                  ? t('auth.form.emailLabelGuardian')
                  : t('auth.form.emailLabelSelf')}
              </label>
              <input
                ref={emailInputRef}
                id="auth-email"
                name="email"
                type="email"
                maxLength={254}
                autoComplete="email"
                required
                disabled={isLoading}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={t('auth.form.emailPlaceholder')}
                className="mt-1 min-h-[44px] w-full rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
              />
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-sm border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-medium text-white transition-colors duration-[var(--motion-fast)] hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] disabled:cursor-wait disabled:opacity-70"
            >
              {t('auth.form.submitEmail')}
            </button>

            <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
              <span className="h-px flex-1 bg-[var(--border-hairline-color)]" aria-hidden="true" />
              <span>{t('auth.form.dividerOr')}</span>
              <span className="h-px flex-1 bg-[var(--border-hairline-color)]" aria-hidden="true" />
            </div>

            <div className="stable-hover-anchor w-full">
              <button
                type="button"
                disabled={isLoading}
                onClick={handleGoogleStart}
                className="stable-hover-inner inline-flex min-h-[44px] w-full items-center justify-center rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] disabled:cursor-wait disabled:opacity-70"
              >
                {t('auth.form.submitGoogle')}
              </button>
            </div>
          </div>
        </form>

        <p className="border-t border-[var(--border-hairline-color)] pt-3 text-xs leading-relaxed text-[var(--text-muted)]">
          {t('auth.form.legalNotice')}{' '}
          <Link href="/privacy" className="font-medium text-[var(--accent-primary)] underline">
            {t('legal.privacy')}
          </Link>
          {' · '}
          <Link href="/terms" className="font-medium text-[var(--accent-primary)] underline">
            {t('legal.terms')}
          </Link>
        </p>
      </div>
    </PublicEntryShell>
  );
}
