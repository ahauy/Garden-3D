import { isProtectedPageRoute } from '@greenspace/contracts';
import { NextResponse, type NextRequest } from 'next/server';
import { resolveApiUpstreamUrl } from './lib/bff-config';

const API_V1_PREFIX = '/api/v1';
const SESSION_COOKIE_NAMES = ['__Secure-authjs.session-token', 'authjs.session-token'] as const;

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
    throw new Error(
      `Resolved API proxy destination escaped upstream boundary: "${destination.toString()}".`,
    );
  }

  return destination;
}

export function hasAuthSessionCookie(request: NextRequest): boolean {
  return SESSION_COOKIE_NAMES.some((name) => {
    const cookie = request.cookies.get(name);
    return typeof cookie?.value === 'string' && cookie.value.trim().length > 0;
  });
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const rawPathname = (() => {
    try {
      return new URL(request.url).pathname;
    } catch {
      return pathname;
    }
  })();

  const isApiProxyPath =
    pathname === '/api' ||
    (pathname.startsWith('/api/') && !pathname.startsWith('/api/auth/')) ||
    (rawPathname.startsWith('/api/') && !rawPathname.startsWith('/api/auth/'));

  if (isApiProxyPath) {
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

  if (isProtectedPageRoute(pathname) && !hasAuthSessionCookie(request)) {
    return NextResponse.redirect(new URL('/', request.url), 307);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/api/v1/:path*',
    '/spaces',
    '/spaces/:path*',
    '/scenarios',
    '/scenarios/:path*',
    '/almanac',
    '/almanac/:path*',
    '/settings',
    '/settings/:path*',
    '/account',
    '/account/:path*',
    '/admin',
    '/admin/:path*',
  ],
};
