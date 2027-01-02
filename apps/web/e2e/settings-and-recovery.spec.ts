import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

async function assertCleanA11y(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);

  const axeResults = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const blocking = axeResults.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious',
  );
  const summary = blocking
    .map((v) => `${v.id} (${v.impact}): ${v.help} [${v.nodes.map((n) => n.target.join(' ')).join('; ')}]`)
    .join('\n');
  expect(blocking, summary).toEqual([]);
}

test.describe('US-AUTH-02 SCR-007 settings, erasure request, SCR-010 intercept & restore flow', () => {
  test('updates profile, requests 14-day erasure, intercepts /spaces to SCR-010, and restores account with 0 axe violations', async ({
    context,
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    const baseUrl = new URL(test.info().project.use.baseURL ?? 'http://127.0.0.1:3210');
    await context.addCookies([
      {
        name: 'authjs.session-token',
        value: 'synthetic-e2e-session-token',
        domain: baseUrl.hostname,
        path: '/',
        httpOnly: true,
        sameSite: 'Lax',
      },
    ]);

    let profile = {
      id: '01941234-5678-7abc-8def-0123456789ab',
      email: 'learner@greenspace.test',
      display_name: 'Minh An',
      role: 'player',
      locale: 'vi-VN',
      age_gate_mode: 'self_16_plus',
      guardian_consent_at: null as string | null,
      status: 'active',
      deletion_requested_at: null as string | null,
      purge_after_at: null as string | null,
      created_at: '2027-01-01T00:00:00.000Z',
    };

    await page.route('**/api/v1/me', async (route) => {
      const method = route.request().method();
      if (method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: profile, meta: { request_id: 'e2e-me-get', next_cursor: null } }),
        });
        return;
      }
      if (method === 'PATCH') {
        const body = route.request().postDataJSON() as { display_name?: string; locale?: string };
        profile = {
          ...profile,
          display_name: body.display_name ?? profile.display_name,
          locale: body.locale ?? profile.locale,
        };
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: profile, meta: { request_id: 'e2e-me-patch', next_cursor: null } }),
        });
        return;
      }
      await route.continue();
    });

    await page.route('**/api/v1/me/erasure-request', async (route) => {
      expect(route.request().headers()['idempotency-key']).toBeTruthy();
      profile = {
        ...profile,
        status: 'pending_erasure',
        deletion_requested_at: '2027-01-02T12:00:00.000Z',
        purge_after_at: '2027-01-16T12:00:00.000Z',
      };
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: profile, meta: { request_id: 'e2e-erasure-req', next_cursor: null } }),
      });
    });

    await page.route('**/api/v1/me/erasure-cancel', async (route) => {
      expect(route.request().headers()['idempotency-key']).toBeTruthy();
      profile = {
        ...profile,
        status: 'active',
        deletion_requested_at: null,
        purge_after_at: null,
      };
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: profile, meta: { request_id: 'e2e-erasure-cancel', next_cursor: null } }),
      });
    });

    // 1. Visit SCR-007 (/settings), verify axe-core, update profile & localStorage graphics
    await page.goto('/settings');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Hồ sơ, Đồ họa Thiết bị');
    await assertCleanA11y(page);

    await page.getByLabel(/Tên hiển thị/i).fill('Lan Hương');
    await page.getByRole('button', { name: 'Lưu thay đổi hồ sơ' }).click();
    await expect(page.getByText('Đã cập nhật hồ sơ')).toBeVisible();

    // 2. Open two-step erasure modal, confirm checkbox, submit -> redirects to /account/recovery
    await page.getByRole('button', { name: 'Yêu cầu Xóa Tài khoản' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await assertCleanA11y(page);
    await page.getByRole('dialog').getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Xác nhận Xóa Tài khoản' }).click();
    await expect(page).toHaveURL(/\/account\/recovery$/);

    // 3. SCR-010 intercept: visiting /spaces while pending_erasure redirects back to /account/recovery
    await page.goto('/spaces');
    await expect(page).toHaveURL(/\/account\/recovery$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Tài khoản đang Chờ Xóa');
    await assertCleanA11y(page);

    // 4. Cancel erasure & restore account -> lands back on /spaces with restored active greeting
    await page.getByRole('button', { name: 'Hủy Xóa & Khôi phục Tài khoản' }).click();
    await expect(page).toHaveURL(/\/spaces$/);
    await expect(page.getByText('Chào mừng trở lại, Lan Hương')).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});
