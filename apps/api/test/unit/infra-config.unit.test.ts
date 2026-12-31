import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(TEST_DIR, '../../../..');

async function readRepoFile(relativePath: string): Promise<string> {
  return readFile(path.join(REPO_ROOT, relativePath), 'utf8');
}

describe('TC-L4-01: infrastructure configuration contracts', () => {
  it('declares PostgreSQL 16 compose service with healthcheck, volume, port, and restricted app role', async () => {
    const compose = await readRepoFile('docker-compose.yml');
    const initSql = await readRepoFile('infra/postgres/init-app-role.sql');

    expect(compose).toContain('postgres:16-alpine');
    expect(compose).toContain('pg_isready');
    expect(compose).toContain('greenspace_pgdata');
    expect(compose).toContain('5432:5432');
    expect(compose).toContain('init-app-role.sql');
    expect(initSql).toContain('greenspace_app');
    for (const clause of ['NOSUPERUSER', 'NOCREATEDB', 'NOCREATEROLE', 'NOBYPASSRLS']) {
      expect(initSql).toContain(clause);
    }
  });

  it('defines unit, contract, and integration projects in vitest workspace', async () => {
    const workspace = await readRepoFile('vitest.workspace.ts');
    expect(workspace).toContain("name: 'unit'");
    expect(workspace).toContain("name: 'contract'");
    expect(workspace).toContain("name: 'integration'");
    expect(workspace).toContain('packages/sim-engine/test/**/*.test.ts');
    expect(workspace).toContain('apps/api/test/unit/**/*.test.ts');
    expect(workspace).toContain('packages/contracts/test/**/*.test.ts');
    expect(workspace).toContain('apps/api/test/integration/**/*.test.ts');
  });

  it('wires root scripts to workspace projects and e2e', async () => {
    const raw = await readRepoFile('package.json');
    const pkg = JSON.parse(raw) as { scripts: Record<string, string> };
    expect(pkg.scripts['test:unit']).toContain('--project unit');
    expect(pkg.scripts['test:contract']).toContain('--project contract');
    expect(pkg.scripts['test:integration']).toContain('--project integration');
    expect(pkg.scripts['test:e2e']).toContain('test:e2e');
  });
});
