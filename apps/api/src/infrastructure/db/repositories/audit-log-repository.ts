import type { DatabaseClient } from '../client.js';
import { auditLogs } from '../schema/audit-logs.js';

export type AuditActorRole = 'player' | 'admin' | 'system_cli';

export interface AuditLogEntryInput {
  readonly actorRef: string;
  readonly actorRole: AuditActorRole;
  readonly entityType: string;
  readonly entityRef: string;
  readonly action: string;
  readonly maskedDiff: Readonly<Record<string, unknown>>;
  readonly correlationId: string;
}

export interface AuditLogRepository {
  append(entry: AuditLogEntryInput): Promise<void>;
}

export function createDrizzleAuditLogRepository(db: DatabaseClient): AuditLogRepository {
  return {
    async append(entry: AuditLogEntryInput): Promise<void> {
      await db.insert(auditLogs).values({
        actorRef: entry.actorRef,
        actorRole: entry.actorRole,
        entityType: entry.entityType,
        entityRef: entry.entityRef,
        action: entry.action,
        maskedDiff: { ...entry.maskedDiff },
        correlationId: entry.correlationId,
      });
    },
  };
}
