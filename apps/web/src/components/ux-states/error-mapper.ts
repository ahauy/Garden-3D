import { ERROR_CODES, ERROR_HTTP_STATUS, type ErrorCode } from '@greenspace/contracts';
import { DEFAULT_LOCALE, translate, type Locale, type MessageKey } from '../../i18n';

export type ErrorRecoveryActionKind =
  | 'sign_in'
  | 'retry'
  | 'reload'
  | 'navigate_spaces'
  | 'cancel_erasure'
  | 'switch_2d'
  | 'fix_input';

export interface ErrorCodeMeta {
  readonly code: ErrorCode;
  readonly httpStatus: number;
  readonly titleKey: MessageKey;
  readonly messageKey: MessageKey;
  readonly actionKind: ErrorRecoveryActionKind;
}

export interface ApiErrorInput {
  readonly code?: string | undefined;
  readonly requestId?: string | undefined;
  readonly request_id?: string | undefined;
  readonly status?: number | undefined;
  readonly error?: {
    readonly code?: string | undefined;
    readonly requestId?: string | undefined;
    readonly request_id?: string | undefined;
  } | undefined;
}

export interface LocalizedErrorRecovery {
  readonly code: ErrorCode | 'UNKNOWN';
  readonly httpStatus: number | null;
  readonly title: string;
  readonly message: string;
  readonly actionKind: ErrorRecoveryActionKind;
  readonly actionLabel: string;
  readonly requestId: string | null;
}

export const ERROR_ACTION_LABEL_KEYS: Readonly<Record<ErrorRecoveryActionKind, MessageKey>> =
  Object.freeze({
    sign_in: 'ux.error.action.sign_in',
    retry: 'ux.error.action.retry',
    reload: 'ux.error.action.reload',
    navigate_spaces: 'ux.error.action.navigate_spaces',
    cancel_erasure: 'ux.error.action.cancel_erasure',
    switch_2d: 'ux.error.action.switch_2d',
    fix_input: 'ux.error.action.fix_input',
  });

export const ERROR_CODE_META: Readonly<Record<ErrorCode, ErrorCodeMeta>> = Object.freeze({
  ERR_AUTH_001: {
    code: 'ERR_AUTH_001',
    httpStatus: ERROR_HTTP_STATUS.ERR_AUTH_001,
    titleKey: 'error.ERR_AUTH_001.title',
    messageKey: 'error.ERR_AUTH_001.message',
    actionKind: 'sign_in',
  },
  ERR_AUTH_002: {
    code: 'ERR_AUTH_002',
    httpStatus: ERROR_HTTP_STATUS.ERR_AUTH_002,
    titleKey: 'error.ERR_AUTH_002.title',
    messageKey: 'error.ERR_AUTH_002.message',
    actionKind: 'sign_in',
  },
  ERR_AUTH_003: {
    code: 'ERR_AUTH_003',
    httpStatus: ERROR_HTTP_STATUS.ERR_AUTH_003,
    titleKey: 'error.ERR_AUTH_003.title',
    messageKey: 'error.ERR_AUTH_003.message',
    actionKind: 'navigate_spaces',
  },
  ERR_AUTH_004: {
    code: 'ERR_AUTH_004',
    httpStatus: ERROR_HTTP_STATUS.ERR_AUTH_004,
    titleKey: 'error.ERR_AUTH_004.title',
    messageKey: 'error.ERR_AUTH_004.message',
    actionKind: 'cancel_erasure',
  },
  ERR_AUTH_005: {
    code: 'ERR_AUTH_005',
    httpStatus: ERROR_HTTP_STATUS.ERR_AUTH_005,
    titleKey: 'error.ERR_AUTH_005.title',
    messageKey: 'error.ERR_AUTH_005.message',
    actionKind: 'reload',
  },
  ERR_SPACE_001: {
    code: 'ERR_SPACE_001',
    httpStatus: ERROR_HTTP_STATUS.ERR_SPACE_001,
    titleKey: 'error.ERR_SPACE_001.title',
    messageKey: 'error.ERR_SPACE_001.message',
    actionKind: 'navigate_spaces',
  },
  ERR_SPACE_002: {
    code: 'ERR_SPACE_002',
    httpStatus: ERROR_HTTP_STATUS.ERR_SPACE_002,
    titleKey: 'error.ERR_SPACE_002.title',
    messageKey: 'error.ERR_SPACE_002.message',
    actionKind: 'fix_input',
  },
  ERR_SIM_001: {
    code: 'ERR_SIM_001',
    httpStatus: ERROR_HTTP_STATUS.ERR_SIM_001,
    titleKey: 'error.ERR_SIM_001.title',
    messageKey: 'error.ERR_SIM_001.message',
    actionKind: 'reload',
  },
  ERR_SIM_002: {
    code: 'ERR_SIM_002',
    httpStatus: ERROR_HTTP_STATUS.ERR_SIM_002,
    titleKey: 'error.ERR_SIM_002.title',
    messageKey: 'error.ERR_SIM_002.message',
    actionKind: 'reload',
  },
  ERR_CATALOG_001: {
    code: 'ERR_CATALOG_001',
    httpStatus: ERROR_HTTP_STATUS.ERR_CATALOG_001,
    titleKey: 'error.ERR_CATALOG_001.title',
    messageKey: 'error.ERR_CATALOG_001.message',
    actionKind: 'fix_input',
  },
  ERR_CATALOG_002: {
    code: 'ERR_CATALOG_002',
    httpStatus: ERROR_HTTP_STATUS.ERR_CATALOG_002,
    titleKey: 'error.ERR_CATALOG_002.title',
    messageKey: 'error.ERR_CATALOG_002.message',
    actionKind: 'fix_input',
  },
  ERR_RATE_001: {
    code: 'ERR_RATE_001',
    httpStatus: ERROR_HTTP_STATUS.ERR_RATE_001,
    titleKey: 'error.ERR_RATE_001.title',
    messageKey: 'error.ERR_RATE_001.message',
    actionKind: 'retry',
  },
  ERR_SYS_001: {
    code: 'ERR_SYS_001',
    httpStatus: ERROR_HTTP_STATUS.ERR_SYS_001,
    titleKey: 'error.ERR_SYS_001.title',
    messageKey: 'error.ERR_SYS_001.message',
    actionKind: 'retry',
  },
});

export function isKnownErrorCode(value: unknown): value is ErrorCode {
  return typeof value === 'string' && (ERROR_CODES as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null;
}

function sanitizeRequestId(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 128 || trimmed.includes('\n')) {
    return null;
  }
  return trimmed;
}

function sanitizeHttpStatus(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 100 || value > 599) {
    return null;
  }
  return value;
}

interface ExtractedErrorFields {
  readonly code: unknown;
  readonly requestId: string | null;
  readonly status: number | null;
}

function extractErrorFields(error: unknown): ExtractedErrorFields {
  if (!isRecord(error)) {
    return { code: undefined, requestId: null, status: null };
  }

  const nested = isRecord(error['error']) ? error['error'] : null;
  const code = nested?.['code'] ?? error['code'];
  const requestId = sanitizeRequestId(
    nested?.['request_id'] ?? nested?.['requestId'] ?? error['requestId'] ?? error['request_id'],
  );
  const status = sanitizeHttpStatus(error['status']);

  return { code, requestId, status };
}

export function mapApiErrorToRecovery(
  error: unknown,
  locale: Locale = DEFAULT_LOCALE,
): LocalizedErrorRecovery {
  const extracted = extractErrorFields(error);

  if (isKnownErrorCode(extracted.code)) {
    const meta = ERROR_CODE_META[extracted.code];
    return {
      code: meta.code,
      httpStatus: extracted.status ?? meta.httpStatus,
      title: translate(locale, meta.titleKey),
      message: translate(locale, meta.messageKey),
      actionKind: meta.actionKind,
      actionLabel: translate(locale, ERROR_ACTION_LABEL_KEYS[meta.actionKind]),
      requestId: extracted.requestId,
    };
  }

  return {
    code: 'UNKNOWN',
    httpStatus: extracted.status,
    title: translate(locale, 'error.UNKNOWN.title'),
    message: translate(locale, 'error.UNKNOWN.message'),
    actionKind: 'retry',
    actionLabel: translate(locale, ERROR_ACTION_LABEL_KEYS.retry),
    requestId: extracted.requestId,
  };
}
