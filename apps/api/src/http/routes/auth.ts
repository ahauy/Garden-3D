import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import {
  type AgeGateMode,
  AuthProvidersDataSchema,
  AuthSessionSuccessDataSchema,
  createSuccessEnvelopeSchema,
  EmailAuthRequestSchema,
  EmailRequestDataSchema,
  ErrorEnvelopeSchema,
  GoogleAuthStartRequestSchema,
  GoogleStartDataSchema,
  type LocaleCode,
  SignOutDataSchema,
} from '@greenspace/contracts';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { validateNewUserConsent } from '../../domain/auth/parental-consent.js';
import type { GreenSpaceAuthAdapter } from '../../infrastructure/auth/drizzle-adapter.js';
import {
  createGoogleOAuthClient,
  createHttpEmailTransport,
  createUnconfiguredEmailTransport,
  type EmailTransportPort,
  type GoogleOAuthPort,
  type GoogleOAuthProfile,
  GoogleOAuthProviderError,
  GoogleOAuthTimeoutError,
} from '../../infrastructure/auth/providers.js';
import { maskEmail } from '../../infrastructure/logging/logger.js';
import { extractSessionToken } from '../plugins/auth-guard.js';
import { ApiError, sendSuccess } from '../plugins/envelope.js';

const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
const VERIFICATION_TTL_MS = 15 * 60 * 1000;
const OAUTH_STATE_TTL_SECONDS = 10 * 60;
const OAUTH_STATE_COOKIE = 'gs_oauth_state';
const PLAIN_SESSION_COOKIE = 'authjs.session-token';
const SECURE_SESSION_COOKIE = '__Secure-authjs.session-token';

export interface AuthRoutesOptions {
  readonly authAdapter: GreenSpaceAuthAdapter;
  readonly publicBaseUrl?: string | undefined;
  readonly defaultBaseUrl?: string | undefined;
  readonly authSecret?: string | undefined;
  readonly useSecureCookiePrefix?: boolean | undefined;
  readonly emailTransport?: EmailTransportPort | undefined;
  readonly googleOAuth?: GoogleOAuthPort | undefined;
  readonly now?: (() => Date) | undefined;
}

interface SignedOAuthStatePayload {
  readonly state: string;
  readonly codeVerifier: string;
  readonly redirectUri: string;
  readonly ageGateMode: AgeGateMode | null;
  readonly guardianConsentAccepted: boolean;
  readonly displayName: string | null;
  readonly locale: LocaleCode;
  readonly exp: number;
}

interface ResolvedAuthDeps {
  readonly authAdapter: GreenSpaceAuthAdapter;
  readonly authSecret: string;
  readonly publicBaseUrl: string;
  readonly useSecurePrefix: boolean;
  readonly emailTransport: EmailTransportPort;
  readonly googleOAuth: GoogleOAuthPort;
  readonly getNow: () => Date;
}

const EmailVerifyQuerySchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  token: z.string().trim().min(16).max(256),
});

const GoogleCallbackQuerySchema = z.object({
  code: z.string().trim().min(1).max(1024).optional(),
  state: z.string().trim().min(1).max(256).optional(),
  error: z.string().trim().max(128).optional(),
});

function resolveAuthSecret(configured?: string): string {
  const candidate = configured ?? process.env['AUTH_SECRET'] ?? '';
  if (candidate.trim().length >= 16) {
    return candidate.trim();
  }
  if (process.env['NODE_ENV'] === 'production') {
    throw new Error('AUTH_SECRET (min 16 chars) is required in production.');
  }
  return 'greenspace-local-dev-auth-secret-do-not-use-prod';
}

function resolveTrustedBaseUrl(configured?: string, fallback?: string): string {
  const candidate =
    configured?.trim() ||
    process.env['AUTH_URL']?.trim() ||
    fallback?.trim() ||
    'http://127.0.0.1:3000';
  return candidate.replace(/\/+$/, '');
}

function resolveDefaultEmailTransport(): EmailTransportPort {
  const endpoint = process.env['AUTH_EMAIL_ENDPOINT']?.trim() ?? '';
  const apiKey = process.env['AUTH_EMAIL_API_KEY']?.trim() ?? '';
  const from = process.env['AUTH_EMAIL_FROM']?.trim() ?? 'noreply@greenspace.local';
  if (endpoint.length > 0 && apiKey.length > 0) {
    return createHttpEmailTransport({ endpoint, apiKey, from });
  }
  return createUnconfiguredEmailTransport();
}

function resolveDefaultGoogleOAuth(): GoogleOAuthPort {
  return createGoogleOAuthClient({
    clientId: process.env['GOOGLE_CLIENT_ID'] ?? '',
    clientSecret: process.env['GOOGLE_CLIENT_SECRET'] ?? '',
  });
}

function generateOpaqueToken(): string {
  return randomBytes(32).toString('base64url');
}

function buildPkceChallenge(codeVerifier: string): string {
  return createHash('sha256').update(codeVerifier, 'utf8').digest('base64url');
}

function constantTimeStringMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

function signOAuthState(payload: SignedOAuthStatePayload, secret: string): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', secret).update(encoded, 'utf8').digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyOAuthState(
  rawCookieValue: string,
  secret: string,
  nowMs: number,
): SignedOAuthStatePayload | null {
  const dotIdx = rawCookieValue.indexOf('.');
  if (dotIdx <= 0 || dotIdx === rawCookieValue.length - 1) {
    return null;
  }
  const encoded = rawCookieValue.slice(0, dotIdx);
  const expectedSig = createHmac('sha256', secret).update(encoded, 'utf8').digest('base64url');
  if (!constantTimeStringMatch(rawCookieValue.slice(dotIdx + 1), expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as Partial<SignedOAuthStatePayload>;
    if (
      typeof parsed.state !== 'string' ||
      typeof parsed.codeVerifier !== 'string' ||
      typeof parsed.redirectUri !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= nowMs
    ) {
      return null;
    }
    return {
      state: parsed.state,
      codeVerifier: parsed.codeVerifier,
      redirectUri: parsed.redirectUri,
      ageGateMode: parsed.ageGateMode ?? null,
      guardianConsentAccepted: parsed.guardianConsentAccepted === true,
      displayName: typeof parsed.displayName === 'string' ? parsed.displayName : null,
      locale: parsed.locale === 'en-US' ? 'en-US' : 'vi-VN',
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

function extractCookieByName(
  cookieHeader: string | string[] | undefined,
  targetName: string,
): string | null {
  if (!cookieHeader) {
    return null;
  }
  const combined = Array.isArray(cookieHeader) ? cookieHeader.join('; ') : cookieHeader;
  for (const segment of combined.split(';')) {
    const eqIndex = segment.indexOf('=');
    if (eqIndex <= 0 || segment.slice(0, eqIndex).trim() !== targetName) {
      continue;
    }
    const raw = segment.slice(eqIndex + 1).trim();
    return raw.length > 0 ? raw : null;
  }
  return null;
}

function buildSessionCookieHeader(
  rawToken: string,
  useSecurePrefix: boolean,
  maxAgeSeconds: number,
): string {
  const name = useSecurePrefix ? SECURE_SESSION_COOKIE : PLAIN_SESSION_COOKIE;
  return `${name}=${encodeURIComponent(rawToken)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

function buildClearSessionCookies(): readonly string[] {
  return [
    `${PLAIN_SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`,
    `${SECURE_SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`,
  ];
}

function buildOAuthStateCookieHeader(value: string, maxAgeSeconds: number): string {
  return `${OAUTH_STATE_COOKIE}=${value}; Path=/api/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

function prefersHtmlRedirect(request: FastifyRequest): boolean {
  const accept = request.headers.accept ?? '';
  return accept.includes('text/html') && !accept.includes('application/json');
}

function respondCallbackError(
  request: FastifyRequest,
  reply: FastifyReply,
  code: 'ERR_AUTH_002' | 'ERR_SYS_001',
  message: string,
  options: { readonly fallback?: 'email' | undefined; readonly clearStateCookie?: boolean } = {},
) {
  reply.header('Cache-Control', 'no-store');
  if (options.clearStateCookie) {
    reply.header('set-cookie', buildOAuthStateCookieHeader('', 0));
  }
  if (prefersHtmlRedirect(request)) {
    const query = new URLSearchParams({ authError: code });
    if (options.fallback) {
      query.set('fallback', options.fallback);
    }
    return reply.redirect(`/?${query.toString()}`, 302);
  }
  throw new ApiError(code, message);
}

async function issueSessionAndRespond(params: {
  readonly request: FastifyRequest;
  readonly reply: FastifyReply;
  readonly deps: ResolvedAuthDeps;
  readonly userId: string;
  readonly extraCookies?: readonly string[];
}) {
  const rawSessionToken = generateOpaqueToken();
  const expires = new Date(params.deps.getNow().getTime() + SESSION_TTL_SECONDS * 1000);
  await params.deps.authAdapter.createSession?.({
    sessionToken: rawSessionToken,
    userId: params.userId,
    expires,
  });

  const sessionCookie = buildSessionCookieHeader(
    rawSessionToken,
    params.deps.useSecurePrefix,
    SESSION_TTL_SECONDS,
  );
  const cookies = params.extraCookies ? [...params.extraCookies, sessionCookie] : sessionCookie;
  params.reply.header('Cache-Control', 'no-store');
  params.reply.header('set-cookie', cookies);

  if (prefersHtmlRedirect(params.request)) {
    return params.reply.redirect('/spaces', 302);
  }
  return sendSuccess(
    params.reply,
    AuthSessionSuccessDataSchema.parse({ authenticated: true, redirect_to: '/spaces' }),
  );
}

async function resolveOrCreateGoogleUser(
  authAdapter: GreenSpaceAuthAdapter,
  profile: GoogleOAuthProfile,
  statePayload: SignedOAuthStatePayload,
): Promise<{ readonly id: string; readonly email: string }> {
  const existingByAccount = await authAdapter.getUserByAccount?.({
    provider: 'google',
    providerAccountId: profile.providerAccountId,
  });
  if (existingByAccount) {
    return { id: existingByAccount.id, email: existingByAccount.email };
  }

  const existingByEmail = await authAdapter.getUserByEmailRecord(profile.email);
  const resolved =
    existingByEmail ??
    (await authAdapter.createUserWithConsent({
      email: profile.email,
      displayName: statePayload.displayName ?? profile.name,
      locale: statePayload.locale,
      ageGateMode: statePayload.ageGateMode,
      guardianConsentAccepted: statePayload.guardianConsentAccepted,
    }));

  await authAdapter.linkAccount?.({
    userId: resolved.id,
    type: 'oauth',
    provider: 'google',
    providerAccountId: profile.providerAccountId,
  });

  return { id: resolved.id, email: resolved.email };
}

function registerEmailAuthRoutes(
  typedApp: ReturnType<FastifyInstance['withTypeProvider']>,
  deps: ResolvedAuthDeps,
): void {
  const app = typedApp as unknown as FastifyInstance;
  const zodApp = app.withTypeProvider<ZodTypeProvider>();

  zodApp.post(
    '/api/auth/email/request',
    {
      config: { public: true, rateLimitTier: 'auth_erasure', validationErrorCode: 'ERR_AUTH_002' },
      schema: {
        body: EmailAuthRequestSchema,
        response: {
          200: createSuccessEnvelopeSchema(EmailRequestDataSchema),
          400: ErrorEnvelopeSchema,
          503: ErrorEnvelopeSchema,
        },
      },
    },
    async (request, reply) => {
      reply.header('Cache-Control', 'no-store');
      const { email, display_name, locale, age_gate_mode, guardian_consent_accepted } =
        request.body;
      const existingUser = await deps.authAdapter.getUserByEmailRecord(email);

      if (!existingUser) {
        validateNewUserConsent(
          {
            email,
            displayName: display_name,
            locale,
            ageGateMode: age_gate_mode,
            guardianConsentAccepted: guardian_consent_accepted,
          },
          deps.getNow(),
        );
      } else if (age_gate_mode === 'guardian_consented' && guardian_consent_accepted !== true) {
        throw new ApiError(
          'ERR_AUTH_002',
          'Explicit Parent/Guardian consent attestation is required for learners under 16.',
        );
      }

      const rawToken = generateOpaqueToken();
      await deps.authAdapter.createVerificationTokenWithConsent({
        identifier: email,
        token: rawToken,
        expires: new Date(deps.getNow().getTime() + VERIFICATION_TTL_MS),
        ageGateMode: age_gate_mode ?? existingUser?.ageGateMode ?? null,
        guardianConsentAccepted: guardian_consent_accepted === true,
        displayName: display_name ?? null,
        locale,
      });

      const verifyUrl = new URL('/api/auth/email/verify', deps.publicBaseUrl);
      verifyUrl.searchParams.set('email', email);
      verifyUrl.searchParams.set('token', rawToken);

      try {
        await deps.emailTransport.sendMagicLink({
          toEmail: email,
          magicLinkUrl: verifyUrl.toString(),
          locale,
        });
      } catch (error) {
        await deps.authAdapter.revokeVerificationToken({ identifier: email, token: rawToken });
        request.log.error(
          { event: 'auth.email_delivery_failed', email: maskEmail(email) },
          'Email magic-link delivery failed',
        );
        if (error instanceof ApiError) {
          throw error;
        }
        throw new ApiError(
          'ERR_SYS_001',
          'Email authentication service is temporarily unavailable. Please retry shortly.',
        );
      }

      request.log.info(
        { event: 'auth.email_magic_link_sent', email: maskEmail(email) },
        'Sent email magic link',
      );
      return sendSuccess(reply, {
        status: 'verification_sent' as const,
        masked_email: maskEmail(email),
      });
    },
  );

  zodApp.get(
    '/api/auth/email/verify',
    {
      config: {
        public: true,
        skipCsrf: true,
        rateLimitTier: 'auth_erasure',
        validationErrorCode: 'ERR_AUTH_002',
      },
      schema: { querystring: EmailVerifyQuerySchema },
    },
    async (request, reply) => {
      const { email, token } = request.query;
      const consumed = await deps.authAdapter.useVerificationTokenWithConsent({
        identifier: email,
        token,
      });
      if (!consumed || consumed.expires <= deps.getNow()) {
        request.log.warn(
          { event: 'auth.email_verify_rejected', email: maskEmail(email) },
          'Expired or invalid magic link rejected',
        );
        return respondCallbackError(
          request,
          reply,
          'ERR_AUTH_002',
          'Your sign-in link is invalid or has expired.',
        );
      }

      let user = await deps.authAdapter.getUserByEmailRecord(consumed.identifier);
      if (!user) {
        try {
          user = await deps.authAdapter.createUserWithConsent({
            email: consumed.identifier,
            displayName: consumed.displayName,
            locale: consumed.locale,
            ageGateMode: consumed.ageGateMode,
            guardianConsentAccepted: consumed.guardianConsentAccepted,
          });
        } catch (error) {
          if (error instanceof ApiError && error.code === 'ERR_AUTH_002') {
            return respondCallbackError(request, reply, 'ERR_AUTH_002', error.message);
          }
          throw error;
        }
      }

      request.log.info(
        { event: 'auth.email_signin_succeeded', email: maskEmail(user.email) },
        'Completed email magic-link sign-in',
      );
      return issueSessionAndRespond({ request, reply, deps, userId: user.id });
    },
  );
}

function registerGoogleAuthRoutes(
  typedApp: ReturnType<FastifyInstance['withTypeProvider']>,
  deps: ResolvedAuthDeps,
): void {
  const app = typedApp as unknown as FastifyInstance;
  const zodApp = app.withTypeProvider<ZodTypeProvider>();

  zodApp.post(
    '/api/auth/google/start',
    {
      config: { public: true, rateLimitTier: 'auth_erasure', validationErrorCode: 'ERR_AUTH_002' },
      schema: {
        body: GoogleAuthStartRequestSchema,
        response: {
          200: createSuccessEnvelopeSchema(GoogleStartDataSchema),
          400: ErrorEnvelopeSchema,
          503: ErrorEnvelopeSchema,
        },
      },
    },
    async (request, reply) => {
      reply.header('Cache-Control', 'no-store');
      if (!deps.googleOAuth.isConfigured) {
        throw new ApiError(
          'ERR_SYS_001',
          'Google sign-in is temporarily unavailable. Please use Email sign-in.',
        );
      }

      const { display_name, locale, age_gate_mode, guardian_consent_accepted } = request.body;
      if (age_gate_mode === 'guardian_consented' && guardian_consent_accepted !== true) {
        throw new ApiError(
          'ERR_AUTH_002',
          'Explicit Parent/Guardian consent attestation is required for learners under 16.',
        );
      }

      const state = generateOpaqueToken();
      const codeVerifier = generateOpaqueToken();
      const redirectUri = `${deps.publicBaseUrl}/api/auth/google/callback`;
      const signedState = signOAuthState(
        {
          state,
          codeVerifier,
          redirectUri,
          ageGateMode: age_gate_mode ?? null,
          guardianConsentAccepted: guardian_consent_accepted === true,
          displayName: display_name ?? null,
          locale,
          exp: deps.getNow().getTime() + OAUTH_STATE_TTL_SECONDS * 1000,
        },
        deps.authSecret,
      );

      reply.header('set-cookie', buildOAuthStateCookieHeader(signedState, OAUTH_STATE_TTL_SECONDS));
      return sendSuccess(reply, {
        authorization_url: deps.googleOAuth.buildAuthorizationUrl({
          state,
          codeChallenge: buildPkceChallenge(codeVerifier),
          redirectUri,
        }),
      });
    },
  );

  zodApp.get(
    '/api/auth/google/callback',
    {
      config: {
        public: true,
        skipCsrf: true,
        rateLimitTier: 'auth_erasure',
        validationErrorCode: 'ERR_AUTH_002',
      },
      schema: { querystring: GoogleCallbackQuerySchema },
    },
    async (request, reply) => {
      const { code, state, error: oauthError } = request.query;
      if (oauthError || !code || !state) {
        return respondCallbackError(
          request,
          reply,
          'ERR_AUTH_002',
          'Invalid or cancelled Google OAuth callback.',
          { clearStateCookie: true },
        );
      }

      const rawStateCookie = extractCookieByName(request.headers.cookie, OAUTH_STATE_COOKIE);
      const verifiedState = rawStateCookie
        ? verifyOAuthState(rawStateCookie, deps.authSecret, deps.getNow().getTime())
        : null;
      if (!verifiedState || !constantTimeStringMatch(verifiedState.state, state)) {
        return respondCallbackError(
          request,
          reply,
          'ERR_AUTH_002',
          'Invalid or expired Google OAuth state.',
          { clearStateCookie: true },
        );
      }

      let profile: GoogleOAuthProfile;
      try {
        profile = await deps.googleOAuth.exchangeCodeForProfile({
          code,
          codeVerifier: verifiedState.codeVerifier,
          redirectUri: verifiedState.redirectUri,
        });
      } catch (err) {
        if (err instanceof GoogleOAuthTimeoutError) {
          request.log.warn({ event: 'auth.google_oauth_timeout' }, 'Google OAuth exchange timed out');
          return respondCallbackError(
            request,
            reply,
            'ERR_SYS_001',
            'Google sign-in timed out. Please retry or sign in with Email.',
            { fallback: 'email', clearStateCookie: true },
          );
        }
        if (err instanceof GoogleOAuthProviderError && err.invalidCallback) {
          return respondCallbackError(request, reply, 'ERR_AUTH_002', 'Invalid Google OAuth callback.', {
            clearStateCookie: true,
          });
        }
        request.log.error({ event: 'auth.google_oauth_unavailable' }, 'Google OAuth provider unavailable');
        return respondCallbackError(
          request,
          reply,
          'ERR_SYS_001',
          'Google sign-in is temporarily unavailable. Please retry or sign in with Email.',
          { fallback: 'email', clearStateCookie: true },
        );
      }

      if (!profile.emailVerified) {
        return respondCallbackError(
          request,
          reply,
          'ERR_AUTH_002',
          'Google account email must be verified before signing in.',
          { clearStateCookie: true },
        );
      }

      let resolvedUser: { readonly id: string; readonly email: string };
      try {
        resolvedUser = await resolveOrCreateGoogleUser(deps.authAdapter, profile, verifiedState);
      } catch (err) {
        if (err instanceof ApiError && err.code === 'ERR_AUTH_002') {
          return respondCallbackError(request, reply, 'ERR_AUTH_002', err.message, {
            clearStateCookie: true,
          });
        }
        throw err;
      }

      request.log.info(
        { event: 'auth.google_signin_succeeded', email: maskEmail(resolvedUser.email) },
        'Completed Google OAuth sign-in',
      );
      return issueSessionAndRespond({
        request,
        reply,
        deps,
        userId: resolvedUser.id,
        extraCookies: [buildOAuthStateCookieHeader('', 0)],
      });
    },
  );
}

export function registerAuthRoutes(app: FastifyInstance, options: AuthRoutesOptions): void {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();
  const deps: ResolvedAuthDeps = {
    authAdapter: options.authAdapter,
    authSecret: resolveAuthSecret(options.authSecret),
    publicBaseUrl: resolveTrustedBaseUrl(options.publicBaseUrl, options.defaultBaseUrl),
    useSecurePrefix: options.useSecureCookiePrefix ?? process.env['NODE_ENV'] === 'production',
    emailTransport: options.emailTransport ?? resolveDefaultEmailTransport(),
    googleOAuth: options.googleOAuth ?? resolveDefaultGoogleOAuth(),
    getNow: options.now ?? (() => new Date()),
  };

  typedApp.get(
    '/api/auth/providers',
    {
      config: { public: true, skipCsrf: true, rateLimitTier: 'public' },
      schema: { response: { 200: createSuccessEnvelopeSchema(AuthProvidersDataSchema) } },
    },
    async (_request, reply) => {
      reply.header('Cache-Control', 'no-store');
      return sendSuccess(reply, { email: true, google: deps.googleOAuth.isConfigured });
    },
  );

  registerEmailAuthRoutes(typedApp, deps);
  registerGoogleAuthRoutes(typedApp, deps);

  typedApp.post(
    '/api/auth/signout',
    {
      config: { public: true, allowPendingErasure: true, rateLimitTier: 'auth_erasure' },
      schema: { response: { 200: createSuccessEnvelopeSchema(SignOutDataSchema) } },
    },
    async (request, reply) => {
      const rawToken = extractSessionToken(request.headers.cookie);
      if (rawToken) {
        await deps.authAdapter.deleteSessionByRawToken(rawToken);
      }

      reply.header('Cache-Control', 'no-store');
      reply.header('set-cookie', [...buildClearSessionCookies()]);
      request.log.info(
        { event: 'auth.signout_completed', had_session: rawToken !== null },
        'Signed out user and revoked session',
      );
      return sendSuccess(reply, { signed_out: true as const });
    },
  );
}
