import { NextResponse, type NextRequest } from 'next/server';
import { resolveApiUpstreamUrl } from './bff-config';

const SAFE_SEGMENT_PATTERN = /^[a-z0-9_-]{1,64}$/i;

const FORWARDED_REQUEST_HEADERS = [
  'accept',
  'content-type',
  'cookie',
  'origin',
  'x-forwarded-for',
  'x-request-id',
] as const;

const FORWARDED_RESPONSE_HEADERS = [
  'content-type',
  'location',
  'retry-after',
  'x-request-id',
  'cache-control',
] as const;

export function buildUpstreamAuthUrl(
  segments: readonly string[],
  search: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
): URL {
  if (segments.length === 0 || segments.length > 4) {
    throw new Error('Invalid auth route path.');
  }
  for (const segment of segments) {
    if (!SAFE_SEGMENT_PATTERN.test(segment)) {
      throw new Error(`Unsafe auth route segment: "${segment}".`);
    }
  }

  const upstream = resolveApiUpstreamUrl(env);
  const upstreamUrl = new URL(upstream);
  const upstreamBasePath = upstreamUrl.pathname.replace(/\/+$/, '');
  const destination = new URL(
    `${upstreamBasePath}/api/auth/${segments.join('/')}${search}`,
    upstreamUrl.origin,
  );

  const expectedPrefix = `${upstreamBasePath}/api/auth/`;
  if (destination.origin !== upstreamUrl.origin || !destination.pathname.startsWith(expectedPrefix)) {
    throw new Error('Resolved auth proxy destination escaped upstream boundary.');
  }

  return destination;
}

function collectRequestHeaders(request: NextRequest): Headers {
  const headers = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value !== null) {
      headers.set(name, value);
    }
  }
  return headers;
}

async function buildProxyResponse(upstreamRes: Response): Promise<Response> {
  const responseHeaders = new Headers();
  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const value = upstreamRes.headers.get(name);
    if (value !== null) {
      responseHeaders.set(name, value);
    }
  }

  const setCookies =
    typeof upstreamRes.headers.getSetCookie === 'function'
      ? upstreamRes.headers.getSetCookie()
      : [];
  for (const cookie of setCookies) {
    responseHeaders.append('set-cookie', cookie);
  }

  const responseBody = await upstreamRes.arrayBuffer();
  return new Response(responseBody, {
    status: upstreamRes.status,
    headers: responseHeaders,
  });
}

export async function proxyAuthRequest(
  request: NextRequest,
  segments: readonly string[],
  fetchImpl: typeof fetch = fetch,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<Response> {
  let targetUrl: URL;
  try {
    targetUrl = buildUpstreamAuthUrl(segments, request.nextUrl.search, env);
  } catch {
    return NextResponse.json(
      {
        error: {
          code: 'ERR_AUTH_002',
          message: 'Invalid authentication route.',
          details: [],
          request_id: 'bff-auth-invalid-path',
        },
      },
      { status: 400 },
    );
  }

  const body = request.method === 'POST' ? await request.text() : undefined;

  try {
    const upstreamRes = await fetchImpl(targetUrl, {
      method: request.method,
      headers: collectRequestHeaders(request),
      ...(body !== undefined ? { body } : {}),
      redirect: 'manual',
    });
    return await buildProxyResponse(upstreamRes);
  } catch {
    return NextResponse.json(
      {
        error: {
          code: 'ERR_SYS_001',
          message: 'Authentication service is temporarily unavailable. Please retry shortly.',
          details: [],
          request_id: request.headers.get('x-request-id') ?? 'bff-auth-upstream-error',
        },
      },
      { status: 503 },
    );
  }
}
