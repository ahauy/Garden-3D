import {
  isProtectedPageRoute,
  UpdateMeRequestSchema,
} from '@greenspace/contracts';
import { describe, expect, it, vi } from 'vitest';
import {
  computePurgeAfterAt,
  createAccountErasureService,
  GRACE_WINDOW_DAYS,
} from '../../src/domain/auth/account-erasure-service.js';
import { ApiError } from '../../src/http/plugins/envelope.js';
import type { AccountErasureRepository } from '../../src/infrastructure/db/repositories/account-erasure-repository.js';

describe('US-AUTH-02 contracts & grace window domain rules', () => {
  it('validates UpdateMeRequestSchema strictly and rejects graphics_quality or empty payload', () => {
    expect(UpdateMeRequestSchema.safeParse({ display_name: 'Minh An' }).success).toBe(true);
    expect(UpdateMeRequestSchema.safeParse({ locale: 'en-US' }).success).toBe(true);
    expect(UpdateMeRequestSchema.safeParse({}).success).toBe(false);
    expect(
      UpdateMeRequestSchema.safeParse({ display_name: 'Minh An', graphics_quality: 'high' }).success,
    ).toBe(false);
    expect(UpdateMeRequestSchema.safeParse({ display_name: 'bad@email.test' }).success).toBe(false);
    expect(isProtectedPageRoute('/account/recovery')).toBe(true);
  });

  it('computes purge_after_at exactly 14 calendar days after request timestamp', () => {
    const start = new Date('2027-01-02T12:00:00.000Z');
    const purgeAt = computePurgeAfterAt(start);
    expect(GRACE_WINDOW_DAYS).toBe(14);
    expect(purgeAt.toISOString()).toBe('2027-01-16T12:00:00.000Z');
  });

  it('rejects post-deadline cancelErasure with 403 ERR_AUTH_004', async () => {
    const repo: AccountErasureRepository = {
      updateProfile: vi.fn(),
      requestErasureTx: vi.fn(),
      cancelErasureTx: vi.fn().mockResolvedValue(null),
      selectDueErasureAccounts: vi.fn().mockResolvedValue([]),
      hardDeleteUserTx: vi.fn(),
    };

    const service = createAccountErasureService({
      repository: repo,
      auditHmacSecret: 'synthetic-unit-secret-123456',
    });

    let caught: unknown;
    try {
      await service.cancelOwnErasure({
        userId: '01941234-5678-7abc-8def-0123456789ab',
        actorRole: 'player',
        correlationId: 'req-cancel-expired',
        now: new Date('2027-02-01T00:00:00.000Z'),
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).code).toBe('ERR_AUTH_004');
    expect((caught as ApiError).statusCode).toBe(403);
  });

  it('loops batches idempotently in purgeDueAccounts until no due accounts remain', async () => {
    const selectDue = vi
      .fn()
      .mockResolvedValueOnce([
        {
          id: 'u-1',
          email: 'a@greenspace.test',
          deletionRequestedAt: new Date('2027-01-01T00:00:00.000Z'),
          purgeAfterAt: new Date('2027-01-15T00:00:00.000Z'),
        },
        {
          id: 'u-2',
          email: 'b@greenspace.test',
          deletionRequestedAt: new Date('2027-01-01T00:00:00.000Z'),
          purgeAfterAt: new Date('2027-01-15T00:00:00.000Z'),
        },
      ])
      .mockResolvedValueOnce([]);
    const hardDelete = vi.fn().mockResolvedValue(true);

    const service = createAccountErasureService({
      repository: {
        updateProfile: vi.fn(),
        requestErasureTx: vi.fn(),
        cancelErasureTx: vi.fn(),
        selectDueErasureAccounts: selectDue,
        hardDeleteUserTx: hardDelete,
      },
      auditHmacSecret: 'synthetic-unit-secret-123456',
    });

    const summary = await service.purgeDueAccounts({
      now: new Date('2027-01-20T00:00:00.000Z'),
      batchSize: 2,
      correlationId: 'purge-run-01',
    });

    expect(summary.purgedCount).toBe(2);
    expect(hardDelete).toHaveBeenCalledTimes(2);
    expect(selectDue).toHaveBeenCalledTimes(2);
  });
});
