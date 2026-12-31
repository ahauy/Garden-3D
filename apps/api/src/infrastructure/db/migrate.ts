import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import type pg from 'pg';
import { createDatabaseClient } from './client.js';

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_MIGRATIONS_FOLDER = path.resolve(CURRENT_DIR, '../../../drizzle');

export async function runMigrations(
  pool: pg.Pool,
  migrationsFolder: string = DEFAULT_MIGRATIONS_FOLDER,
): Promise<void> {
  const db = createDatabaseClient(pool);
  await migrate(db, { migrationsFolder });
}
