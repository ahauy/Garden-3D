const INLINE_EMAIL_PATTERN =
  /\b([A-Za-z0-9._%+-])([A-Za-z0-9._%+-]*)@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g;
const BEARER_PATTERN = /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi;
const SESSION_COOKIE_PATTERN = /((?:__Secure-)?authjs\.session-token=)[^;\s,]+/gi;

const SENSITIVE_KEYS = new Set<string>([
  'sessiontoken',
  'session_token',
  'session_token_hash',
  'sessiontokenhash',
  'cookie',
  'set-cookie',
  'setcookie',
  'authorization',
  'password',
  'secret',
  'token',
  'access_token',
  'accesstoken',
  'refresh_token',
  'refreshtoken',
  'apikey',
  'api_key',
  'audit_hmac_secret',
  'database_url',
  'display_name',
  'displayname',
]);

export interface NormalizedTelemetryError {
  readonly name: string;
  readonly message: string;
}

// ponytail: browser-safe mirror of apps/api logging sanitizer rules; upgrade to a shared helper if a third consumer appears.
export function sanitizeTelemetryText(value: string): string {
  return value
    .replace(INLINE_EMAIL_PATTERN, '$1***@$3')
    .replace(BEARER_PATTERN, 'Bearer [REDACTED]')
    .replace(SESSION_COOKIE_PATTERN, '$1[REDACTED]');
}

function sanitizeValue(value: unknown, seen: WeakSet<object>): unknown {
  if (typeof value === 'string') {
    return sanitizeTelemetryText(value);
  }
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (value instanceof Error) {
    return {
      name: sanitizeTelemetryText(value.name || 'Error'),
      message: sanitizeTelemetryText(value.message),
    };
  }
  if (seen.has(value)) {
    return '[Circular]';
  }
  seen.add(value);
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, seen));
  }
  const result: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    result[key] = SENSITIVE_KEYS.has(key.toLowerCase())
      ? '[REDACTED]'
      : sanitizeValue(entry, seen);
  }
  return result;
}

export function sanitizeTelemetryRecord(
  record: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const sanitized = sanitizeValue(record, new WeakSet<object>());
  if (sanitized !== null && typeof sanitized === 'object' && !Array.isArray(sanitized)) {
    return sanitized as Record<string, unknown>;
  }
  return {};
}

export function normalizeErrorEvent(error: unknown): NormalizedTelemetryError {
  if (error instanceof Error) {
    const name = error.name && error.name.length > 0 ? error.name : 'Error';
    return {
      name: sanitizeTelemetryText(name),
      message: sanitizeTelemetryText(error.message),
    };
  }
  let text: string;
  try {
    text = typeof error === 'string' ? error : String(error);
  } catch {
    text = 'Unknown error';
  }
  return {
    name: 'Error',
    message: sanitizeTelemetryText(text),
  };
}
