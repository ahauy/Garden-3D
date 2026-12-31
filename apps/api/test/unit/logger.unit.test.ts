import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import {
  createApiLogger,
  maskEmail,
  sanitizeLogValue,
} from '../../src/infrastructure/logging/logger.js';

function createMemoryStream(): { readonly stream: Writable; readonly lines: string[] } {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      lines.push(chunk.toString('utf8'));
      callback();
    },
  });
  return { stream, lines };
}

describe('PII-masked Pino logger (L2-T03)', () => {
  it('masks email addresses to <first>***@<domain>', () => {
    expect(maskEmail('alice@example.com')).toBe('a***@example.com');
    expect(maskEmail('u@garden.vn')).toBe('u***@garden.vn');
    expect(maskEmail('not-an-email')).toBe('not-an-email');
  });

  it('masks nested emails and redacts secrets/tokens/display_name without mutating input', () => {
    const raw = {
      email: 'player.one@greenspace.app',
      display_name: 'Nguyen Minh',
      displayName: 'Nguyen Minh',
      sessionToken: 'raw-session-secret-123',
      session_token_hash: 'abcdef0123456789',
      headers: {
        cookie: 'authjs.session-token=super-secret-cookie',
        authorization: 'Bearer top-secret-bearer',
      },
      nested: {
        contact: 'Reach out to guardian@family.org for consent',
        password: 'plain-password',
      },
    };
    const snapshot = structuredClone(raw);

    const sanitized = sanitizeLogValue(raw) as Record<string, unknown>;

    expect(raw).toEqual(snapshot);
    expect(sanitized.email).toBe('p***@greenspace.app');
    expect(sanitized.display_name).toBe('[REDACTED]');
    expect(sanitized.displayName).toBe('[REDACTED]');
    expect(sanitized.sessionToken).toBe('[REDACTED]');
    expect(sanitized.session_token_hash).toBe('[REDACTED]');
    expect((sanitized.headers as Record<string, unknown>).cookie).toBe('[REDACTED]');
    expect((sanitized.headers as Record<string, unknown>).authorization).toBe('[REDACTED]');
    expect((sanitized.nested as Record<string, unknown>).contact).toBe(
      'Reach out to g***@family.org for consent',
    );
    expect((sanitized.nested as Record<string, unknown>).password).toBe('[REDACTED]');
  });

  it('emits structured JSON logs with masked emails and fully redacted tokens', () => {
    const { stream, lines } = createMemoryStream();
    const logger = createApiLogger({ level: 'info', destination: stream });

    logger.info(
      {
        request_id: 'req-123',
        email: 'learner@school.edu.vn',
        session_token: 'tok-999999',
        cookie: '__Secure-authjs.session-token=tok-999999',
        display_name: 'Learner One',
      },
      'User learner@school.edu.vn sent authjs.session-token=tok-999999',
    );

    expect(lines.length).toBe(1);
    const rawLine = lines[0] ?? '';
    expect(rawLine).not.toContain('learner@school.edu.vn');
    expect(rawLine).not.toContain('tok-999999');
    expect(rawLine).not.toContain('Learner One');

    const parsed = JSON.parse(rawLine) as Record<string, unknown>;
    expect(parsed.request_id).toBe('req-123');
    expect(parsed.email).toBe('l***@school.edu.vn');
    expect(parsed.session_token).toBe('[REDACTED]');
    expect(parsed.cookie).toBe('[REDACTED]');
    expect(parsed.display_name).toBe('[REDACTED]');
    expect(parsed.msg).toContain('l***@school.edu.vn');
    expect(parsed.msg).not.toContain('tok-999999');
  });

  it('preserves Fastify req.method, req.url, res.statusCode and request_id without leaking secrets', async () => {
    const { createApiServer } = await import('../../src/server.js');
    const { stream, lines } = createMemoryStream();
    const app = createApiServer({
      repositories: {
        healthProbe: { checkDatabase: async () => true },
        authSessionRepository: { findActiveUserByTokenHash: async () => null },
        auditLogRepository: { append: async () => {} },
      },
      allowedOrigins: ['https://app.greenspace.local'],
      logger: createApiLogger({ level: 'info', destination: stream }),
    });

    try {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/health?ref=alice@example.com',
        headers: {
          'x-request-id': 'req-log-check-0001',
          cookie: 'authjs.session-token=secret-tok-xyz',
        },
      });
      expect(res.statusCode).toBe(200);
    } finally {
      await app.close();
    }

    const joined = lines.join('\n');
    expect(joined).not.toContain('alice@example.com');
    expect(joined).not.toContain('secret-tok-xyz');

    const records = lines.map((l) => JSON.parse(l) as Record<string, unknown>);
    const incoming = records.find((r) => r.req !== undefined);
    const completed = records.find((r) => r.res !== undefined);

    expect(incoming?.request_id).toBe('req-log-check-0001');
    expect((incoming?.req as Record<string, unknown>)?.method).toBe('GET');
    expect((incoming?.req as Record<string, unknown>)?.url).toBe(
      '/api/v1/health?ref=a***@example.com',
    );
    expect(completed?.request_id).toBe('req-log-check-0001');
    expect((completed?.res as Record<string, unknown>)?.statusCode).toBe(200);
  });
});
