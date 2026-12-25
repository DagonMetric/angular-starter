import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

async function expectNoAccessibilityViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();

  const summary = results.violations.map(
    (v) => `${v.id} (${v.impact ?? 'unknown'}): ${v.help} [${String(v.nodes.length)} node(s)]`
  );
  expect(summary).toEqual([]);
}

test.describe('Real-Browser Accessibility (Axe WCAG 2.2 AA + Best Practices)', () => {
  for (const mode of ['light', 'dark'] as const) {
    for (const path of ['/', '/about', '/privacy', '/terms', '/my']) {
      test(`${path} passes WCAG 2.2 AA + best-practice (including color contrast) in ${mode} mode`, async ({
        page
      }) => {
        await page.goto(`${path}?color-mode=${mode}`, { waitUntil: 'networkidle' });
        await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
        await expectNoAccessibilityViolations(page);
      });
    }

    test(`Settings dialog passes WCAG 2.2 AA + best-practice in ${mode} mode`, async ({ page }) => {
      await page.goto(`/?color-mode=${mode}`, { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: 'More options' }).click();
      await page.getByRole('menuitem', { name: 'Settings' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();

      await expectNoAccessibilityViolations(page);
    });

    test(`Secondary toolbar tab navigation passes WCAG 2.2 AA + best-practice in ${mode} mode`, async ({ page }) => {
      await page.goto(`/?color-mode=${mode}`, { waitUntil: 'networkidle' });
      await page.getByRole('combobox', { name: 'Show nav in' }).click();
      await page.getByRole('option', { name: 'secondaryToolbar' }).click();
      await expect(page.locator('mat-toolbar.secondary-toolbar')).toBeVisible();

      await expectNoAccessibilityViolations(page);
    });
  }

  test('404 Not Found page passes WCAG 2.2 AA + best-practice', async ({ page }) => {
    await page.goto('/does-not-exist?color-mode=light', { waitUntil: 'networkidle' });
    await expectNoAccessibilityViolations(page);
  });
});
