import { expect, test } from '@playwright/test';

test.describe('Appearance, Language & Responsive Layout', () => {
  test('updates and persists color mode, text size, and language via Settings dialog', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    // Open overflow menu -> Settings dialog
    await page.getByRole('button', { name: 'More options' }).click();
    await page.getByRole('menuitem', { name: 'Settings' }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    // Switch color mode to Dark
    await dialog.getByRole('button', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-color-mode', 'dark');

    // Switch text size to Large
    await dialog.getByRole('button', { name: 'Large' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-text-size', 'large');

    // Switch language to Myanmar
    await dialog.getByRole('button', { name: 'မြန်မာ' }).click();
    await expect(page).toHaveURL(/\/my$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'my');

    // Close dialog
    await dialog.getByRole('button', { name: 'ဆက်တင် ပိတ်ရန်' }).click();
    await expect(dialog).toBeHidden();

    // Reload and verify anti-FOUC persistence
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('data-color-mode', 'dark');
    await expect(page.locator('html')).toHaveAttribute('data-text-size', 'large');
    await expect(page.locator('html')).toHaveAttribute('lang', 'my');
  });

  test('applies combined query parameter preset cleanly', async ({ page }) => {
    await page.goto('/?lang=my&color-mode=dark&text-size=large', { waitUntil: 'networkidle' });

    await expect(page.locator('html')).toHaveAttribute('lang', 'my');
    await expect(page.locator('html')).toHaveAttribute('data-color-mode', 'dark');
    await expect(page.locator('html')).toHaveAttribute('data-text-size', 'large');
  });

  test('has no horizontal page overflow across desktop and mobile viewports', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(hasHorizontalOverflow).toBe(false);
  });
});
