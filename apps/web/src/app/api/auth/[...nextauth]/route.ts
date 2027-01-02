import type { NextRequest } from 'next/server';
import { proxyAuthRequest } from '@/lib/auth-proxy';

interface AuthRouteContext {
  readonly params: Promise<{ readonly nextauth: readonly string[] }>;
}

export async function GET(request: NextRequest, context: AuthRouteContext): Promise<Response> {
  const { nextauth } = await context.params;
  return proxyAuthRequest(request, nextauth);
}

export async function POST(request: NextRequest, context: AuthRouteContext): Promise<Response> {
  const { nextauth } = await context.params;
  return proxyAuthRequest(request, nextauth);
}
