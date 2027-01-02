import type { LocaleCode } from '@greenspace/contracts';
import { ApiError } from '../../http/plugins/envelope.js';

export const DEFAULT_PROVIDER_TIMEOUT_MS = 5_000;
export const DEFAULT_EMAIL_MAX_RETRIES = 2;
export const DEFAULT_EMAIL_RETRY_BASE_MS = 150;

export interface MagicLinkEmailPayload {
  readonly toEmail: string;
  readonly magicLinkUrl: string;
  readonly locale: LocaleCode;
}

export interface EmailTransportPort {
  sendMagicLink(payload: MagicLinkEmailPayload): Promise<void>;
}

export interface HttpEmailTransportOptions {
  readonly endpoint: string;
  readonly apiKey: string;
  readonly from: string;
  readonly timeoutMs?: number | undefined;
  readonly maxRetries?: number | undefined;
  readonly retryBaseDelayMs?: number | undefined;
  readonly fetchImpl?: typeof fetch | undefined;
  readonly onAttemptFailure?: ((meta: { readonly attempt: number; readonly status?: number }) => void) | undefined;
}

export interface GoogleOAuthProfile {
  readonly providerAccountId: string;
  readonly email: string;
  readonly emailVerified: boolean;
  readonly name?: string | undefined;
}

export interface GoogleOAuthPort {
  readonly isConfigured: boolean;
  buildAuthorizationUrl(params: {
    readonly state: string;
    readonly codeChallenge: string;
    readonly redirectUri: string;
  }): string;
  exchangeCodeForProfile(params: {
    readonly code: string;
    readonly codeVerifier: string;
    readonly redirectUri: string;
  }): Promise<GoogleOAuthProfile>;
}

export interface GoogleOAuthClientOptions {
  readonly clientId: string;
  readonly clientSecret: string;
  readonly timeoutMs?: number | undefined;
  readonly fetchImpl?: typeof fetch | undefined;
  readonly authorizeEndpoint?: string | undefined;
  readonly tokenEndpoint?: string | undefined;
  readonly userInfoEndpoint?: string | undefined;
}

export class GoogleOAuthTimeoutError extends Error {
  constructor() {
    super('Google sign-in timed out. Please try again or use Email sign-in.');
    this.name = 'GoogleOAuthTimeoutError';
  }
}

export class GoogleOAuthProviderError extends Error {
  readonly invalidCallback: boolean;

  constructor(message: string, invalidCallback = false) {
    super(message);
    this.name = 'GoogleOAuthProviderError';
    this.invalidCallback = invalidCallback;
  }
}

async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  if (timeoutMs <= 0) {
    const err = new Error('Operation timed out');
    err.name = 'TimeoutError';
    throw err;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function isAbortOrTimeoutError(error: unknown): boolean {
  return error instanceof Error && (error.name === 'AbortError' || error.name === 'TimeoutError');
}

function isRetryableHttpStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildMagicLinkBody(from: string, payload: MagicLinkEmailPayload): string {
  const subject =
    payload.locale === 'vi-VN'
      ? 'Liên kết đăng nhập GreenSpace 3D'
      : 'Your GreenSpace 3D sign-in link';
  const text =
    payload.locale === 'vi-VN'
      ? `Nhấn vào liên kết sau để hoàn tất đăng nhập GreenSpace 3D (hết hạn sau 15 phút): ${payload.magicLinkUrl}`
      : `Open this link to complete signing in to GreenSpace 3D (expires in 15 minutes): ${payload.magicLinkUrl}`;
  return JSON.stringify({ from, to: payload.toEmail, subject, text });
}

export function createHttpEmailTransport(options: HttpEmailTransportOptions): EmailTransportPort {
  const timeoutMs = options.timeoutMs ?? DEFAULT_PROVIDER_TIMEOUT_MS;
  const maxRetries = options.maxRetries ?? DEFAULT_EMAIL_MAX_RETRIES;
  const retryBaseDelayMs = options.retryBaseDelayMs ?? DEFAULT_EMAIL_RETRY_BASE_MS;
  const fetchImpl = options.fetchImpl ?? fetch;

  return {
    async sendMagicLink(payload: MagicLinkEmailPayload): Promise<void> {
      const body = buildMagicLinkBody(options.from, payload);

      for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
        try {
          const response = await fetchWithTimeout(
            fetchImpl,
            options.endpoint,
            {
              method: 'POST',
              headers: {
                'content-type': 'application/json',
                authorization: `Bearer ${options.apiKey}`,
              },
              body,
            },
            timeoutMs,
          );
          if (response.ok) {
            return;
          }
          options.onAttemptFailure?.({ attempt, status: response.status });
          if (!isRetryableHttpStatus(response.status)) {
            break;
          }
        } catch {
          options.onAttemptFailure?.({ attempt });
        }

        if (attempt < maxRetries) {
          await sleep(retryBaseDelayMs * 2 ** attempt);
        }
      }

      throw new ApiError(
        'ERR_SYS_001',
        'Email authentication service is temporarily unavailable. Please retry shortly.',
      );
    },
  };
}

export function createUnconfiguredEmailTransport(): EmailTransportPort {
  return {
    async sendMagicLink(): Promise<void> {
      throw new ApiError(
        'ERR_SYS_001',
        'Email authentication service is temporarily unavailable. Please retry shortly.',
      );
    },
  };
}

const DEFAULT_GOOGLE_AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const DEFAULT_GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const DEFAULT_GOOGLE_USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';

async function parseJsonOrThrow(response: Response, errorMessage: string): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new GoogleOAuthProviderError(errorMessage, true);
  }
}

async function fetchGoogleAccessToken(params: {
  readonly fetchImpl: typeof fetch;
  readonly tokenEndpoint: string;
  readonly clientId: string;
  readonly clientSecret: string;
  readonly code: string;
  readonly codeVerifier: string;
  readonly redirectUri: string;
  readonly remainingMs: number;
}): Promise<string> {
  const tokenBody = new URLSearchParams({
    grant_type: 'authorization_code',
    code: params.code,
    code_verifier: params.codeVerifier,
    client_id: params.clientId,
    client_secret: params.clientSecret,
    redirect_uri: params.redirectUri,
  });

  let tokenRes: Response;
  try {
    tokenRes = await fetchWithTimeout(
      params.fetchImpl,
      params.tokenEndpoint,
      {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: tokenBody.toString(),
      },
      params.remainingMs,
    );
  } catch (error) {
    if (isAbortOrTimeoutError(error)) {
      throw new GoogleOAuthTimeoutError();
    }
    throw new GoogleOAuthProviderError('Google sign-in is temporarily unavailable.', false);
  }

  if (tokenRes.status >= 400 && tokenRes.status < 500) {
    throw new GoogleOAuthProviderError('Invalid or expired Google authorization code.', true);
  }
  if (!tokenRes.ok) {
    throw new GoogleOAuthProviderError('Google sign-in is temporarily unavailable.', false);
  }

  const tokenPayload = (await parseJsonOrThrow(
    tokenRes,
    'Google token response was malformed.',
  )) as { access_token?: unknown };
  if (typeof tokenPayload.access_token !== 'string' || tokenPayload.access_token.length === 0) {
    throw new GoogleOAuthProviderError('Google token response missing access token.', true);
  }
  return tokenPayload.access_token;
}

async function fetchGoogleUserInfo(params: {
  readonly fetchImpl: typeof fetch;
  readonly userInfoEndpoint: string;
  readonly accessToken: string;
  readonly remainingMs: number;
}): Promise<GoogleOAuthProfile> {
  let profileRes: Response;
  try {
    profileRes = await fetchWithTimeout(
      params.fetchImpl,
      params.userInfoEndpoint,
      {
        method: 'GET',
        headers: { authorization: `Bearer ${params.accessToken}` },
      },
      params.remainingMs,
    );
  } catch (error) {
    if (isAbortOrTimeoutError(error)) {
      throw new GoogleOAuthTimeoutError();
    }
    throw new GoogleOAuthProviderError('Google profile lookup failed.', false);
  }

  if (profileRes.status >= 400 && profileRes.status < 500) {
    throw new GoogleOAuthProviderError('Unable to verify Google account profile.', true);
  }
  if (!profileRes.ok) {
    throw new GoogleOAuthProviderError('Google sign-in is temporarily unavailable.', false);
  }

  const profile = (await parseJsonOrThrow(
    profileRes,
    'Google profile response was malformed.',
  )) as { sub?: unknown; email?: unknown; email_verified?: unknown; name?: unknown };
  if (
    typeof profile.sub !== 'string' ||
    profile.sub.length === 0 ||
    typeof profile.email !== 'string' ||
    profile.email.length === 0
  ) {
    throw new GoogleOAuthProviderError('Google profile missing required account fields.', true);
  }

  return Object.freeze({
    providerAccountId: profile.sub,
    email: profile.email.trim().toLowerCase(),
    emailVerified: profile.email_verified === true,
    name: typeof profile.name === 'string' ? profile.name : undefined,
  });
}

export function createGoogleOAuthClient(options: GoogleOAuthClientOptions): GoogleOAuthPort {
  const timeoutMs = options.timeoutMs ?? DEFAULT_PROVIDER_TIMEOUT_MS;
  const fetchImpl = options.fetchImpl ?? fetch;
  const authorizeEndpoint = options.authorizeEndpoint ?? DEFAULT_GOOGLE_AUTHORIZE_URL;
  const tokenEndpoint = options.tokenEndpoint ?? DEFAULT_GOOGLE_TOKEN_URL;
  const userInfoEndpoint = options.userInfoEndpoint ?? DEFAULT_GOOGLE_USERINFO_URL;
  const isConfigured =
    options.clientId.trim().length > 0 && options.clientSecret.trim().length > 0;

  return {
    isConfigured,

    buildAuthorizationUrl(params): string {
      const url = new URL(authorizeEndpoint);
      url.searchParams.set('client_id', options.clientId);
      url.searchParams.set('redirect_uri', params.redirectUri);
      url.searchParams.set('response_type', 'code');
      url.searchParams.set('scope', 'openid email profile');
      url.searchParams.set('state', params.state);
      url.searchParams.set('code_challenge', params.codeChallenge);
      url.searchParams.set('code_challenge_method', 'S256');
      url.searchParams.set('prompt', 'select_account');
      return url.toString();
    },

    async exchangeCodeForProfile(params): Promise<GoogleOAuthProfile> {
      if (!isConfigured) {
        throw new GoogleOAuthProviderError('Google OAuth is not configured.', false);
      }
      const deadlineMs = Date.now() + timeoutMs;
      const accessToken = await fetchGoogleAccessToken({
        fetchImpl,
        tokenEndpoint,
        clientId: options.clientId,
        clientSecret: options.clientSecret,
        code: params.code,
        codeVerifier: params.codeVerifier,
        redirectUri: params.redirectUri,
        remainingMs: deadlineMs - Date.now(),
      });
      return fetchGoogleUserInfo({
        fetchImpl,
        userInfoEndpoint,
        accessToken,
        remainingMs: deadlineMs - Date.now(),
      });
    },
  };
}
