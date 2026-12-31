import { defineWorkspace } from 'vitest/config';

const shared = {
  environment: 'node',
  globals: false,
  passWithNoTests: false,
  testTimeout: 30_000,
  hookTimeout: 30_000,
} as const;

export default defineWorkspace([
  {
    test: {
      ...shared,
      name: 'unit',
      include: ['packages/sim-engine/test/**/*.test.ts', 'apps/api/test/unit/**/*.test.ts'],
    },
  },
  {
    test: {
      ...shared,
      name: 'contract',
      include: ['packages/contracts/test/**/*.test.ts'],
    },
  },
  {
    test: {
      ...shared,
      name: 'integration',
      include: ['apps/api/test/integration/**/*.test.ts'],
      testTimeout: 60_000,
      hookTimeout: 60_000,
    },
  },
]);
