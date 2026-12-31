// @vitest-environment node
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { ErrorEnvelopeSchema, ResponseMetaSchema } from '@greenspace/contracts';
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it } from 'vitest';
import { buildUpstreamApiUrl, middleware } from '../../src/middleware';

describe('same-origin /api/v1/health BFF proxy (L3-T01)', () => {
  const servers: Array<ReturnType<typeof createServer>> = [];

  afterEach(async () => {
    await Promise.all(
      servers.splice(0).map(
        (srv) =>
          new Promise<void>((resolve, reject) => {
            srv.close((err) => (err ? reject(err) : resolve()));
          }),
      ),
    );
  });

  it('rewrites same-origin /api/v1/health to configured API_UPSTREAM_URL and preserves query string', () => {
    const req = new NextRequest('http://localhost:3000/api/v1/health?probe=ready');
    const prev = process.env['API_UPSTREAM_URL'];
    process.env['API_UPSTREAM_URL'] = 'http://127.0.0.1:4199/';
    try {
      const response = middleware(req);
      expect(response.headers.get('x-middleware-rewrite')).toBe(
        'http://127.0.0.1:4199/api/v1/health?probe=ready',
      );
    } finally {
      if (prev === undefined) {
        delete process.env['API_UPSTREAM_URL'];
      } else {
        process.env['API_UPSTREAM_URL'] = prev;
      }
    }
  });

  it('resolves rewritten /api/v1/health target against live HTTP upstream matching contracts', async () => {
    const upstream = createServer((req, res) => {
      if (req.url === '/api/v1/health') {
        res.writeHead(200, {
          'content-type': 'application/json; charset=utf-8',
          'x-request-id': 'req-l3-health-001',
        });
        res.end(
          JSON.stringify({
            data: { status: 'ok' },
            meta: { request_id: 'req-l3-health-001', next_cursor: null },
          }),
        );
        return;
      }
      res.writeHead(503, { 'content-type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          error: {
            code: 'ERR_SYS_001',
            message: 'Unavailable',
            details: [],
            request_id: 'req-l3-err-001',
          },
        }),
      );
    });
    servers.push(upstream);

    await new Promise<void>((resolve) => {
      upstream.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = upstream.address() as AddressInfo;
    const targetUrl = buildUpstreamApiUrl('http://localhost:3000/api/v1/health', {
      API_UPSTREAM_URL: `http://127.0.0.1:${addr.port}`,
    });

    const okRes = await fetch(targetUrl);
    expect(okRes.status).toBe(200);
    const okBody = (await okRes.json()) as { data: { status: string }; meta: unknown };
    expect(okBody.data).toEqual({ status: 'ok' });
    const parsedMeta = ResponseMetaSchema.parse(okBody.meta);
    expect(parsedMeta.request_id).toBe('req-l3-health-001');

    const failTarget = buildUpstreamApiUrl('http://localhost:3000/api/v1/unknown', {
      API_UPSTREAM_URL: `http://127.0.0.1:${addr.port}`,
    });
    const failRes = await fetch(failTarget);
    expect(failRes.status).toBe(503);
    const parsedErr = ErrorEnvelopeSchema.parse(await failRes.json());
    expect(parsedErr.error.code).toBe('ERR_SYS_001');
  });

  it('rejects traversal, scheme-relative, and non-/api/v1 proxy paths with 400 (SEC-001)', () => {
    expect(() =>
      buildUpstreamApiUrl('http://localhost:3000/api/v1/%2e%2e/admin', {
        API_UPSTREAM_URL: 'http://127.0.0.1:4000',
      }),
    ).toThrow();
    expect(() =>
      buildUpstreamApiUrl('http://localhost:3000//evil.example/api/v1/health', {
        API_UPSTREAM_URL: 'http://127.0.0.1:4000',
      }),
    ).toThrow();
    expect(() =>
      buildUpstreamApiUrl('http://localhost:3000/other/path', {
        API_UPSTREAM_URL: 'http://127.0.0.1:4000',
      }),
    ).toThrow();

    const badReq = new NextRequest('http://localhost:3000/api/v1/%2e%2e/secret');
    const badRes = middleware(badReq);
    expect(badRes.status).toBe(400);
  });
});
