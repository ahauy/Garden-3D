import type { AgeGateMode, LocaleCode, UserRole, UserStatus } from '@greenspace/contracts';
import { and, eq, gt } from 'drizzle-orm';
import type { DatabaseClient } from '../client.js';
import { authSessions, users } from '../schema/core.js';

export interface AuthenticatedUser {
  readonly id: string;
  readonly role: UserRole;
  readonly status: UserStatus;
  readonly locale: LocaleCode;
}

export interface UserProfileRecord {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly role: UserRole;
  readonly locale: LocaleCode;
  readonly ageGateMode: AgeGateMode;
  readonly guardianConsentAt: Date | null;
  readonly status: UserStatus;
  readonly deletionRequestedAt: Date | null;
  readonly purgeAfterAt: Date | null;
  readonly createdAt: Date;
}

export interface AuthSessionRepository {
  findActiveUserByTokenHash(tokenHash: string, now?: Date): Promise<AuthenticatedUser | null>;
  findUserProfileById?(userId: string): Promise<UserProfileRecord | null>;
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

    async findUserProfileById(userId: string): Promise<UserProfileRecord | null> {
      if (userId.trim().length === 0) {
        return null;
      }

      const rows = await db
        .select({
          id: users.id,
          email: users.email,
          displayName: users.displayName,
          role: users.role,
          locale: users.locale,
          ageGateMode: users.ageGateMode,
          guardianConsentAt: users.guardianConsentAt,
          status: users.status,
          deletionRequestedAt: users.deletionRequestedAt,
          purgeAfterAt: users.purgeAfterAt,
          createdAt: users.createdAt,
        })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      const row = rows[0];
      if (!row) {
        return null;
      }

      return Object.freeze({ ...row });
    },
  };
}
