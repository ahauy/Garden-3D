import { pathToFileURL } from 'node:url';
import pg from 'pg';
import { createAccountErasureService } from '../domain/auth/account-erasure-service.js';
import { createDatabaseClient } from '../infrastructure/db/client.js';
import { createDrizzleAccountErasureRepository } from '../infrastructure/db/repositories/account-erasure-repository.js';
import { createApiLogger } from '../infrastructure/logging/logger.js';

export async function runScheduledErasurePurge(options: {
  readonly connectionString?: string | undefined;
  readonly auditHmacSecret?: string | undefined;
  readonly now?: Date | undefined;
  readonly batchSize?: number | undefined;
} = {}): Promise<{ readonly purgedCount: number; readonly batchesProcessed: number }> {
  const connectionString = options.connectionString ?? process.env['DATABASE_URL']?.trim();
  if (!connectionString) {
    throw new Error('DATABASE_URL is required to run the scheduled erasure purge job.');
  }

  const logger = createApiLogger();
  const pool = new pg.Pool({ connectionString, max: 2, connectionTimeoutMillis: 3_000 });
  try {
    const db = createDatabaseClient(pool);
    const repository = createDrizzleAccountErasureRepository(db);
    const service = createAccountErasureService({
      repository,
      auditHmacSecret: options.auditHmacSecret ?? process.env['AUDIT_HMAC_SECRET'],
      logger,
    });
    return await service.purgeDueAccounts({
      now: options.now,
      batchSize: options.batchSize,
    });
  } finally {
    await pool.end();
  }
}

const isMainModule =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  runScheduledErasurePurge()
    .then((summary) => {
      process.stdout.write(
        `${JSON.stringify({ status: 'ok', purged_count: summary.purgedCount, batches_processed: summary.batchesProcessed })}\n`,
      );
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : 'Purge job failed';
      process.stderr.write(`${JSON.stringify({ status: 'error', message })}\n`);
      process.exitCode = 1;
    });
}
