import type {
  Adapter,
  AdapterAccount,
  AdapterSession,
  AdapterUser,
  VerificationToken,
} from '@auth/core/adapters';
import { type AgeGateMode, DisplayNameSchema, type LocaleCode } from '@greenspace/contracts';
import { and, eq } from 'drizzle-orm';
import type { Logger } from 'pino';
import { validateNewUserConsent } from '../../domain/auth/parental-consent.js';
import { hashSessionToken } from '../../http/plugins/auth-guard.js';
import type { DatabaseClient } from '../db/client.js';
import {
  authAccounts,
  authSessions,
  authVerificationTokens,
  users,
} from '../db/schema/core.js';
import { maskEmail } from '../logging/logger.js';

export interface GreenSpaceAdapterUser extends AdapterUser {
  readonly displayName: string;
  readonly role: 'player' | 'admin';
  readonly locale: LocaleCode;
  readonly ageGateMode: AgeGateMode;
  readonly guardianConsentAt: Date | null;
  readonly status: 'active' | 'pending_erasure';
}

export interface CreateUserWithConsentInput {
  readonly email: string;
  readonly displayName?: string | null | undefined;
  readonly locale?: LocaleCode | undefined;
  readonly ageGateMode?: AgeGateMode | null | undefined;
  readonly guardianConsentAccepted?: boolean | undefined;
}

export interface VerificationTokenWithConsent extends VerificationToken {
  readonly ageGateMode?: AgeGateMode | null | undefined;
  readonly guardianConsentAccepted?: boolean | undefined;
  readonly displayName?: string | null | undefined;
  readonly locale?: LocaleCode | undefined;
}

export interface ConsumedVerificationToken {
  readonly identifier: string;
  readonly expires: Date;
  readonly ageGateMode: AgeGateMode | null;
  readonly guardianConsentAccepted: boolean;
  readonly displayName: string | null;
  readonly locale: LocaleCode;
}

export interface GreenSpaceAuthAdapter extends Adapter {
  createUserWithConsent(input: CreateUserWithConsentInput): Promise<GreenSpaceAdapterUser>;
  getUserByEmailRecord(email: string): Promise<GreenSpaceAdapterUser | null>;
  createVerificationTokenWithConsent(
    token: VerificationTokenWithConsent,
  ): Promise<VerificationToken>;
  useVerificationTokenWithConsent(params: {
    identifier: string;
    token: string;
  }): Promise<ConsumedVerificationToken | null>;
  revokeVerificationToken(params: { identifier: string; token: string }): Promise<void>;
  deleteSessionByRawToken(rawToken: string): Promise<boolean>;
}

export interface CreateDrizzleAuthAdapterOptions {
  readonly db: DatabaseClient;
  readonly logger?: Logger | undefined;
  readonly now?: (() => Date) | undefined;
}

function toAdapterUser(row: typeof users.$inferSelect): GreenSpaceAdapterUser {
  return {
    id: row.id,
    email: row.email,
    emailVerified: row.createdAt,
    name: row.displayName,
    displayName: row.displayName,
    role: row.role,
    locale: row.locale,
    ageGateMode: row.ageGateMode,
    guardianConsentAt: row.guardianConsentAt,
    status: row.status,
  };
}

export function createDrizzleAuthAdapter(
  options: CreateDrizzleAuthAdapterOptions,
): GreenSpaceAuthAdapter {
  const { db, logger } = options;
  const getNow = options.now ?? (() => new Date());

  async function createUserWithConsent(
    input: CreateUserWithConsentInput,
  ): Promise<GreenSpaceAdapterUser> {
    const validated = validateNewUserConsent(input, getNow());
    const [inserted] = await db
      .insert(users)
      .values({
        email: validated.email,
        displayName: validated.displayName,
        locale: validated.locale,
        ageGateMode: validated.ageGateMode,
        guardianConsentAt: validated.guardianConsentAt,
      })
      .returning();

    if (!inserted) {
      throw new Error('Failed to persist user row.');
    }

    logger?.info(
      {
        event: 'auth.user_created',
        email: maskEmail(inserted.email),
        age_gate_mode: inserted.ageGateMode,
      },
      'Created user via Auth.js Drizzle adapter',
    );

    return toAdapterUser(inserted);
  }

  async function getUserByEmailRecord(email: string): Promise<GreenSpaceAdapterUser | null> {
    const normalized = email.trim().toLowerCase();
    if (normalized.length === 0) {
      return null;
    }
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.email, normalized))
      .limit(1);
    const row = rows[0];
    return row ? toAdapterUser(row) : null;
  }

  async function createVerificationTokenWithConsent(
    input: VerificationTokenWithConsent,
  ): Promise<VerificationToken> {
    const normalizedEmail = input.identifier.trim().toLowerCase();
    const tokenHash = hashSessionToken(input.token);

    await db.insert(authVerificationTokens).values({
      identifier: normalizedEmail,
      tokenHash,
      expiresAt: input.expires,
      ageGateMode: input.ageGateMode ?? null,
      guardianConsentAccepted: input.guardianConsentAccepted === true,
      displayName: input.displayName ?? null,
      locale: input.locale ?? 'vi-VN',
    });

    logger?.info(
      { event: 'auth.verification_token_created', email: maskEmail(normalizedEmail) },
      'Issued verification token',
    );

    return {
      identifier: normalizedEmail,
      token: tokenHash,
      expires: input.expires,
    };
  }

  async function useVerificationTokenWithConsent(params: {
    identifier: string;
    token: string;
  }): Promise<ConsumedVerificationToken | null> {
    const normalizedEmail = params.identifier.trim().toLowerCase();
    const tokenHash = hashSessionToken(params.token);

    const rows = await db
      .delete(authVerificationTokens)
      .where(
        and(
          eq(authVerificationTokens.identifier, normalizedEmail),
          eq(authVerificationTokens.tokenHash, tokenHash),
        ),
      )
      .returning();

    const row = rows[0];
    if (!row) {
      return null;
    }

    return Object.freeze({
      identifier: row.identifier,
      expires: row.expiresAt,
      ageGateMode: row.ageGateMode,
      guardianConsentAccepted: row.guardianConsentAccepted,
      displayName: row.displayName,
      locale: row.locale,
    });
  }

  async function revokeVerificationToken(params: {
    identifier: string;
    token: string;
  }): Promise<void> {
    const normalizedEmail = params.identifier.trim().toLowerCase();
    const tokenHash = hashSessionToken(params.token);
    await db
      .delete(authVerificationTokens)
      .where(
        and(
          eq(authVerificationTokens.identifier, normalizedEmail),
          eq(authVerificationTokens.tokenHash, tokenHash),
        ),
      );
  }

  async function deleteSessionByRawToken(rawToken: string): Promise<boolean> {
    if (rawToken.trim().length === 0) {
      return false;
    }
    const tokenHash = hashSessionToken(rawToken);
    const deleted = await db
      .delete(authSessions)
      .where(eq(authSessions.sessionTokenHash, tokenHash))
      .returning({ userId: authSessions.userId });

    logger?.info(
      { event: 'auth.session_revoked', revoked: deleted.length > 0 },
      'Processed session sign-out revocation',
    );
    return deleted.length > 0;
  }

  return {
    createUserWithConsent,
    getUserByEmailRecord,
    createVerificationTokenWithConsent,
    useVerificationTokenWithConsent,
    revokeVerificationToken,
    deleteSessionByRawToken,

    async createUser(user: AdapterUser): Promise<AdapterUser> {
      const candidate = user as Partial<GreenSpaceAdapterUser> & {
        readonly guardianConsentAccepted?: boolean;
      };
      return createUserWithConsent({
        email: user.email,
        displayName: candidate.displayName ?? user.name,
        locale: candidate.locale,
        ageGateMode: candidate.ageGateMode,
        guardianConsentAccepted:
          candidate.guardianConsentAccepted ?? candidate.guardianConsentAt instanceof Date,
      });
    },

    async getUser(id: string): Promise<AdapterUser | null> {
      const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
      const row = rows[0];
      return row ? toAdapterUser(row) : null;
    },

    async getUserByEmail(email: string): Promise<AdapterUser | null> {
      return getUserByEmailRecord(email);
    },

    async getUserByAccount(providerAccount: {
      provider: string;
      providerAccountId: string;
    }): Promise<AdapterUser | null> {
      const rows = await db
        .select({ user: users })
        .from(authAccounts)
        .innerJoin(users, eq(authAccounts.userId, users.id))
        .where(
          and(
            eq(authAccounts.provider, providerAccount.provider),
            eq(authAccounts.providerAccountId, providerAccount.providerAccountId),
          ),
        )
        .limit(1);
      const row = rows[0];
      return row ? toAdapterUser(row.user) : null;
    },

    async updateUser(user: Partial<AdapterUser> & Pick<AdapterUser, 'id'>): Promise<AdapterUser> {
      const existing = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
      const current = existing[0];
      if (!current) {
        throw new Error('User not found.');
      }
      const parsedName =
        typeof user.name === 'string' ? DisplayNameSchema.safeParse(user.name) : null;
      const nextDisplayName = parsedName?.success ? parsedName.data : current.displayName;
      const [updated] = await db
        .update(users)
        .set({ displayName: nextDisplayName })
        .where(eq(users.id, user.id))
        .returning();
      return toAdapterUser(updated ?? current);
    },

    async deleteUser(userId: string): Promise<void> {
      await db.delete(users).where(eq(users.id, userId));
    },

    async linkAccount(account: AdapterAccount): Promise<AdapterAccount> {
      await db
        .insert(authAccounts)
        .values({
          userId: account.userId,
          provider: account.provider,
          providerAccountId: account.providerAccountId,
          type: account.type,
        })
        .onConflictDoNothing();

      logger?.info(
        { event: 'auth.account_linked', provider: account.provider },
        'Linked OAuth provider account',
      );
      return account;
    },

    async unlinkAccount(providerAccount: {
      provider: string;
      providerAccountId: string;
    }): Promise<void> {
      await db
        .delete(authAccounts)
        .where(
          and(
            eq(authAccounts.provider, providerAccount.provider),
            eq(authAccounts.providerAccountId, providerAccount.providerAccountId),
          ),
        );
    },

    async createSession(session: {
      sessionToken: string;
      userId: string;
      expires: Date;
    }): Promise<AdapterSession> {
      const tokenHash = hashSessionToken(session.sessionToken);
      await db.insert(authSessions).values({
        userId: session.userId,
        sessionTokenHash: tokenHash,
        expiresAt: session.expires,
      });
      return {
        sessionToken: session.sessionToken,
        userId: session.userId,
        expires: session.expires,
      };
    },

    async getSessionAndUser(
      sessionToken: string,
    ): Promise<{ session: AdapterSession; user: AdapterUser } | null> {
      const tokenHash = hashSessionToken(sessionToken);
      const rows = await db
        .select({ session: authSessions, user: users })
        .from(authSessions)
        .innerJoin(users, eq(authSessions.userId, users.id))
        .where(eq(authSessions.sessionTokenHash, tokenHash))
        .limit(1);
      const row = rows[0];
      if (!row || row.session.expiresAt <= getNow()) {
        return null;
      }
      return {
        session: {
          sessionToken,
          userId: row.session.userId,
          expires: row.session.expiresAt,
        },
        user: toAdapterUser(row.user),
      };
    },

    async updateSession(
      session: Partial<AdapterSession> & Pick<AdapterSession, 'sessionToken'>,
    ): Promise<AdapterSession | null> {
      if (!session.expires) {
        return null;
      }
      const tokenHash = hashSessionToken(session.sessionToken);
      const rows = await db
        .update(authSessions)
        .set({ expiresAt: session.expires })
        .where(eq(authSessions.sessionTokenHash, tokenHash))
        .returning();
      const row = rows[0];
      if (!row) {
        return null;
      }
      return {
        sessionToken: session.sessionToken,
        userId: row.userId,
        expires: row.expiresAt,
      };
    },

    async deleteSession(sessionToken: string): Promise<void> {
      await deleteSessionByRawToken(sessionToken);
    },

    async createVerificationToken(token: VerificationToken): Promise<VerificationToken> {
      return createVerificationTokenWithConsent(token);
    },

    async useVerificationToken(params: {
      identifier: string;
      token: string;
    }): Promise<VerificationToken | null> {
      const consumed = await useVerificationTokenWithConsent(params);
      if (!consumed) {
        return null;
      }
      return {
        identifier: consumed.identifier,
        token: params.token,
        expires: consumed.expires,
      };
    },
  };
}
