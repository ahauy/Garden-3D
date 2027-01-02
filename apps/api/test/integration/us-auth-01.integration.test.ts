import { Writable } from 'node:stream';
import {
  createSuccessEnvelopeSchema,
  ErrorEnvelopeSchema,
  MeProfileSchema,
} from '@greenspace/contracts';
import { eq } from 'drizzle-orm';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  type EmailTransportPort,
  type GoogleOAuthPort,
  GoogleOAuthTimeoutError,
} from '../../src/infrastructure/auth/providers.js';
import {
  authAccounts,
  authSessions,
  createDatabaseClient,
  type DatabaseClient,
  runMigrations,
  users,
} from '../../src/infrastructure/db/index.js';
import { createApiLogger } from '../../src/infrastructure/logging/logger.js';
import {
  type ApiServerInstance,
  createApiServer,
  createDatabaseRepositories,
} from '../../src/server.js';
import { startTestDatabase, type TestDatabaseHandle } from './ephemeral-pg.js';

const ALLOWED_ORIGIN = 'https://app.greenspace.local';
const ALLOWED_HOST = 'app.greenspace.local';
const TEST_HMAC_SECRET = 'synthetic-us-auth-01-hmac-secret-2027!';
const TEST_AUTH_SECRET = 'synthetic-us-auth-01-auth-secret-2027!';

function extractCookieHeaderValue(setCookie: string | string[] | undefined, name: string): string {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  for (const entry of list) {
    const firstPart = entry.split(';')[0] ?? '';
    if (firstPart.startsWith(`${name}=`)) {
      return entry;
    }
  }
  return '';
}

function cookiePairOnly(fullSetCookie: string): string {
  return fullSetCookie.split(';')[0] ?? '';
}

describe('US-AUTH-01 PG16 integration & contract tests (AC-1..4)', () => {
  let pgHandle: TestDatabaseHandle;
  let pool: pg.Pool;
  let db: DatabaseClient;
  let app: ApiServerInstance;
  let logLines: string[];
  let sentLinks: Array<{ toEmail: string; magicLinkUrl: string }>;
  let emailFailureMode = false;
  let googleMode: 'ok' | 'timeout' | 'unverified' = 'ok';
  let googleUserCounter = 0;

  beforeAll(async () => {
    pgHandle = await startTestDatabase();
    pool = new pg.Pool({ connectionString: pgHandle.connectionString, max: 4 });
    await runMigrations(pool);
    db = createDatabaseClient(pool);

    logLines = [];
    const destination = new Writable({
      write(chunk, _encoding, callback) {
        logLines.push(chunk.toString('utf8'));
        callback();
      },
    });
    const logger = createApiLogger({ level: 'info', destination });

    sentLinks = [];
    const emailTransport: EmailTransportPort = {
      async sendMagicLink(payload) {
        if (emailFailureMode) {
          const { ApiError } = await import('../../src/http/plugins/envelope.js');
          throw new ApiError(
            'ERR_SYS_001',
            'Email authentication service is temporarily unavailable. Please retry shortly.',
          );
        }
        sentLinks.push({ toEmail: payload.toEmail, magicLinkUrl: payload.magicLinkUrl });
      },
    };

    const googleOAuth: GoogleOAuthPort = {
      isConfigured: true,
      buildAuthorizationUrl({ state, codeChallenge, redirectUri }) {
        const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
        url.searchParams.set('state', state);
        url.searchParams.set('code_challenge', codeChallenge);
        url.searchParams.set('redirect_uri', redirectUri);
        return url.toString();
      },
      async exchangeCodeForProfile() {
        if (googleMode === 'timeout') {
          throw new GoogleOAuthTimeoutError();
        }
        googleUserCounter += 1;
        return {
          providerAccountId: `google-sub-${googleUserCounter}`,
          email: `google-learner-${googleUserCounter}@greenspace.test`,
          emailVerified: googleMode !== 'unverified',
          name: `Minh Google ${googleUserCounter}`,
        };
      },
    };

    app = createApiServer({
      repositories: createDatabaseRepositories(pool, db, logger),
      allowedOrigins: [ALLOWED_ORIGIN],
      allowedHosts: [ALLOWED_HOST],
      auditHmacSecret: TEST_HMAC_SECRET,
      logger,
      rateLimit: {
        limits: {
          sync: { limit: 200, windowMs: 60_000 },
          auth_erasure: { limit: 200, windowMs: 60_000 },
          public: { limit: 200, windowMs: 60_000 },
        },
      },
      auth: {
        publicBaseUrl: ALLOWED_ORIGIN,
        authSecret: TEST_AUTH_SECRET,
        useSecureCookiePrefix: false,
        emailTransport,
        googleOAuth,
      },
    });
    await app.ready();
  });

  afterAll(async () => {
    if (app) await app.close();
    if (pool) await pool.end();
    if (pgHandle) await pgHandle.stop();
  });

  it('AC-1: returns 401 ERR_AUTH_001 for unauthenticated GET /api/v1/me and allows /api/auth/providers', async () => {
    const meRes = await app.inject({
      method: 'GET',
      url: '/api/v1/me',
      headers: { host: ALLOWED_HOST },
    });
    expect(meRes.statusCode).toBe(401);
    const parsedErr = ErrorEnvelopeSchema.parse(meRes.json());
    expect(parsedErr.error.code).toBe('ERR_AUTH_001');

    const providersRes = await app.inject({
      method: 'GET',
      url: '/api/auth/providers',
      headers: { host: ALLOWED_HOST },
    });
    expect(providersRes.statusCode).toBe(200);
    expect(providersRes.json().data).toEqual({ email: true, google: true });
  });

  it('AC-2: rejects new registration missing age_gate_mode or guardian consent with 400 ERR_AUTH_002 and persists zero users', async () => {
    const emailMissingMode = 'noconsent-1@greenspace.test';
    const res1 = await app.inject({
      method: 'POST',
      url: '/api/auth/email/request',
      headers: { origin: ALLOWED_ORIGIN, host: ALLOWED_HOST },
      payload: {
        email: emailMissingMode,
        display_name: 'No Consent',
        locale: 'vi-VN',
      },
    });
    expect(res1.statusCode).toBe(400);
    expect(ErrorEnvelopeSchema.parse(res1.json()).error.code).toBe('ERR_AUTH_002');

    const emailMissingCheckbox = 'noconsent-2@greenspace.test';
    const res2 = await app.inject({
      method: 'POST',
      url: '/api/auth/email/request',
      headers: { origin: ALLOWED_ORIGIN, host: ALLOWED_HOST },
      payload: {
        email: emailMissingCheckbox,
        display_name: 'Child Missing Box',
        locale: 'vi-VN',
        age_gate_mode: 'guardian_consented',
        guardian_consent_accepted: false,
      },
    });
    expect(res2.statusCode).toBe(400);
    expect(ErrorEnvelopeSchema.parse(res2.json()).error.code).toBe('ERR_AUTH_002');

    const persisted1 = await db.select().from(users).where(eq(users.email, emailMissingMode));
    const persisted2 = await db.select().from(users).where(eq(users.email, emailMissingCheckbox));
    expect(persisted1).toHaveLength(0);
    expect(persisted2).toHaveLength(0);
  });

  it('AC-3: completes Email Magic Link with guardian consent, sets HttpOnly/Secure/SameSite=Lax cookie, serves /api/v1/me, masks logs, and revokes on sign-out', async () => {
    const guardianEmail = 'guardian-ac3@greenspace.test';
    const reqRes = await app.inject({
      method: 'POST',
      url: '/api/auth/email/request',
      headers: { origin: ALLOWED_ORIGIN, host: ALLOWED_HOST },
      payload: {
        email: guardianEmail,
        display_name: 'Bé Hoa',
        locale: 'vi-VN',
        age_gate_mode: 'guardian_consented',
        guardian_consent_accepted: true,
      },
    });
    expect(reqRes.statusCode).toBe(200);
    expect(reqRes.json().data).toEqual({
      status: 'verification_sent',
      masked_email: 'g***@greenspace.test',
    });

    const sent = sentLinks.find((item) => item.toEmail === guardianEmail);
    expect(sent).toBeDefined();
    const verifyUrl = new URL(sent!.magicLinkUrl);

    const verifyRes = await app.inject({
      method: 'GET',
      url: `${verifyUrl.pathname}${verifyUrl.search}`,
      headers: { host: ALLOWED_HOST, accept: 'application/json' },
    });
    expect(verifyRes.statusCode).toBe(200);
    expect(verifyRes.json().data).toEqual({ authenticated: true, redirect_to: '/spaces' });

    const sessionSetCookie = extractCookieHeaderValue(
      verifyRes.headers['set-cookie'],
      'authjs.session-token',
    );
    expect(sessionSetCookie).toContain('HttpOnly');
    expect(sessionSetCookie).toContain('Secure');
    expect(sessionSetCookie).toContain('SameSite=Lax');

    // Reusing the same magic link must fail with 400 ERR_AUTH_002
    const replayRes = await app.inject({
      method: 'GET',
      url: `${verifyUrl.pathname}${verifyUrl.search}`,
      headers: { host: ALLOWED_HOST, accept: 'application/json' },
    });
    expect(replayRes.statusCode).toBe(400);
    expect(ErrorEnvelopeSchema.parse(replayRes.json()).error.code).toBe('ERR_AUTH_002');

    // GET /api/v1/me succeeds with minimal PII
    const cookieHeader = cookiePairOnly(sessionSetCookie);
    const meRes = await app.inject({
      method: 'GET',
      url: '/api/v1/me',
      headers: { host: ALLOWED_HOST, cookie: cookieHeader },
    });
    expect(meRes.statusCode).toBe(200);
    expect(meRes.headers['cache-control']).toBe('no-store');
    const meParsed = createSuccessEnvelopeSchema(MeProfileSchema).parse(meRes.json());
    expect(meParsed.data.email).toBe(guardianEmail);
    expect(meParsed.data.display_name).toBe('Bé Hoa');
    expect(meParsed.data.age_gate_mode).toBe('guardian_consented');
    expect(meParsed.data.guardian_consent_at).not.toBeNull();

    // CSRF Origin guard rejects signout with untrusted Origin
    const badCsrfSignout = await app.inject({
      method: 'POST',
      url: '/api/auth/signout',
      headers: {
        origin: 'https://evil.attacker.test',
        host: ALLOWED_HOST,
        cookie: cookieHeader,
      },
    });
    expect(badCsrfSignout.statusCode).toBe(403);
    expect(ErrorEnvelopeSchema.parse(badCsrfSignout.json()).error.code).toBe('ERR_AUTH_005');

    // Valid sign-out deletes auth_sessions row immediately
    const signoutRes = await app.inject({
      method: 'POST',
      url: '/api/auth/signout',
      headers: {
        origin: ALLOWED_ORIGIN,
        host: ALLOWED_HOST,
        cookie: cookieHeader,
      },
    });
    expect(signoutRes.statusCode).toBe(200);
    expect(signoutRes.json().data).toEqual({ signed_out: true });

    const remainingSessions = await db
      .select()
      .from(authSessions)
      .where(eq(authSessions.userId, meParsed.data.id));
    expect(remainingSessions).toHaveLength(0);

    // Subsequent GET /api/v1/me must fail with 401 ERR_AUTH_001
    const afterSignoutMe = await app.inject({
      method: 'GET',
      url: '/api/v1/me',
      headers: { host: ALLOWED_HOST, cookie: cookieHeader },
    });
    expect(afterSignoutMe.statusCode).toBe(401);
    expect(ErrorEnvelopeSchema.parse(afterSignoutMe.json()).error.code).toBe('ERR_AUTH_001');

    // Verify zero raw email (plain or %40-encoded) and zero raw magic-link token leaked into Pino logs
    const joinedLogs = logLines.join('\n');
    const rawMagicToken = verifyUrl.searchParams.get('token')!;
    expect(joinedLogs).not.toContain(guardianEmail);
    expect(joinedLogs).not.toContain(encodeURIComponent(guardianEmail));
    expect(joinedLogs).not.toContain(rawMagicToken);
    expect(joinedLogs).toContain('g***@greenspace.test');
  });

  it('AC-3 & AC-2: Google OAuth creates linked account on valid consent and rejects missing new-user consent with 0 persisted rows', async () => {
    googleMode = 'ok';

    // 1. Start without age_gate_mode -> callback for brand new user must reject with 400 ERR_AUTH_002
    const startNoConsent = await app.inject({
      method: 'POST',
      url: '/api/auth/google/start',
      headers: { origin: ALLOWED_ORIGIN, host: ALLOWED_HOST },
      payload: { locale: 'en-US' },
    });
    expect(startNoConsent.statusCode).toBe(200);
    const noConsentAuthUrl = new URL(startNoConsent.json().data.authorization_url as string);
    const noConsentState = noConsentAuthUrl.searchParams.get('state')!;
    const noConsentStateCookie = cookiePairOnly(
      extractCookieHeaderValue(startNoConsent.headers['set-cookie'], 'gs_oauth_state'),
    );

    const callbackNoConsent = await app.inject({
      method: 'GET',
      url: `/api/auth/google/callback?code=ok-code&state=${encodeURIComponent(noConsentState)}`,
      headers: {
        host: ALLOWED_HOST,
        cookie: noConsentStateCookie,
        accept: 'application/json',
      },
    });
    expect(callbackNoConsent.statusCode).toBe(400);
    expect(ErrorEnvelopeSchema.parse(callbackNoConsent.json()).error.code).toBe('ERR_AUTH_002');
    const zeroRows = await db
      .select()
      .from(users)
      .where(eq(users.email, 'google-learner-1@greenspace.test'));
    expect(zeroRows).toHaveLength(0);

    // 2. Start with valid self_16_plus -> succeeds, links auth_accounts, redirects to /spaces for HTML
    const startValid = await app.inject({
      method: 'POST',
      url: '/api/auth/google/start',
      headers: { origin: ALLOWED_ORIGIN, host: ALLOWED_HOST },
      payload: {
        age_gate_mode: 'self_16_plus',
        display_name: 'Lan Tran',
        locale: 'en-US',
      },
    });
    expect(startValid.statusCode).toBe(200);
    const validAuthUrl = new URL(startValid.json().data.authorization_url as string);
    const validState = validAuthUrl.searchParams.get('state')!;
    const validStateCookie = cookiePairOnly(
      extractCookieHeaderValue(startValid.headers['set-cookie'], 'gs_oauth_state'),
    );

    const callbackValid = await app.inject({
      method: 'GET',
      url: `/api/auth/google/callback?code=ok-code&state=${encodeURIComponent(validState)}`,
      headers: {
        host: ALLOWED_HOST,
        cookie: validStateCookie,
        accept: 'text/html',
      },
    });
    expect(callbackValid.statusCode).toBe(302);
    expect(callbackValid.headers.location).toBe('/spaces');

    const linkedAccounts = await db
      .select()
      .from(authAccounts)
      .where(eq(authAccounts.providerAccountId, 'google-sub-2'));
    expect(linkedAccounts).toHaveLength(1);
  });

  it('AC-4: maps Google OAuth timeout to localized Email fallback and upstream email outage to 503 ERR_SYS_001', async () => {
    // Google OAuth timeout -> 302 /?authError=ERR_SYS_001&fallback=email for HTML navigation
    googleMode = 'timeout';
    const startRes = await app.inject({
      method: 'POST',
      url: '/api/auth/google/start',
      headers: { origin: ALLOWED_ORIGIN, host: ALLOWED_HOST },
      payload: { age_gate_mode: 'self_16_plus', locale: 'vi-VN' },
    });
    const authUrl = new URL(startRes.json().data.authorization_url as string);
    const state = authUrl.searchParams.get('state')!;
    const stateCookie = cookiePairOnly(
      extractCookieHeaderValue(startRes.headers['set-cookie'], 'gs_oauth_state'),
    );

    const timeoutHtmlRes = await app.inject({
      method: 'GET',
      url: `/api/auth/google/callback?code=slow-code&state=${encodeURIComponent(state)}`,
      headers: { host: ALLOWED_HOST, cookie: stateCookie, accept: 'text/html' },
    });
    expect(timeoutHtmlRes.statusCode).toBe(302);
    expect(timeoutHtmlRes.headers.location).toBe('/?authError=ERR_SYS_001&fallback=email');

    // Email provider outage -> 503 ERR_SYS_001 without leaking secrets
    emailFailureMode = true;
    const emailOutageRes = await app.inject({
      method: 'POST',
      url: '/api/auth/email/request',
      headers: { origin: ALLOWED_ORIGIN, host: ALLOWED_HOST },
      payload: {
        email: 'outage-user@greenspace.test',
        display_name: 'Outage Test',
        locale: 'en-US',
        age_gate_mode: 'self_16_plus',
      },
    });
    emailFailureMode = false;
    expect(emailOutageRes.statusCode).toBe(503);
    const errPayload = ErrorEnvelopeSchema.parse(emailOutageRes.json());
    expect(errPayload.error.code).toBe('ERR_SYS_001');
    expect(errPayload.error.message).not.toContain('SECRET');
    expect(vi.isMockFunction(emailOutageRes)).toBe(false);
  });
});
