import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type pg from 'pg';
import * as schema from './schema/index.js';

export type DatabaseClient = NodePgDatabase<typeof schema>;

export function createDatabaseClient(pool: pg.Pool): DatabaseClient {
  return drizzle(pool, { schema });
}
