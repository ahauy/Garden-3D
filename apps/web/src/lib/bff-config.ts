export const DEFAULT_API_UPSTREAM_URL = 'http://127.0.0.1:4000';

export interface NextRewriteRule {
  readonly source: string;
  readonly destination: string;
}

export function resolveApiUpstreamUrl(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  const raw = env['API_UPSTREAM_URL']?.trim();
  const candidate = raw && raw.length > 0 ? raw : DEFAULT_API_UPSTREAM_URL;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error(`Invalid API_UPSTREAM_URL: "${candidate}" must be a valid HTTP(S) URL.`);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(
      `Invalid API_UPSTREAM_URL protocol "${parsed.protocol}": only http: and https: are allowed.`,
    );
  }

  if (parsed.username !== '' || parsed.password !== '') {
    throw new Error('Invalid API_UPSTREAM_URL: embedded credentials are not allowed.');
  }

  if (parsed.search !== '' || parsed.hash !== '') {
    throw new Error('Invalid API_UPSTREAM_URL: query strings and fragments are not allowed.');
  }

  const normalizedPath = parsed.pathname.replace(/\/+$/, '');
  return `${parsed.origin}${normalizedPath}`;
}

export function buildApiRewrites(
  env: Readonly<Record<string, string | undefined>> = process.env,
): NextRewriteRule[] {
  const upstream = resolveApiUpstreamUrl(env);
  return [
    {
      source: '/api/v1/:path*',
      destination: `${upstream}/api/v1/:path*`,
    },
  ];
}
