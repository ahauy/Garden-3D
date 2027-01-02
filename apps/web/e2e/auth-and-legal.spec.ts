import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

async function assertCleanA11yAndLayout(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(
    overflow.scrollWidth,
    `horizontal overflow: scrollWidth ${overflow.scrollWidth} > clientWidth ${overflow.clientWidth}`,
  ).toBeLessThanOrEqual(overflow.clientWidth);

  const axeResults = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const blockingViolations = axeResults.violations.filter(
    (violation) => violation.impact === 'critical' || violation.impact === 'serious',
  );
  const summary = blockingViolations
    .map(
      (violation) =>
        `${violation.id} (${violation.impact}): ${violation.help} [${violation.nodes
          .map((node) => node.target.join(' '))
          .join('; ')}]`,
    )
    .join('\n');
  expect(blockingViolations, summary).toEqual([]);
}

test.describe('US-AUTH-01 SCR-001 & SCR-011 bilingual a11y, redirects, and consent gate', () => {
  test('SCR-001 (/) passes axe-core in vi-VN and en-US, enforces consent gate, and shows fallback guidance', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi-VN');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Đăng nhập GreenSpace 3D');
    await assertCleanA11yAndLayout(page);

    // AC-2: Submitting without age-gate selection shows ERR_AUTH_002
    await page.getByLabel('Địa chỉ email').fill('learner@greenspace.test');
    await page.getByRole('button', { name: 'Gửi liên kết đăng nhập qua Email' }).click();
    await expect(page.locator('[data-ux-state="error"]')).toContainText('ERR_AUTH_002');

    // Switch to en-US and re-verify axe-core + layout
    await page.getByRole('button', { name: /^Chuyển ngôn ngữ:/ }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-US');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Sign in to GreenSpace 3D');
    await assertCleanA11yAndLayout(page);

    // AC-4: Google timeout fallback banner renders cleanly
    await page.goto('/?authError=ERR_SYS_001&fallback=email');
    await expect(page.locator('[data-ux-state="error"]')).toContainText('ERR_SYS_001');
    await expect(page.getByRole('button', { name: 'Chuyển sang đăng nhập bằng Email' })).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('SCR-011 (/privacy and /terms) render public bilingual legal pages and pass axe-core', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    for (const path of ['/privacy', '/terms']) {
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('lang', 'vi-VN');
      await assertCleanA11yAndLayout(page);

      await page.getByRole('button', { name: /^Chuyển ngôn ngữ:/ }).click();
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-US');
      await assertCleanA11yAndLayout(page);
    }

    expect(pageErrors).toEqual([]);
  });

  test('AC-1: unauthenticated visits to protected routes redirect to /', async ({ page }) => {
    for (const protectedPath of ['/spaces', '/scenarios', '/almanac', '/settings', '/admin/catalog']) {
      await page.goto(protectedPath);
      await expect(page).toHaveURL(/\/$/);
    }
  });
});
