import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { assertBasisPoints, BP_MAX, BP_MIN } from '../src/index.js';

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const PACKAGE_ROOT = path.resolve(TEST_DIR, '..');
const SRC_DIR = path.join(PACKAGE_ROOT, 'src');

async function collectTypeScriptFiles(dir: string): Promise<readonly string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        return collectTypeScriptFiles(fullPath);
      }
      return entry.isFile() && entry.name.endsWith('.ts') ? [fullPath] : [];
    }),
  );
  return nested.flat();
}

const FORBIDDEN_IMPORT_PATTERN =
  /(?:from|import)\s*\(?['"](?:react|three|@react-three\/|next|fastify|drizzle-orm|drizzle|pg|node:|@greenspace\/api|@greenspace\/web)/;

const FORBIDDEN_RUNTIME_REFERENCE_PATTERN =
  /\b(?:window|document|navigator|HTMLElement|HTMLCanvasElement|WebGLRenderingContext|localStorage|sessionStorage)\b|\bMath\.random\b/;

describe('TC-L1-02: @greenspace/sim-engine zero-dependency & pure boundary guard', () => {
  it('declares zero runtime, peer, or optional dependencies in package.json', async () => {
    const rawPkg = await readFile(path.join(PACKAGE_ROOT, 'package.json'), 'utf8');
    const pkg = JSON.parse(rawPkg) as {
      dependencies?: Record<string, string>;
      peerDependencies?: Record<string, string>;
      optionalDependencies?: Record<string, string>;
    };

    expect(Object.keys(pkg.dependencies ?? {})).toEqual([]);
    expect(Object.keys(pkg.peerDependencies ?? {})).toEqual([]);
    expect(Object.keys(pkg.optionalDependencies ?? {})).toEqual([]);
  });

  it('contains zero framework, DB, Node, DOM, or Math.random references in src/**/*.ts', async () => {
    const files = await collectTypeScriptFiles(SRC_DIR);
    expect(files.length).toBeGreaterThan(0);

    for (const filePath of files) {
      const source = await readFile(filePath, 'utf8');
      expect(source, `Forbidden import in ${filePath}`).not.toMatch(FORBIDDEN_IMPORT_PATTERN);
      expect(source, `Forbidden runtime token in ${filePath}`).not.toMatch(
        FORBIDDEN_RUNTIME_REFERENCE_PATTERN,
      );
    }
  });

  it('exports BP_MIN=0, BP_MAX=10000 and accepts 0..10000 integers in assertBasisPoints', () => {
    expect(BP_MIN).toBe(0);
    expect(BP_MAX).toBe(10_000);

    for (const valid of [0, 1, 2500, 5000, 9999, 10_000]) {
      expect(assertBasisPoints(valid)).toBe(valid);
    }
    expect(Object.is(assertBasisPoints(-0), 0)).toBe(true);
  });

  it('rejects floats, negatives, >10000, NaN, and Infinity in assertBasisPoints', () => {
    for (const invalid of [
      -1,
      -500,
      10_001,
      100_000,
      0.5,
      50.5,
      9999.9,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ]) {
      expect(() => assertBasisPoints(invalid)).toThrow(RangeError);
    }
  });
});
