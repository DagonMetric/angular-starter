import { expect, test } from '@playwright/test';

test.describe('Appearance, Language & Responsive Layout', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(
      /^https:\/\/(.*\.)?(googletagmanager\.com|google-analytics\.com|analytics\.google\.com|firebaseinstallations\.googleapis\.com|firebase\.googleapis\.com)\//,
      async (route) => {
        const url = route.request().url();
        if (url.includes('googletagmanager.com')) {
          await route.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
          return;
        }
        await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
      }
    );
  });

  test('updates and persists color mode, text size, and language via Settings dialog', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    // Open overflow menu -> Site settings dialog
    await page.getByRole('button', { name: 'More options' }).click();
    await page.getByRole('menuitem', { name: 'Site settings' }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    // Switch color mode to Dark
    await dialog.getByRole('radio', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-color-mode', 'dark');

    // Switch text size to Large
    await dialog.getByRole('radio', { name: 'Large' }).click();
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

  test('persists cookie consent decision across reloads and reflects it in Settings dialog', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    const banner = page.getByRole('region', { name: 'Cookie preferences' });
    await expect(banner).toBeVisible();

    await banner.getByRole('button', { name: /^(Accept|OK, Got it)$/ }).click();
    await expect(banner).toBeHidden();

    // Reload and verify consent stays persisted
    await page.reload({ waitUntil: 'networkidle' });
    await expect(banner).toBeHidden();

    // Open Settings dialog at cookies section and verify analytics toggle is checked
    await page.locator('footer.site-footer').getByRole('link', { name: 'Cookie Preferences' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('switch', { name: 'Analytics cookies' })).toBeChecked();
  });

  test('transfers keyboard focus to main content via skip link', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    const skipLink = page.getByRole('link', { name: 'Skip to main content' });
    await skipLink.focus();
    await page.keyboard.press('Enter');

    await expect(page.locator('#main-content')).toBeFocused();
  });

  test('has no horizontal page overflow across desktop and mobile viewports', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(hasHorizontalOverflow).toBe(false);
  });

  test('hides scroll-up topbar on mobile scroll-down even after clicking a header nav link', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'networkidle' });

    // Click top nav link inside the header (leaves DOM focus on the clicked <a>)
    await page.locator('header.layout-header a.secondary-toolbar__tab', { hasText: 'About' }).click();
    await expect(page).toHaveURL(/\/about$/);

    // Ensure enough vertical scroll room on short pages and scroll down past the topbar height
    await page.evaluate(() => {
      document.body.style.minHeight = '2000px';
      window.scrollTo(0, 260);
    });

    const header = page.locator('header.layout-header');
    await expect(header).toHaveClass(/layout-header--(mobile-)?scroll-up-topbar-only/);
    await expect.poll(async () => header.evaluate((el) => getComputedStyle(el).transform)).not.toBe('none');

    // Scrolling up reveals the topbar immediately
    await page.evaluate(() => {
      window.scrollTo(0, 140);
    });
    await expect.poll(async () => header.evaluate((el) => getComputedStyle(el).transform)).toBe('none');

    // Scrolling down hides it again, and keyboard focus (:focus-visible) in .topbar reveals it
    await page.evaluate(() => {
      window.scrollTo(0, 320);
    });
    await expect.poll(async () => header.evaluate((el) => getComputedStyle(el).transform)).not.toBe('none');

    await page.keyboard.press('Tab');
    const focusedInTopbar = await page.evaluate(() => {
      const moreBtn = document.querySelector<HTMLElement>('header.layout-header .topbar__more-trigger');
      moreBtn?.focus();
      return Boolean(moreBtn?.matches(':focus-visible'));
    });
    if (focusedInTopbar) {
      await expect.poll(async () => header.evaluate((el) => getComputedStyle(el).transform)).toBe('none');
    }
  });
});
