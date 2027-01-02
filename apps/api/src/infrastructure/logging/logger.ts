import pino, { type DestinationStream, type Logger, type LoggerOptions } from 'pino';

const FULL_EMAIL_PATTERN =
  /^([A-Za-z0-9._%+-])([A-Za-z0-9._%+-]*)@([A-Za-z0-9.-]+\.[A-Za-z]{2,})$/;
const INLINE_EMAIL_PATTERN =
  /\b([A-Za-z0-9._%+-])([A-Za-z0-9._%+-]*)@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g;
const ENCODED_EMAIL_PATTERN =
  /\b([A-Za-z0-9._%+-])([A-Za-z0-9._%+-]*)%40([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/gi;
const BEARER_PATTERN = /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi;
const SESSION_COOKIE_PATTERN =
  /((?:(?:__Secure-)?authjs\.session-token|gs_oauth_state)=)[^;\s,]+/gi;
const SENSITIVE_QUERY_PARAM_PATTERN =
  /([?&](?:token|code|state|email)=)[^&#\s]*/gi;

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

export function maskEmail(value: string): string {
  const match = FULL_EMAIL_PATTERN.exec(value);
  if (!match) {
    return value;
  }
  const firstChar = match[1] ?? '';
  const domain = match[3] ?? '';
  return `${firstChar}***@${domain}`;
}

export function maskSensitiveString(value: string): string {
  return value
    .replace(SENSITIVE_QUERY_PARAM_PATTERN, '$1[REDACTED]')
    .replace(INLINE_EMAIL_PATTERN, '$1***@$3')
    .replace(ENCODED_EMAIL_PATTERN, '$1***%40$3')
    .replace(BEARER_PATTERN, 'Bearer [REDACTED]')
    .replace(SESSION_COOKIE_PATTERN, '$1[REDACTED]');
}

function sanitizeRecord(
  record: Record<string, unknown>,
  seen: WeakSet<object>,
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(record)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      result[key] = '[REDACTED]';
    } else {
      result[key] = sanitizeLogValue(val, seen);
    }
  }
  return result;
}

export function sanitizeLogValue(value: unknown, seen: WeakSet<object> = new WeakSet()): unknown {
  if (typeof value === 'string') {
    return maskSensitiveString(value);
  }
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (value instanceof Error) {
    return { name: value.name, message: maskSensitiveString(value.message) };
  }
  if (seen.has(value)) {
    return '[Circular]';
  }
  seen.add(value);
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeLogValue(item, seen));
  }
  return sanitizeRecord(value as Record<string, unknown>, seen);
}

export interface CreateApiLoggerOptions {
  readonly level?: string;
  readonly destination?: DestinationStream;
}

const PRESERVED_SERIALIZER_KEYS = new Set<string>(['req', 'res', 'err']);

function sanitizeTopLevelLogRecord(record: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(record)) {
    if (PRESERVED_SERIALIZER_KEYS.has(key)) {
      result[key] = val;
    } else if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      result[key] = '[REDACTED]';
    } else {
      result[key] = sanitizeLogValue(val);
    }
  }
  return result;
}

export function createApiLogger(options: CreateApiLoggerOptions = {}): Logger {
  const pinoOptions: LoggerOptions = {
    level: options.level ?? process.env.LOG_LEVEL ?? 'info',
    formatters: {
      log(obj) {
        return sanitizeTopLevelLogRecord(obj);
      },
    },
    hooks: {
      logMethod(inputArgs, method) {
        const sanitizedArgs = inputArgs.map((arg) =>
          typeof arg === 'string' ? maskSensitiveString(arg) : arg,
        );
        return method.apply(this, sanitizedArgs as Parameters<typeof method>);
      },
    },
    serializers: {
      req(req) {
        return {
          method: req.method,
          url: typeof req.url === 'string' ? maskSensitiveString(req.url) : req.url,
          request_id: req.id,
        };
      },
      res(res) {
        return { statusCode: res.statusCode };
      },
      err(err) {
        return sanitizeLogValue(err);
      },
    },
  };

  return options.destination ? pino(pinoOptions, options.destination) : pino(pinoOptions);
}
