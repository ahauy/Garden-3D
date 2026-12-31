import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  buildApiRewrites,
  DEFAULT_API_UPSTREAM_URL,
  resolveApiUpstreamUrl,
} from '../../src/lib/bff-config';

const testDir = path.dirname(fileURLToPath(import.meta.url));
const tokensCssPath = path.resolve(testDir, '../../src/styles/tokens.css');

describe('BFF same-origin rewrite config (L3-T01)', () => {
  it('defaults to local Fastify upstream when API_UPSTREAM_URL is unset', () => {
    expect(resolveApiUpstreamUrl({})).toBe(DEFAULT_API_UPSTREAM_URL);
    expect(buildApiRewrites({})).toEqual([
      {
        source: '/api/v1/:path*',
        destination: `${DEFAULT_API_UPSTREAM_URL}/api/v1/:path*`,
      },
    ]);
  });

  it('normalizes trailing slash on configured API_UPSTREAM_URL', () => {
    expect(resolveApiUpstreamUrl({ API_UPSTREAM_URL: 'https://api.greenspace.local/' })).toBe(
      'https://api.greenspace.local',
    );
    expect(buildApiRewrites({ API_UPSTREAM_URL: 'http://127.0.0.1:4123///' })).toEqual([
      {
        source: '/api/v1/:path*',
        destination: 'http://127.0.0.1:4123/api/v1/:path*',
      },
    ]);
  });

  it('rejects non-HTTP, credentialed, query/hash, or malformed upstream URLs', () => {
    expect(() => resolveApiUpstreamUrl({ API_UPSTREAM_URL: 'file:///etc/passwd' })).toThrow();
    expect(() => resolveApiUpstreamUrl({ API_UPSTREAM_URL: 'not-a-url' })).toThrow();
    expect(() => resolveApiUpstreamUrl({ API_UPSTREAM_URL: 'http://user:pass@127.0.0.1:4000' })).toThrow();
    expect(() => resolveApiUpstreamUrl({ API_UPSTREAM_URL: 'http://127.0.0.1:4000?x=1' })).toThrow();
    expect(() => resolveApiUpstreamUrl({ API_UPSTREAM_URL: 'http://127.0.0.1:4000#frag' })).toThrow();
  });
});

describe('DESIGN.md §3-§5 semantic CSS tokens contract (L3-T01)', () => {
  const css = readFileSync(tokensCssPath, 'utf8');

  const expectedTokens: ReadonlyArray<readonly [string, string]> = [
    ['--bg-canvas', '#F7F6F2'],
    ['--bg-surface', '#FFFFFF'],
    ['--bg-subtle', '#EFECE4'],
    ['--border-hairline', '1px solid #D8D4C8'],
    ['--border-hairline-color', '#D8D4C8'],
    ['--text-primary', '#1A261F'],
    ['--text-muted', '#4E5E54'],
    ['--accent-primary', '#245B43'],
    ['--accent-subtle', '#E6F1EC'],
    ['--status-success', '#236B42'],
    ['--status-warning', '#9A5B00'],
    ['--status-error', '#B42318'],
    ['--status-info', '#1D5B8C'],
  ];

  it('defines all 12 DESIGN.md palette & hairline custom properties verbatim', () => {
    for (const [token, value] of expectedTokens) {
      expect(css).toContain(`${token}: ${value};`);
    }
  });

  it('declares tabular-nums, motion timings, reduced-motion override, and layered stable hover anchor', () => {
    expect(css).toContain('font-variant-numeric: tabular-nums');
    expect(css).toContain('120ms');
    expect(css).toContain('cubic-bezier(0.2, 0, 0, 1)');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('@layer components');
    expect(css).toContain('.stable-hover-anchor');
  });

  it('forbids unrequested backdrop-filter glassmorphism and linear-gradient defaults', () => {
    expect(css).not.toMatch(/backdrop-filter/i);
    expect(css).not.toMatch(/linear-gradient/i);
  });
});
