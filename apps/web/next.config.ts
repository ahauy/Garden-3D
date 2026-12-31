import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';
import { buildApiRewrites } from './src/lib/bff-config';

const webDir = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: path.resolve(webDir, '../..'),
  transpilePackages: ['@greenspace/contracts', '@greenspace/sim-engine'],
  webpack(config) {
    config.resolve = config.resolve ?? {};
    config.resolve.extensionAlias = {
      '.js': ['.ts', '.tsx', '.js'],
      '.mjs': ['.mts', '.mjs'],
      ...(config.resolve.extensionAlias ?? {}),
    };
    return config;
  },
  async rewrites() {
    return buildApiRewrites(process.env);
  },
};

export default nextConfig;
