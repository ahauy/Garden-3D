import { randomUUID } from 'node:crypto';
import type { LocaleCode, UserRole } from '@greenspace/contracts';
import type { Logger } from 'pino';
import { ApiError } from '../../http/plugins/envelope.js';
import {
  type AccountErasureRepository,
  type DueErasureAccount,
  MAX_PURGE_BATCH_SIZE,
} from '../../infrastructure/db/repositories/account-erasure-repository.js';
import type { UserProfileRecord } from '../../infrastructure/db/repositories/auth-session-repository.js';

export const GRACE_WINDOW_DAYS = 14;
export const MAX_ERASURE_SLA_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_PURGE_BATCH_SIZE = 100;

export function computePurgeAfterAt(requestedAt: Date): Date {
  return new Date(requestedAt.getTime() + GRACE_WINDOW_DAYS * DAY_MS);
}

export function clampPurgeBatchSize(rawBatchSize?: number): number {
  const candidate = rawBatchSize ?? DEFAULT_PURGE_BATCH_SIZE;
  if (!Number.isFinite(candidate)) {
    return DEFAULT_PURGE_BATCH_SIZE;
  }
  return Math.max(1, Math.min(MAX_PURGE_BATCH_SIZE, Math.trunc(candidate)));
}

export interface CreateAccountErasureServiceOptions {
  readonly repository: AccountErasureRepository;
  readonly auditHmacSecret?: string | undefined;
  readonly logger?: Logger | undefined;
  readonly now?: (() => Date) | undefined;
}

export interface PurgeSummary {
  readonly purgedCount: number;
  readonly batchesProcessed: number;
}

export interface AccountErasureService {
  updateOwnProfile(params: {
    readonly userId: string;
    readonly displayName?: string | undefined;
    readonly locale?: LocaleCode | undefined;
  }): Promise<UserProfileRecord>;
  requestOwnErasure(params: {
    readonly userId: string;
    readonly actorRole: UserRole;
    readonly keepSessionTokenHash: string | null;
    readonly correlationId: string;
    readonly now?: Date | undefined;
  }): Promise<UserProfileRecord>;
  cancelOwnErasure(params: {
    readonly userId: string;
    readonly actorRole: UserRole;
    readonly correlationId: string;
    readonly now?: Date | undefined;
  }): Promise<UserProfileRecord>;
  purgeDueAccounts(params?: {
    readonly now?: Date | undefined;
    readonly batchSize?: number | undefined;
    readonly correlationId?: string | undefined;
  }): Promise<PurgeSummary>;
}

async function purgeBatch(params: {
  readonly repository: AccountErasureRepository;
  readonly accounts: readonly DueErasureAccount[];
  readonly now: Date;
  readonly auditHmacSecret?: string | undefined;
  readonly correlationId: string;
}): Promise<number> {
  let deletedCount = 0;
  for (const account of params.accounts) {
    const deleted = await params.repository.hardDeleteUserTx({
      account,
      now: params.now,
      auditHmacSecret: params.auditHmacSecret,
      correlationId: params.correlationId,
    });
    if (deleted) {
      deletedCount += 1;
    }
  }
  return deletedCount;
}

export function createAccountErasureService(
  options: CreateAccountErasureServiceOptions,
): AccountErasureService {
  const getNow = options.now ?? (() => new Date());

  return {
    async updateOwnProfile(params): Promise<UserProfileRecord> {
      const updated = await options.repository.updateProfile(params.userId, {
        displayName: params.displayName,
        locale: params.locale,
      });
      if (!updated) {
        throw new ApiError('ERR_AUTH_001', 'Authentication required.');
      }
      return updated;
    },

    async requestOwnErasure(params): Promise<UserProfileRecord> {
      const now = params.now ?? getNow();
      const purgeAfterAt = computePurgeAfterAt(now);
      const updated = await options.repository.requestErasureTx({
        userId: params.userId,
        actorRole: params.actorRole,
        keepSessionTokenHash: params.keepSessionTokenHash,
        now,
        purgeAfterAt,
        auditHmacSecret: options.auditHmacSecret,
        correlationId: params.correlationId,
      });
      if (!updated) {
        throw new ApiError(
          'ERR_AUTH_004',
          'Account is already pending erasure or unavailable for deletion request.',
        );
      }

      options.logger?.info(
        {
          event: 'account.erasure_requested',
          purge_after_at: purgeAfterAt.toISOString(),
          correlation_id: params.correlationId,
        },
        'Account entered 14-day pending erasure grace window',
      );
      return updated;
    },

    async cancelOwnErasure(params): Promise<UserProfileRecord> {
      const now = params.now ?? getNow();
      const updated = await options.repository.cancelErasureTx({
        userId: params.userId,
        actorRole: params.actorRole,
        now,
        auditHmacSecret: options.auditHmacSecret,
        correlationId: params.correlationId,
      });
      if (!updated) {
        throw new ApiError(
          'ERR_AUTH_004',
          'Account erasure grace window has expired or account is not pending erasure.',
        );
      }

      options.logger?.info(
        { event: 'account.erasure_cancelled', correlation_id: params.correlationId },
        'Account erasure cancelled and account restored',
      );
      return updated;
    },

    async purgeDueAccounts(params = {}): Promise<PurgeSummary> {
      const now = params.now ?? getNow();
      const effectiveBatchSize = clampPurgeBatchSize(params.batchSize);
      const correlationId = params.correlationId ?? `purge-${randomUUID()}`;
      let purgedCount = 0;
      let batchesProcessed = 0;

      while (true) {
        const dueAccounts = await options.repository.selectDueErasureAccounts(
          now,
          effectiveBatchSize,
        );
        if (dueAccounts.length === 0) {
          break;
        }
        batchesProcessed += 1;

        const batchPurged = await purgeBatch({
          repository: options.repository,
          accounts: dueAccounts,
          now,
          auditHmacSecret: options.auditHmacSecret,
          correlationId,
        });
        purgedCount += batchPurged;

        if (batchPurged === 0 || dueAccounts.length < effectiveBatchSize) {
          break;
        }
      }

      options.logger?.info(
        {
          event: 'account.erasure_purge_completed',
          purged_count: purgedCount,
          batches_processed: batchesProcessed,
          correlation_id: correlationId,
        },
        'Completed scheduled account erasure purge run',
      );

      return Object.freeze({ purgedCount, batchesProcessed });
    },
  };
}
