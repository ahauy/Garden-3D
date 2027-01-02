import type { LocaleCode, UserRole } from '@greenspace/contracts';
import { and, asc, eq, isNull, lte, ne, or, gt } from 'drizzle-orm';
import { createAuditPseudonym } from '../../audit/hmac.js';
import type { DatabaseClient } from '../client.js';
import { auditLogs } from '../schema/audit-logs.js';
import { authSessions, authVerificationTokens, users } from '../schema/core.js';
import type { UserProfileRecord } from './auth-session-repository.js';

export const MAX_PURGE_BATCH_SIZE = 500;

export interface ProfilePatchInput {
  readonly displayName?: string | undefined;
  readonly locale?: LocaleCode | undefined;
}

export interface RequestErasureTxInput {
  readonly userId: string;
  readonly actorRole: UserRole;
  readonly keepSessionTokenHash: string | null;
  readonly now: Date;
  readonly purgeAfterAt: Date;
  readonly auditHmacSecret?: string | undefined;
  readonly correlationId: string;
}

export interface CancelErasureTxInput {
  readonly userId: string;
  readonly actorRole: UserRole;
  readonly now: Date;
  readonly auditHmacSecret?: string | undefined;
  readonly correlationId: string;
}

export interface DueErasureAccount {
  readonly id: string;
  readonly email: string;
  readonly deletionRequestedAt: Date | null;
  readonly purgeAfterAt: Date | null;
}

export interface HardDeleteUserTxInput {
  readonly account: DueErasureAccount;
  readonly now: Date;
  readonly auditHmacSecret?: string | undefined;
  readonly correlationId: string;
}

export interface AccountErasureRepository {
  updateProfile(userId: string, patch: ProfilePatchInput): Promise<UserProfileRecord | null>;
  requestErasureTx(input: RequestErasureTxInput): Promise<UserProfileRecord | null>;
  cancelErasureTx(input: CancelErasureTxInput): Promise<UserProfileRecord | null>;
  selectDueErasureAccounts(now: Date, limit: number): Promise<readonly DueErasureAccount[]>;
  hardDeleteUserTx(input: HardDeleteUserTxInput): Promise<boolean>;
}

function toUserProfileRecord(row: typeof users.$inferSelect): UserProfileRecord {
  return Object.freeze({
    id: row.id,
    email: row.email,
    displayName: row.displayName,
    role: row.role,
    locale: row.locale,
    ageGateMode: row.ageGateMode,
    guardianConsentAt: row.guardianConsentAt,
    status: row.status,
    deletionRequestedAt: row.deletionRequestedAt,
    purgeAfterAt: row.purgeAfterAt,
    createdAt: row.createdAt,
  });
}

export function createDrizzleAccountErasureRepository(
  db: DatabaseClient,
): AccountErasureRepository {
  return {
    async updateProfile(
      userId: string,
      patch: ProfilePatchInput,
    ): Promise<UserProfileRecord | null> {
      const values: { displayName?: string; locale?: LocaleCode } = {};
      if (patch.displayName !== undefined) {
        values.displayName = patch.displayName;
      }
      if (patch.locale !== undefined) {
        values.locale = patch.locale;
      }
      if (Object.keys(values).length === 0) {
        return null;
      }

      const rows = await db
        .update(users)
        .set(values)
        .where(and(eq(users.id, userId), eq(users.status, 'active')))
        .returning();

      const row = rows[0];
      return row ? toUserProfileRecord(row) : null;
    },

    async requestErasureTx(input: RequestErasureTxInput): Promise<UserProfileRecord | null> {
      return db.transaction(async (tx) => {
        const updatedRows = await tx
          .update(users)
          .set({
            status: 'pending_erasure',
            deletionRequestedAt: input.now,
            purgeAfterAt: input.purgeAfterAt,
          })
          .where(and(eq(users.id, input.userId), eq(users.status, 'active')))
          .returning();

        const updated = updatedRows[0];
        if (!updated) {
          return null;
        }

        if (input.keepSessionTokenHash) {
          await tx
            .delete(authSessions)
            .where(
              and(
                eq(authSessions.userId, input.userId),
                ne(authSessions.sessionTokenHash, input.keepSessionTokenHash),
              ),
            );
        } else {
          await tx.delete(authSessions).where(eq(authSessions.userId, input.userId));
        }

        const pseudonym = createAuditPseudonym(input.userId, input.auditHmacSecret);
        await tx.insert(auditLogs).values({
          actorRef: pseudonym,
          actorRole: input.actorRole,
          entityType: 'User',
          entityRef: pseudonym,
          action: 'AccountErasureRequested',
          maskedDiff: {
            deletion_requested_at: input.now.toISOString(),
            purge_after_at: input.purgeAfterAt.toISOString(),
          },
          correlationId: input.correlationId,
        });

        return toUserProfileRecord(updated);
      });
    },

    async cancelErasureTx(input: CancelErasureTxInput): Promise<UserProfileRecord | null> {
      return db.transaction(async (tx) => {
        const updatedRows = await tx
          .update(users)
          .set({
            status: 'active',
            deletionRequestedAt: null,
            purgeAfterAt: null,
          })
          .where(
            and(
              eq(users.id, input.userId),
              eq(users.status, 'pending_erasure'),
              or(isNull(users.purgeAfterAt), gt(users.purgeAfterAt, input.now)),
            ),
          )
          .returning();

        const updated = updatedRows[0];
        if (!updated) {
          return null;
        }

        const pseudonym = createAuditPseudonym(input.userId, input.auditHmacSecret);
        await tx.insert(auditLogs).values({
          actorRef: pseudonym,
          actorRole: input.actorRole,
          entityType: 'User',
          entityRef: pseudonym,
          action: 'AccountErasureCancelled',
          maskedDiff: {
            cancelled_at: input.now.toISOString(),
          },
          correlationId: input.correlationId,
        });

        return toUserProfileRecord(updated);
      });
    },

    async selectDueErasureAccounts(
      now: Date,
      limit: number,
    ): Promise<readonly DueErasureAccount[]> {
      const safeLimit = Math.max(1, Math.min(MAX_PURGE_BATCH_SIZE, Math.trunc(limit)));
      const rows = await db
        .select({
          id: users.id,
          email: users.email,
          deletionRequestedAt: users.deletionRequestedAt,
          purgeAfterAt: users.purgeAfterAt,
        })
        .from(users)
        .where(and(eq(users.status, 'pending_erasure'), lte(users.purgeAfterAt, now)))
        .orderBy(asc(users.purgeAfterAt))
        .limit(safeLimit);

      return rows.map((row) => Object.freeze({ ...row }));
    },

    async hardDeleteUserTx(input: HardDeleteUserTxInput): Promise<boolean> {
      return db.transaction(async (tx) => {
        const deleted = await tx
          .delete(users)
          .where(
            and(
              eq(users.id, input.account.id),
              eq(users.status, 'pending_erasure'),
              lte(users.purgeAfterAt, input.now),
            ),
          )
          .returning({ id: users.id });

        if (deleted.length === 0) {
          return false;
        }

        await tx
          .delete(authVerificationTokens)
          .where(eq(authVerificationTokens.identifier, input.account.email.toLowerCase()));

        const entityPseudonym = createAuditPseudonym(input.account.id, input.auditHmacSecret);
        await tx.insert(auditLogs).values({
          actorRef: 'system:purge-job',
          actorRole: 'system_cli',
          entityType: 'User',
          entityRef: entityPseudonym,
          action: 'AccountErasurePurged',
          maskedDiff: {
            deletion_requested_at: input.account.deletionRequestedAt?.toISOString() ?? null,
            purge_after_at: input.account.purgeAfterAt?.toISOString() ?? null,
            purged_at: input.now.toISOString(),
          },
          correlationId: input.correlationId,
        });

        return true;
      });
    },
  };
}
