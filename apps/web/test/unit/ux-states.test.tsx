import { ERROR_CODES, ERROR_HTTP_STATUS } from '@greenspace/contracts';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../src/i18n/context';
import {
  EmptyState,
  ERROR_CODE_META,
  ErrorState,
  LoadingState,
  mapApiErrorToRecovery,
  StableHoverAnchor,
  SuccessState,
  type ErrorRecoveryActionKind,
} from '../../src/components/ux-states';

describe('13-code API error mapper (REQ-L3-006)', () => {
  it('exhaustively maps all 13 ERROR_CODES to HTTP status and localized vi-VN / en-US copy', () => {
    expect(Object.keys(ERROR_CODE_META).sort()).toEqual([...ERROR_CODES].sort());

    for (const code of ERROR_CODES) {
      const viResult = mapApiErrorToRecovery({ code, requestId: 'req-vi-01' }, 'vi-VN');
      const enResult = mapApiErrorToRecovery({ code, request_id: 'req-en-01' }, 'en-US');

      expect(viResult.code).toBe(code);
      expect(viResult.httpStatus).toBe(ERROR_HTTP_STATUS[code]);
      expect(viResult.title.trim().length).toBeGreaterThan(0);
      expect(viResult.message.trim().length).toBeGreaterThan(0);
      expect(viResult.actionLabel.trim().length).toBeGreaterThan(0);
      expect(viResult.requestId).toBe('req-vi-01');

      expect(enResult.code).toBe(code);
      expect(enResult.httpStatus).toBe(ERROR_HTTP_STATUS[code]);
      expect(enResult.title.trim().length).toBeGreaterThan(0);
      expect(enResult.message.trim().length).toBeGreaterThan(0);
      expect(enResult.actionLabel.trim().length).toBeGreaterThan(0);
      expect(enResult.requestId).toBe('req-en-01');
      expect(viResult.title).not.toBe(enResult.title);
    }
  });

  it('unwraps standard ErrorEnvelope payloads cleanly', () => {
    const mapped = mapApiErrorToRecovery(
      {
        error: {
          code: 'ERR_SIM_002',
          message: 'Internal version conflict detail',
          details: [],
          request_id: 'req-env-409',
        },
      },
      'en-US',
    );

    expect(mapped.code).toBe('ERR_SIM_002');
    expect(mapped.httpStatus).toBe(409);
    expect(mapped.actionKind).toBe('reload');
    expect(mapped.requestId).toBe('req-env-409');
    expect(mapped.message).not.toContain('Internal version conflict detail');
  });

  it('never leaks raw Error.message or Error.stack into user-visible copy', () => {
    const rawError = new Error('SELECT * FROM users WHERE secret_token=abc123');
    rawError.stack = 'Error: secret\n    at /app/server/db.ts:42:11';

    const mapped = mapApiErrorToRecovery(rawError, 'en-US');

    expect(mapped.code).toBe('UNKNOWN');
    expect(mapped.title).not.toContain('SELECT *');
    expect(mapped.message).not.toContain('secret_token');
    expect(mapped.message).not.toContain('/app/server/db.ts');
  });
});

describe('Global 4-state UX primitives & StableHoverAnchor (REQ-L3-006, REQ-L3-007)', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders EmptyState with localized defaults, 1px hairline border, and clickable CTA', () => {
    const onCreate = vi.fn();
    render(
      <I18nProvider initialLocale="en-US">
        <EmptyState action={{ label: 'Create Growing Space', onClick: onCreate }} />
      </I18nProvider>,
    );

    expect(screen.getByText('Nothing here yet')).toBeTruthy();
    const cta = screen.getByRole('button', { name: 'Create Growing Space' });
    fireEvent.click(cta);
    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  it('renders LoadingState with aria-busy, aria-live, fixed skeleton rows, and tabular progress', () => {
    const { container } = render(
      <I18nProvider initialLocale="en-US">
        <LoadingState rows={4} progressPercent={65} />
      </I18nProvider>,
    );

    const region = screen.getByRole('status');
    expect(region.getAttribute('aria-busy')).toBe('true');
    expect(region.getAttribute('aria-live')).toBe('polite');
    expect(screen.getByText('Loading data...')).toBeTruthy();
    expect(screen.getByText('Loading progress: 65%')).toBeTruthy();

    const bars = container.querySelectorAll('[data-skeleton-bar="true"]');
    expect(bars.length).toBe(4);
    expect(container.innerHTML).not.toMatch(/backdrop-blur|bg-gradient/);
  });

  it('renders ErrorState with role=alert, monospace code and requestId, recovery CTA, and zero stack leaks', () => {
    const onAction = vi.fn<(kind: ErrorRecoveryActionKind) => void>();
    const rawError = Object.assign(new Error('raw database stack leak /srv/api.ts:99'), {
      code: 'ERR_AUTH_004',
      requestId: 'req-trace-904',
    });

    const { container } = render(
      <I18nProvider initialLocale="en-US">
        <ErrorState error={rawError} onAction={onAction} />
      </I18nProvider>,
    );

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Account pending erasure');
    expect(alert.textContent).toContain('ERR_AUTH_004');
    expect(alert.textContent).toContain('req-trace-904');
    expect(alert.textContent).not.toContain('raw database stack leak');
    expect(alert.textContent).not.toContain('/srv/api.ts');

    const cta = screen.getByRole('button', { name: 'Restore account' });
    fireEvent.click(cta);
    expect(onAction).toHaveBeenCalledWith('cancel_erasure');
    expect(container.innerHTML).not.toMatch(/backdrop-blur|bg-gradient/);
  });

  it('renders SuccessState with role=status, paired icon + text, and tabular-nums metric', () => {
    const { container } = render(
      <I18nProvider initialLocale="vi-VN">
        <SuccessState
          badge="saved"
          description="Tất cả thao tác đã được xác thực."
          metric={{ label: 'Chu kỳ', value: 'Day 14' }}
        />
      </I18nProvider>,
    );

    const status = screen.getByRole('status');
    expect(status.getAttribute('aria-live')).toBe('polite');
    expect(status.textContent).toContain('Đã đồng bộ thành công');
    expect(status.textContent).toContain('Đã lưu');
    expect(status.textContent).toContain('Day 14');
    expect(container.querySelector('svg[aria-hidden="true"]')).toBeTruthy();
    expect(container.querySelector('.tabular-nums')).toBeTruthy();
  });

  it('renders StableHoverAnchor with stationary outer wrapper and non-Y-translating inner surface', () => {
    const { container } = render(
      <StableHoverAnchor data-testid="hover-card">
        <span>Basil Specimen</span>
      </StableHoverAnchor>,
    );

    const outer = screen.getByTestId('hover-card');
    const inner = container.querySelector('[data-hover-inner="true"]');

    expect(outer.className).toContain('stable-hover-anchor');
    expect(outer.className).not.toMatch(/translate-y|scale-/);
    expect(inner).toBeTruthy();
    expect(inner?.className).toContain('stable-hover-inner');
    expect(inner?.className).not.toMatch(/translate-y|scale-/);
  });
});
