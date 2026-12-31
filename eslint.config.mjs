import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['**/node_modules/**', '**/dist/**', '**/coverage/**', '**/drizzle/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['packages/sim-engine/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            'react',
            'react/*',
            'three',
            'three/*',
            '@react-three/*',
            'next',
            'next/*',
            'fastify',
            'fastify/*',
            'drizzle-orm',
            'drizzle-orm/*',
            'pg',
            '@greenspace/api',
            '@greenspace/web',
          ],
        },
      ],
    },
  },
  {
    files: ['packages/contracts/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: ['@greenspace/api', '@greenspace/web', 'drizzle-orm', 'drizzle-orm/*', 'fastify', 'pg'],
        },
      ],
    },
  },
);
