import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

test.describe('home shell smoke and accessibility', () => {
  test('renders landmarks with vi-VN, zero horizontal overflow, zero page errors, zero critical/serious axe violations', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => {
      pageErrors.push(error.message);
    });

    await page.goto('/');

    await expect(page.locator('header')).toBeVisible();
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('footer')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'vi-VN');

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

    expect(pageErrors).toEqual([]);
  });
});
