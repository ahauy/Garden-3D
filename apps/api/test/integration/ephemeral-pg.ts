import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import pg from 'pg';

export interface TestDatabaseHandle {
  readonly connectionString: string;
  readonly stop: () => Promise<void>;
}

async function allocateFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        server.close();
        reject(new Error('Failed to allocate TCP port'));
        return;
      }
      server.close((err) => (err ? reject(err) : resolve(address.port)));
    });
    server.on('error', reject);
  });
}

function stopCluster(dataDir: string): void {
  try {
    execFileSync('pg_ctl', ['-D', dataDir, '-m', 'immediate', '-w', 'stop'], { stdio: 'pipe' });
  } catch {
    // Cluster may already be stopped.
  } finally {
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
}

async function createDatabase(port: number, dbName: string): Promise<void> {
  const adminClient = new pg.Client({
    connectionString: `postgres://postgres@127.0.0.1:${port}/postgres`,
  });
  await adminClient.connect();
  try {
    await adminClient.query(`CREATE DATABASE ${dbName}`);
  } finally {
    await adminClient.end();
  }
}

export async function startTestDatabase(): Promise<TestDatabaseHandle> {
  const envUrl = process.env.DATABASE_URL?.trim();
  if (envUrl) {
    return { connectionString: envUrl, stop: async () => {} };
  }

  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'greenspace-l1-pg-'));
  const logFile = path.join(dataDir, 'postgres.log');
  const port = await allocateFreePort();
  const dbName = 'greenspace_l1_test';

  try {
    execFileSync(
      'initdb',
      ['-D', dataDir, '-A', 'trust', '-U', 'postgres', '--no-locale', '-E', 'UTF8'],
      { stdio: 'pipe' },
    );
    execFileSync(
      'pg_ctl',
      ['-D', dataDir, '-l', logFile, '-o', `-F -p ${port} -k ${dataDir} -h 127.0.0.1`, '-w', 'start'],
      { stdio: 'pipe' },
    );
    await createDatabase(port, dbName);

    return {
      connectionString: `postgres://postgres@127.0.0.1:${port}/${dbName}`,
      stop: async () => stopCluster(dataDir),
    };
  } catch (error) {
    stopCluster(dataDir);
    throw error;
  }
}
