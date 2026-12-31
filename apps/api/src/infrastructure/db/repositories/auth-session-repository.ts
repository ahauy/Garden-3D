import { and, eq, gt } from 'drizzle-orm';
import type { DatabaseClient } from '../client.js';
import { authSessions, users } from '../schema/core.js';

export interface AuthenticatedUser {
  readonly id: string;
  readonly role: 'player' | 'admin';
  readonly status: 'active' | 'pending_erasure';
  readonly locale: 'vi-VN' | 'en-US';
}

export interface AuthSessionRepository {
  findActiveUserByTokenHash(tokenHash: string, now?: Date): Promise<AuthenticatedUser | null>;
}

export function createDrizzleAuthSessionRepository(db: DatabaseClient): AuthSessionRepository {
  return {
    async findActiveUserByTokenHash(
      tokenHash: string,
      now: Date = new Date(),
    ): Promise<AuthenticatedUser | null> {
      if (tokenHash.trim().length === 0) {
        return null;
      }

      const rows = await db
        .select({
          id: users.id,
          role: users.role,
          status: users.status,
          locale: users.locale,
        })
        .from(authSessions)
        .innerJoin(users, eq(authSessions.userId, users.id))
        .where(and(eq(authSessions.sessionTokenHash, tokenHash), gt(authSessions.expiresAt, now)))
        .limit(1);

      const row = rows[0];
      if (!row) {
        return null;
      }

      return Object.freeze({
        id: row.id,
        role: row.role,
        status: row.status,
        locale: row.locale,
      });
    },
  };
}
