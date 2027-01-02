import {
  DisplayNameSchema,
  isProtectedPageRoute,
  isPublicPageRoute,
  MeProfileSchema,
} from '@greenspace/contracts';
import { describe, expect, it, vi } from 'vitest';
import {
  sanitizeNonEmailDisplayName,
  validateNewUserConsent,
} from '../../src/domain/auth/parental-consent.js';
import { ApiError } from '../../src/http/plugins/envelope.js';
import {
  createGoogleOAuthClient,
  createHttpEmailTransport,
  GoogleOAuthTimeoutError,
} from '../../src/infrastructure/auth/providers.js';
import { maskSensitiveString } from '../../src/infrastructure/logging/logger.js';

describe('US-AUTH-01 contracts & BR-GLOBAL-001 route allowlist', () => {
  it('classifies public and protected page routes accurately', () => {
    expect(isPublicPageRoute('/')).toBe(true);
    expect(isPublicPageRoute('/privacy')).toBe(true);
    expect(isPublicPageRoute('/terms/')).toBe(true);
    expect(isPublicPageRoute('/spaces')).toBe(false);

    expect(isProtectedPageRoute('/spaces')).toBe(true);
    expect(isProtectedPageRoute('/spaces/abc-123')).toBe(true);
    expect(isProtectedPageRoute('/scenarios')).toBe(true);
    expect(isProtectedPageRoute('/almanac')).toBe(true);
    expect(isProtectedPageRoute('/settings')).toBe(true);
    expect(isProtectedPageRoute('/admin')).toBe(true);
    expect(isProtectedPageRoute('/admin/catalog')).toBe(true);
    expect(isProtectedPageRoute('/privacy')).toBe(false);
    expect(isProtectedPageRoute('/')).toBe(false);
  });

  it('enforces sanitized non-email display_name and strict minimal-PII MeProfile', () => {
    expect(DisplayNameSchema.safeParse('Nguyễn An').success).toBe(true);
    expect(DisplayNameSchema.safeParse('learner@example.test').success).toBe(false);
    expect(DisplayNameSchema.safeParse('   ').success).toBe(false);
    expect(DisplayNameSchema.safeParse('a'.repeat(65)).success).toBe(false);
    expect(DisplayNameSchema.safeParse('Bad\u0000Name').success).toBe(false);

    const validProfile = {
      id: '01941234-5678-7abc-8def-0123456789ab',
      email: 'learner@greenspace.test',
      display_name: 'Nguyễn An',
      role: 'player',
      locale: 'vi-VN',
      age_gate_mode: 'guardian_consented',
      guardian_consent_at: '2027-01-02T12:00:00.000Z',
      status: 'active',
      deletion_requested_at: null,
      purge_after_at: null,
      created_at: '2027-01-02T12:00:00.000Z',
    };
    expect(MeProfileSchema.safeParse(validProfile).success).toBe(true);
    expect(MeProfileSchema.safeParse({ ...validProfile, dob: '2014-05-01' }).success).toBe(false);
    expect(MeProfileSchema.safeParse({ ...validProfile, avatar_url: 'https://x.test/a.png' }).success).toBe(false);
  });
});

describe('US-AUTH-01 BR-GLOBAL-009 Parental Consent Gate domain rules', () => {
  const fixedNow = new Date('2027-01-02T12:00:00.000Z');

  it('rejects missing age_gate_mode with 400 ERR_AUTH_002', () => {
    expect(() =>
      validateNewUserConsent(
        {
          email: 'child-parent@greenspace.test',
          displayName: 'Minh',
          locale: 'vi-VN',
        },
        fixedNow,
      ),
    ).toThrow(ApiError);

    try {
      validateNewUserConsent({ email: 'child-parent@greenspace.test', locale: 'vi-VN' }, fixedNow);
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).code).toBe('ERR_AUTH_002');
      expect((err as ApiError).statusCode).toBe(400);
    }
  });

  it('rejects guardian_consented without explicit guardianConsentAccepted=true', () => {
    try {
      validateNewUserConsent(
        {
          email: 'parent@greenspace.test',
          displayName: 'Bé Nam',
          locale: 'vi-VN',
          ageGateMode: 'guardian_consented',
          guardianConsentAccepted: false,
        },
        fixedNow,
      );
      expect.unreachable('should throw');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).code).toBe('ERR_AUTH_002');
      expect((err as ApiError).statusCode).toBe(400);
    }
  });

  it('accepts self_16_plus with null guardianConsentAt and guardian_consented with UTC timestamp', () => {
    const adult = validateNewUserConsent(
      {
        email: 'ADULT@Greenspace.Test',
        displayName: '  Linh Trần  ',
        locale: 'en-US',
        ageGateMode: 'self_16_plus',
      },
      fixedNow,
    );
    expect(adult).toEqual({
      email: 'adult@greenspace.test',
      displayName: 'Linh Trần',
      locale: 'en-US',
      ageGateMode: 'self_16_plus',
      guardianConsentAt: null,
    });

    const child = validateNewUserConsent(
      {
        email: 'GUARDIAN@Greenspace.Test',
        displayName: 'Bé Lan',
        locale: 'vi-VN',
        ageGateMode: 'guardian_consented',
        guardianConsentAccepted: true,
      },
      fixedNow,
    );
    expect(child).toEqual({
      email: 'guardian@greenspace.test',
      displayName: 'Bé Lan',
      locale: 'vi-VN',
      ageGateMode: 'guardian_consented',
      guardianConsentAt: fixedNow,
    });
  });

  it('sanitizes non-email display name without ever leaking raw email', () => {
    expect(sanitizeNonEmailDisplayName('user@greenspace.test')).toBe('GreenSpace Learner');
    expect(sanitizeNonEmailDisplayName('   ')).toBe('GreenSpace Learner');
    expect(sanitizeNonEmailDisplayName('Trần Minh Anh')).toBe('Trần Minh Anh');
  });
});

describe('US-AUTH-01 provider timeout, retry, and zero secret-leak guarantees', () => {
  it('retries email transport twice and maps persistent failure to 503 ERR_SYS_001 without leaking API key', async () => {
    const secretKey = 're_live_SUPER_SECRET_KEY_DO_NOT_LEAK_999';
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(
      new Error(`Upstream rejected key=${secretKey}`),
    );

    const transport = createHttpEmailTransport({
      endpoint: 'https://mail.greenspace.test/send',
      apiKey: secretKey,
      from: 'noreply@greenspace.test',
      timeoutMs: 50,
      maxRetries: 2,
      retryBaseDelayMs: 1,
      fetchImpl: fetchMock,
    });

    let caught: unknown;
    try {
      await transport.sendMagicLink({
        toEmail: 'learner@greenspace.test',
        magicLinkUrl: 'https://app.greenspace.test/api/auth/email/verify?token=abc',
        locale: 'vi-VN',
      });
    } catch (err) {
      caught = err;
    }

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).code).toBe('ERR_SYS_001');
    expect((caught as ApiError).statusCode).toBe(503);
    expect((caught as ApiError).message).not.toContain(secretKey);
  });

  it('aborts Google OAuth token exchange on timeout (> timeoutMs) without leaking client secret', async () => {
    const clientSecret = 'GOCSPX-SUPER-SECRET-OAUTH-KEY-888';
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (_url, init) => {
      return await new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const abortErr = new Error(`Request aborted for ${clientSecret}`);
          abortErr.name = 'AbortError';
          reject(abortErr);
        });
      });
    });

    const client = createGoogleOAuthClient({
      clientId: 'google-client-id-test',
      clientSecret,
      timeoutMs: 25,
      fetchImpl: fetchMock,
    });

    let caught: unknown;
    try {
      await client.exchangeCodeForProfile({
        code: 'oauth-code-123',
        codeVerifier: 'verifier-123',
        redirectUri: 'https://app.greenspace.test/api/auth/google/callback',
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(GoogleOAuthTimeoutError);
    expect((caught as Error).message).not.toContain(clientSecret);
  });

  it('does not retry non-retryable 401 email transport responses', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response('Unauthorized', { status: 401 }));
    const transport = createHttpEmailTransport({
      endpoint: 'https://mail.greenspace.test/send',
      apiKey: 'bad-key',
      from: 'noreply@greenspace.test',
      timeoutMs: 50,
      maxRetries: 2,
      retryBaseDelayMs: 1,
      fetchImpl: fetchMock,
    });

    await expect(
      transport.sendMagicLink({
        toEmail: 'learner@greenspace.test',
        magicLinkUrl: 'https://app.greenspace.test/api/auth/email/verify?token=abc',
        locale: 'en-US',
      }),
    ).rejects.toThrow(ApiError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('redacts magic-link tokens, OAuth code/state, %40-encoded emails, and gs_oauth_state cookies in logs', () => {
    const verifyUrl =
      '/api/auth/email/verify?email=guardian%40greenspace.test&token=RAW_MAGIC_TOKEN_XYZ_999';
    const maskedVerify = maskSensitiveString(verifyUrl);
    expect(maskedVerify).not.toContain('guardian');
    expect(maskedVerify).not.toContain('RAW_MAGIC_TOKEN_XYZ_999');

    const oauthUrl = '/api/auth/google/callback?code=SECRET_OAUTH_CODE&state=SECRET_STATE_123';
    const maskedOauth = maskSensitiveString(oauthUrl);
    expect(maskedOauth).not.toContain('SECRET_OAUTH_CODE');
    expect(maskedOauth).not.toContain('SECRET_STATE_123');

    const cookieLine = 'gs_oauth_state=signed.payload.sig; authjs.session-token=sess123';
    const maskedCookies = maskSensitiveString(cookieLine);
    expect(maskedCookies).not.toContain('signed.payload.sig');
    expect(maskedCookies).not.toContain('sess123');
  });
});
