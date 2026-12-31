import { index, jsonb, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { auditActorRoleEnum } from './enums';

/**
 * FK-free immutable audit trail (`BR-GLOBAL-010`, `ADR-003`).
 * Holds zero foreign key to `users.id`; stores write-time HMAC-SHA256 pseudonyms
 * so `REVOKE UPDATE, DELETE, TRUNCATE` and physical `DELETE FROM users` never deadlock.
 */
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorRef: text('actor_ref').notNull(),
    actorRole: auditActorRoleEnum('actor_role').notNull(),
    entityType: varchar('entity_type', { length: 64 }).notNull(),
    entityRef: text('entity_ref').notNull(),
    action: varchar('action', { length: 128 }).notNull(),
    maskedDiff: jsonb('masked_diff').notNull(),
    correlationId: varchar('correlation_id', { length: 128 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('audit_logs_created_at_idx').on(table.createdAt),
    index('audit_logs_correlation_id_idx').on(table.correlationId),
  ],
);
