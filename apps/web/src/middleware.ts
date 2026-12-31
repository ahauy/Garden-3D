import { NextResponse, type NextRequest } from 'next/server';
import { resolveApiUpstreamUrl } from './lib/bff-config';

const API_V1_PREFIX = '/api/v1';

function hasUnsafePathSegment(pathname: string): boolean {
  if (pathname.startsWith('//') || pathname.includes('\\')) {
    return true;
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return true;
  }
  if (decoded.startsWith('//') || decoded.includes('\\')) {
    return true;
  }
  return decoded.split('/').some((segment) => segment === '.' || segment === '..');
}

export function buildUpstreamApiUrl(
  requestUrl: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
): URL {
  const incoming = new URL(requestUrl);
  const { pathname, search } = incoming;

  const matchesPrefix = pathname === API_V1_PREFIX || pathname.startsWith(`${API_V1_PREFIX}/`);
  if (!matchesPrefix || hasUnsafePathSegment(pathname)) {
    throw new Error(`Unsafe or invalid API proxy path: "${pathname}".`);
  }

  const upstream = resolveApiUpstreamUrl(env);
  const upstreamUrl = new URL(upstream);
  const upstreamBasePath = upstreamUrl.pathname.replace(/\/+$/, '');
  const destination = new URL(`${upstreamBasePath}${pathname}${search}`, upstreamUrl.origin);

  const expectedPrefix = `${upstreamBasePath}${API_V1_PREFIX}`;
  const destinationValid =
    destination.origin === upstreamUrl.origin &&
    (destination.pathname === expectedPrefix || destination.pathname.startsWith(`${expectedPrefix}/`));

  if (!destinationValid) {
    throw new Error(`Resolved API proxy destination escaped upstream boundary: "${destination.toString()}".`);
  }

  return destination;
}

export function middleware(request: NextRequest) {
  try {
    const destination = buildUpstreamApiUrl(request.url, process.env);
    return NextResponse.rewrite(destination);
  } catch {
    return NextResponse.json(
      {
        error: {
          code: 'ERR_AUTH_005',
          message: 'Invalid API proxy path.',
          details: [],
          request_id: 'bff-invalid-path',
        },
      },
      { status: 400 },
    );
  }
}

export const config = {
  matcher: ['/api/v1/:path*'],
};
