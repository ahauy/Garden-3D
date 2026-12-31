import { maskSensitiveString, sanitizeLogValue } from '../logging/logger.js';

export interface NormalizedTelemetryError {
  readonly name: string;
  readonly message: string;
}

/**
 * Sanitizes telemetry text using the same rules as the masked API logger.
 */
export function sanitizeTelemetryText(value: string): string {
  return maskSensitiveString(value);
}

/**
 * Returns a sanitized deep copy of a telemetry record without mutating the input.
 */
export function sanitizeTelemetryRecord(
  record: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const sanitized = sanitizeLogValue(record);
  if (sanitized !== null && typeof sanitized === 'object' && !Array.isArray(sanitized)) {
    return sanitized as Record<string, unknown>;
  }
  return {};
}

/**
 * Normalizes any thrown value into a safe `{ name, message }` pair (never includes a stack).
 */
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
