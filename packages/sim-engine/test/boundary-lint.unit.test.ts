import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { beforeAll, describe, expect, it } from 'vitest';

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(TEST_DIR, '../../..');
const VIRTUAL_PATH = 'packages/sim-engine/src/__boundary_probe__.ts';

describe('TC-L4-03: packages/sim-engine ESLint boundary probe', () => {
  let eslint: ESLint;

  beforeAll(() => {
    eslint = new ESLint({ cwd: REPO_ROOT });
  });

  async function errorMessages(source: string) {
    const [result] = await eslint.lintText(source, { filePath: VIRTUAL_PATH });
    return (result?.messages ?? []).filter((message) => message.severity === 2);
  }

  it.each([
    ["import 'react';", 'react'],
    ["import 'three';", 'three'],
    ["import '@react-three/fiber';", '@react-three/fiber'],
    ["import 'next';", 'next'],
    ["import 'fastify';", 'fastify'],
    ["import 'drizzle-orm';", 'drizzle-orm'],
    ["import 'pg';", 'pg'],
  ])('rejects forbidden import %s', async (source, label) => {
    const errors = await errorMessages(`${source}\nexport const probe = '${label}';\n`);
    expect(errors.length, `Expected ESLint error for ${label}`).toBeGreaterThan(0);
  });

  it.each([
    ['Math.random()'],
    ["Math['random']()"],
    ['globalThis.Math.random()'],
    ["globalThis.Math['random']()"],
    ["globalThis['Math'].random()"],
  ])('rejects Math.random variant %s', async (expression) => {
    const errors = await errorMessages(`export const value = ${expression};\n`);
    expect(errors.length, `Expected ESLint error for ${expression}`).toBeGreaterThan(0);
  });

  it('allows pure numeric sim-engine code with zero errors', async () => {
    const errors = await errorMessages(
      'export const clampBp = (value: number): number => Math.min(10_000, Math.max(0, value));\n',
    );
    expect(errors).toEqual([]);
  });
});
