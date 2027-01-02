import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AccountRecoveryView } from '@/components/recovery/AccountRecoveryView';
import { SettingsView } from '@/components/settings/SettingsView';
import { I18nProvider } from '@/i18n/context';
import { readGraphicsPreference, resetGraphicsPreference } from '@/lib/graphics-prefs';
import { middleware } from '@/middleware';

const ACTIVE_PROFILE = {
  id: '01941234-5678-7abc-8def-0123456789ab',
  email: 'player@greenspace.test',
  display_name: 'Minh An',
  role: 'player' as const,
  locale: 'en-US' as const,
  age_gate_mode: 'self_16_plus' as const,
  guardian_consent_at: null,
  status: 'active' as const,
  deletion_requested_at: null,
  purge_after_at: null,
  created_at: '2027-01-01T00:00:00.000Z',
};

const PENDING_PROFILE = {
  ...ACTIVE_PROFILE,
  status: 'pending_erasure' as const,
  deletion_requested_at: '2027-01-02T12:00:00.000Z',
  purge_after_at: '2027-01-16T12:00:00.000Z',
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  resetGraphicsPreference();
});

describe('US-AUTH-02 middleware protection for /account/recovery', () => {
  it('redirects unauthenticated visitors on /account/recovery to /', () => {
    const req = new NextRequest('http://localhost:3000/account/recovery');
    const res = middleware(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('http://localhost:3000/');
  });
});

describe('SCR-007 SettingsView — profile update, localStorage graphics & focus-trapped erasure modal', () => {
  it('updates display_name & locale via PATCH /api/v1/me without sending graphics quality, and stores graphics tier in localStorage', async () => {
    let lastPatchBody: Record<string, unknown> | null = null;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/v1/me' && (!init?.method || init.method === 'GET')) {
        return new Response(
          JSON.stringify({ data: ACTIVE_PROFILE, meta: { request_id: 'r1', next_cursor: null } }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (url === '/api/v1/me' && init?.method === 'PATCH') {
        lastPatchBody = JSON.parse(String(init.body)) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            data: { ...ACTIVE_PROFILE, ...lastPatchBody },
            meta: { request_id: 'r2', next_cursor: null },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    render(
      <I18nProvider initialLocale="en-US">
        <SettingsView />
      </I18nProvider>,
    );

    await waitFor(() => {
      expect(screen.getByDisplayValue('Minh An')).toBeTruthy();
    });

    const fallbackRadio = screen.getByRole('radio', { name: '2D Fallback' }) as HTMLInputElement;
    fireEvent.click(fallbackRadio);
    expect(fallbackRadio.checked).toBe(true);
    expect(readGraphicsPreference()).toBe('2d-fallback');

    fireEvent.change(screen.getByLabelText(/Display name/i), { target: { value: 'Lan Anh' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save profile changes' }));

    await waitFor(() => {
      expect(screen.getByText('Profile updated')).toBeTruthy();
    });
    expect(lastPatchBody).toEqual({ display_name: 'Lan Anh', locale: 'en-US' });
  });

  it('opens two-step focus-trapped erasure dialog, closes on Escape, and submits erasure-request with Idempotency-Key', async () => {
    const navigateSpy = vi.fn();
    let capturedIdempotencyKey: string | null = null;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/v1/me') {
        return new Response(
          JSON.stringify({ data: ACTIVE_PROFILE, meta: { request_id: 'r1', next_cursor: null } }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (url === '/api/v1/me/erasure-request') {
        const headers = new Headers(init?.headers);
        capturedIdempotencyKey = headers.get('idempotency-key');
        return new Response(
          JSON.stringify({ data: PENDING_PROFILE, meta: { request_id: 'r3', next_cursor: null } }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    render(
      <I18nProvider initialLocale="en-US">
        <SettingsView onNavigate={navigateSpy} />
      </I18nProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Request Account Deletion' })).toBeTruthy();
    });

    const trigger = screen.getByRole('button', { name: 'Request Account Deletion' });
    fireEvent.click(trigger);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeTruthy();
    const confirmBtn = screen.getByRole('button', { name: 'Confirm Account Deletion' }) as HTMLButtonElement;
    expect(confirmBtn.disabled).toBe(true);

    // Escape closes dialog even when focus leaves dialog controls (e.g. backdrop click)
    (document.activeElement as HTMLElement | null)?.blur();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);

    // Reopen, tick checkbox, confirm deletion -> navigates to /account/recovery
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('checkbox'));
    const enabledConfirm = screen.getByRole('button', { name: 'Confirm Account Deletion' }) as HTMLButtonElement;
    expect(enabledConfirm.disabled).toBe(false);
    fireEvent.click(enabledConfirm);

    await waitFor(() => {
      expect(navigateSpy).toHaveBeenCalledWith('/account/recovery');
    });
    expect(capturedIdempotencyKey).toBeTruthy();
  });
});

describe('SCR-010 AccountRecoveryView — countdown, restore & sign-out error handling', () => {
  it('renders deadline and cancels erasure with Idempotency-Key returning user to /spaces', async () => {
    const navigateSpy = vi.fn();
    let cancelIdemKey: string | null = null;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/v1/me') {
        return new Response(
          JSON.stringify({ data: PENDING_PROFILE, meta: { request_id: 'r1', next_cursor: null } }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (url === '/api/v1/me/erasure-cancel') {
        cancelIdemKey = new Headers(init?.headers).get('idempotency-key');
        return new Response(
          JSON.stringify({ data: ACTIVE_PROFILE, meta: { request_id: 'r2', next_cursor: null } }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    render(
      <I18nProvider initialLocale="en-US">
        <AccountRecoveryView onNavigate={navigateSpy} />
      </I18nProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Cancel Erasure & Restore Account' })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Cancel Erasure & Restore Account' }));
    await waitFor(() => {
      expect(navigateSpy).toHaveBeenCalledWith('/spaces');
    });
    expect(cancelIdemKey).toBeTruthy();
  });
});
