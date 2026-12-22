import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

async function expectNoWcagAAViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();

  const summary = results.violations.map(
    (v) => `${v.id} (${v.impact ?? 'unknown'}): ${v.help} [${String(v.nodes.length)} node(s)]`
  );
  expect(summary).toEqual([]);
}

test.describe('Real-Browser Accessibility (Axe WCAG AA)', () => {
  for (const mode of ['light', 'dark'] as const) {
    for (const path of ['/', '/about', '/privacy', '/terms', '/my']) {
      test(`${path} passes WCAG AA (including color contrast) in ${mode} mode`, async ({ page }) => {
        await page.goto(`${path}?color-mode=${mode}`, { waitUntil: 'networkidle' });
        await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
        await expectNoWcagAAViolations(page);
      });
    }

    test(`Settings dialog passes WCAG AA in ${mode} mode`, async ({ page }) => {
      await page.goto(`/?color-mode=${mode}`, { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: 'More options' }).click();
      await page.getByRole('menuitem', { name: 'Settings' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();

      await expectNoWcagAAViolations(page);
    });

    test(`Secondary toolbar tab navigation passes WCAG AA in ${mode} mode`, async ({ page }) => {
      await page.goto(`/?color-mode=${mode}`, { waitUntil: 'networkidle' });
      await page.getByRole('combobox', { name: 'Show main nav in' }).click();
      await page.getByRole('option', { name: 'secondaryToolbar' }).click();
      await expect(page.locator('mat-toolbar.secondary-toolbar')).toBeVisible();

      await expectNoWcagAAViolations(page);
    });
  }

  test('404 Not Found page passes WCAG AA', async ({ page }) => {
    await page.goto('/does-not-exist?color-mode=light', { waitUntil: 'networkidle' });
    await expectNoWcagAAViolations(page);
  });
});
