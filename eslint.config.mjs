import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['**/node_modules/**', '**/dist/**', '**/coverage/**', '**/drizzle/**', '**/.next/**', '**/next-env.d.ts'],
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
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Math.random is forbidden in packages/sim-engine; use seeded simulation RNG.' },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "MemberExpression[property.name='random'][object.name='Math']",
          message: 'Math.random is forbidden in packages/sim-engine; use seeded simulation RNG.',
        },
        {
          selector: "MemberExpression[property.value='random'][object.name='Math']",
          message: 'Math.random is forbidden in packages/sim-engine; use seeded simulation RNG.',
        },
        {
          selector: "MemberExpression[property.name='random'][object.property.name='Math']",
          message: 'Math.random is forbidden in packages/sim-engine; use seeded simulation RNG.',
        },
        {
          selector: "MemberExpression[property.name='random'][object.property.value='Math']",
          message: 'Math.random is forbidden in packages/sim-engine; use seeded simulation RNG.',
        },
        {
          selector: "MemberExpression[property.value='random'][object.property.name='Math']",
          message: 'Math.random is forbidden in packages/sim-engine; use seeded simulation RNG.',
        },
        {
          selector: "MemberExpression[property.value='random'][object.property.value='Math']",
          message: 'Math.random is forbidden in packages/sim-engine; use seeded simulation RNG.',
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
  {
    files: ['**/*.mjs'],
    languageOptions: {
      globals: {
        console: 'readonly',
        process: 'readonly',
      },
    },
  },
  {
    files: ['apps/web/**/*.{ts,tsx,mjs}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            '@greenspace/api',
            '@greenspace/api/*',
            '**/apps/api/**',
            'fastify',
            'fastify/*',
            'drizzle-orm',
            'drizzle-orm/*',
            'pg',
            'pg/*',
          ],
        },
      ],
    },
  },
);
