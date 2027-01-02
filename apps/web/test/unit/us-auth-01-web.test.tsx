import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildUpstreamAuthUrl, proxyAuthRequest } from '@/lib/auth-proxy';
import { LandingAuthView } from '@/components/auth/LandingAuthView';
import { LegalDocumentView } from '@/components/legal/LegalDocumentView';
import { SpacesAuthLanding } from '@/components/spaces/SpacesAuthLanding';
import { I18nProvider } from '@/i18n/context';
import { middleware } from '@/middleware';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('US-AUTH-01 middleware route protection (AC-1 / BR-GLOBAL-001)', () => {
  it('redirects unauthenticated requests on protected routes to /', () => {
    for (const route of ['/spaces', '/spaces/123', '/scenarios', '/almanac', '/settings', '/admin', '/admin/catalog']) {
      const req = new NextRequest(`http://localhost:3000${route}`);
      const res = middleware(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe('http://localhost:3000/');
    }
  });

  it('allows protected routes when session cookie is present and always allows public routes', () => {
    const authedReq = new NextRequest('http://localhost:3000/spaces', {
      headers: { cookie: 'authjs.session-token=synthetic-token-value' },
    });
    const authedRes = middleware(authedReq);
    expect(authedRes.status).toBe(200);

    for (const publicRoute of ['/', '/privacy', '/terms']) {
      const req = new NextRequest(`http://localhost:3000${publicRoute}`);
      const res = middleware(req);
      expect(res.status).toBe(200);
    }
  });
});

describe('US-AUTH-01 same-origin /api/auth/* BFF proxy', () => {
  it('rejects unsafe path segments with 400 ERR_AUTH_002', async () => {
    expect(() => buildUpstreamAuthUrl(['..', 'v1'], '')).toThrow();
    const req = new NextRequest('http://localhost:3000/api/auth/..');
    const res = await proxyAuthRequest(req, ['..']);
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe('ERR_AUTH_002');
  });

  it('forwards Set-Cookie and Location headers and maps unreachable upstream to 503 ERR_SYS_001', async () => {
    const fetchOk = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: {
          location: '/spaces',
          'set-cookie': 'authjs.session-token=tok123; Path=/; HttpOnly; Secure; SameSite=Lax',
        },
      }),
    );
    const okReq = new NextRequest('http://localhost:3000/api/auth/email/verify?email=a@b.test&token=t');
    const okRes = await proxyAuthRequest(okReq, ['email', 'verify'], fetchOk, {
      API_UPSTREAM_URL: 'http://127.0.0.1:4000',
    });
    expect(okRes.status).toBe(302);
    expect(okRes.headers.get('location')).toBe('/spaces');
    expect(okRes.headers.get('set-cookie')).toContain('HttpOnly');

    const fetchDown = vi.fn<typeof fetch>().mockRejectedValue(new Error('ECONNREFUSED http://internal:4000'));
    const failReq = new NextRequest('http://localhost:3000/api/auth/providers');
    const failRes = await proxyAuthRequest(failReq, ['providers'], fetchDown, {
      API_UPSTREAM_URL: 'http://internal:4000',
    });
    expect(failRes.status).toBe(503);
    const failBody = (await failRes.json()) as { error: { code: string; message: string } };
    expect(failBody.error.code).toBe('ERR_SYS_001');
    expect(failBody.error.message).not.toContain('internal:4000');
  });
});

describe('SCR-001 LandingAuthView — Parental Consent Gate & 4 UX states (AC-2, AC-3, AC-4)', () => {
  it('renders Empty state initially and rejects missing age/guardian consent with ERR_AUTH_002 without network write', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    render(
      <I18nProvider initialLocale="en-US">
        <LandingAuthView />
      </I18nProvider>,
    );

    expect(screen.getByText('Start your personal botanical workbench')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'learner@greenspace.test' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send Email Sign-In Link' }));

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('ERR_AUTH_002')).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();

    // Select under-16 without ticking guardian consent checkbox -> still rejected
    fireEvent.click(screen.getByLabelText(/Learner is under 16/i));
    fireEvent.click(screen.getByRole('button', { name: 'Send Email Sign-In Link' }));
    expect(screen.getByText('ERR_AUTH_002')).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('submits valid guardian-consented email request and transitions Loading -> Success with masked email', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          data: { status: 'verification_sent', masked_email: 'g***@greenspace.test' },
          meta: { request_id: 'req-web-auth-01', next_cursor: null },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    render(
      <I18nProvider initialLocale="en-US">
        <LandingAuthView />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByLabelText(/Learner is under 16/i));
    fireEvent.click(screen.getByLabelText(/I am the Parent or Legal Guardian/i));
    fireEvent.change(screen.getByLabelText('Display name (non-email)'), {
      target: { value: 'Minh An' },
    });
    fireEvent.change(screen.getByLabelText('Parent or Guardian email address'), {
      target: { value: 'guardian@greenspace.test' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Send Email Sign-In Link' }));

    await waitFor(() => {
      expect(screen.getByText('Check your email inbox')).toBeTruthy();
    });
    expect(screen.getByText(/g\*\*\*@greenspace\.test/)).toBeTruthy();
  });

  it('displays localized Google OAuth timeout fallback guidance offering Email sign-in', () => {
    render(
      <I18nProvider initialLocale="vi-VN">
        <LandingAuthView initialAuthError="ERR_SYS_001" initialFallback="email" />
      </I18nProvider>,
    );

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('ERR_SYS_001')).toBeTruthy();
    expect(screen.getByText(/Đăng nhập Google bị quá thời gian/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Chuyển sang đăng nhập bằng Email' })).toBeTruthy();
  });
});

describe('SCR-011 LegalDocumentView — bilingual /privacy & /terms disclosures (AC-1)', () => {
  it('renders Vietnam Decree 13/2023/ND-CP, COPPA, minimal PII, and 14d/30d erasure in vi-VN and en-US', () => {
    render(
      <I18nProvider initialLocale="vi-VN">
        <LegalDocumentView documentKind="privacy" />
      </I18nProvider>,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Chính sách Quyền riêng tư' })).toBeTruthy();
    expect(screen.getByText(/13\/2023\/NĐ-CP/)).toBeTruthy();
    expect(screen.getByText(/COPPA/)).toBeTruthy();
    expect(screen.getAllByText(/14 ngày/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/30 ngày/).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /^Chuyển ngôn ngữ:/ }));
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeTruthy();
    expect(screen.getByText(/13\/2023\/ND-CP/)).toBeTruthy();
    expect(screen.getByText(/30 calendar days/)).toBeTruthy();
  });

  it('renders Terms of Use with back-to-sign-in link', () => {
    render(
      <I18nProvider initialLocale="en-US">
        <LegalDocumentView documentKind="terms" />
      </I18nProvider>,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Terms of Use' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to Sign In' }).getAttribute('href')).toBe('/');
  });
});

describe('SpacesAuthLanding sign-out error handling & localized consent mode', () => {
  it('displays localized consent mode and surfaces ErrorState without navigating if sign-out fails', async () => {
    const navigateSpy = vi.fn();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/v1/me') {
        return new Response(
          JSON.stringify({
            data: {
              id: '01941234-5678-7abc-8def-0123456789ab',
              email: 'guardian@greenspace.test',
              display_name: 'Bé Hoa',
              role: 'player',
              locale: 'en-US',
              age_gate_mode: 'guardian_consented',
              guardian_consent_at: '2027-01-02T12:00:00.000Z',
              status: 'active',
              deletion_requested_at: null,
              purge_after_at: null,
              created_at: '2027-01-02T12:00:00.000Z',
            },
            meta: { request_id: 'req-me-01', next_cursor: null },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({
          error: { code: 'ERR_SYS_001', message: 'Unavailable', details: [], request_id: 'req-so-01' },
        }),
        { status: 503, headers: { 'content-type': 'application/json' } },
      );
    });

    render(
      <I18nProvider initialLocale="en-US">
        <SpacesAuthLanding onNavigate={navigateSpy} />
      </I18nProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Welcome back, Bé Hoa')).toBeTruthy();
    });
    expect(screen.getByText('Guardian Consented (<16)')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeTruthy();
    });
    expect(screen.getByText('ERR_SYS_001')).toBeTruthy();
    expect(navigateSpy).not.toHaveBeenCalled();
  });
});
