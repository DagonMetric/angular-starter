import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

async function expectNoAccessibilityViolations(page: Page, includeSelector?: string): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  let builder = new AxeBuilder({ page }).withTags(AXE_TAGS);
  if (includeSelector) {
    builder = builder.include(includeSelector);
  }
  const results = await builder.analyze();

  const summary = results.violations.map((v) => {
    const targets = v.nodes
      .map((n) => n.target.join(' '))
      .slice(0, 3)
      .join(', ');
    return `${v.id} (${v.impact ?? 'unknown'}): ${v.help} [${String(v.nodes.length)} node(s): ${targets}]`;
  });
  expect(summary).toEqual([]);
}

test.describe('Real-Browser Accessibility (Axe WCAG 2.2 AA + Best Practices)', () => {
  test.use({ reducedMotion: 'reduce' });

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
      await page.getByRole('menuitem', { name: 'Site settings' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(dialog).toHaveAttribute('aria-modal', 'true');
      await expect(page.locator('.mat-mdc-menu-panel')).toHaveCount(0);
      await dialog.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));

      await expectNoAccessibilityViolations(page);
    });

    test(`Secondary toolbar tab navigation passes WCAG 2.2 AA + best-practice in ${mode} mode`, async ({ page }) => {
      await page.goto(`/?color-mode=${mode}`, { waitUntil: 'networkidle' });
      await page.getByRole('combobox', { name: 'Show nav in' }).click();
      await page.getByRole('option', { name: 'secondaryToolbar' }).click();
      await expect(page.locator('mat-toolbar.secondary-toolbar')).toBeVisible();
      await expect(page.locator('.mat-mdc-select-panel')).toHaveCount(0);

      await expectNoAccessibilityViolations(page);
    });
  }

  for (const mode of ['light', 'dark'] as const) {
    test(`404 Not Found pages (en & my) pass WCAG 2.2 AA + best-practice in ${mode} mode`, async ({ page }) => {
      for (const path of ['/does-not-exist', '/my/does-not-exist']) {
        await page.goto(`${path}?color-mode=${mode}`, { waitUntil: 'networkidle' });
        await expectNoAccessibilityViolations(page);
      }
    });
  }

  test('Skip-to-content link moves keyboard focus to #main-content and Settings dialog restores focus on Escape', async ({
    page
  }) => {
    await page.goto('/?color-mode=light', { waitUntil: 'networkidle' });

    await page.keyboard.press('Tab');
    const skipLink = page.locator('a.skip-link');
    await expect(skipLink).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(page.locator('main#main-content')).toBeFocused();

    const moreTrigger = page.getByRole('button', { name: 'More options' });
    await moreTrigger.click();
    await page.getByRole('menuitem', { name: 'Site settings' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(moreTrigger).toBeFocused();
  });

  test('Cookie consent banner passes WCAG 2.2 AA + best-practice when visible', async ({ page }) => {
    await page.goto('/?color-mode=dark', { waitUntil: 'networkidle' });
    const banner = page.locator('section.cookie-consent');
    await expect(banner).toBeVisible();
    await banner.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    await expectNoAccessibilityViolations(page);
  });

  test('Reflows cleanly at 320px width with large text size without horizontal overflow (WCAG 1.4.10)', async ({
    page
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    for (const path of ['/my', '/about', '/privacy', '/terms', '/404', '/my/404']) {
      await page.goto(`${path}?text-size=large&color-mode=light`, { waitUntil: 'networkidle' });
      const routeOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(routeOverflow, `Horizontal overflow at 320px large text on ${path}`).toBeLessThanOrEqual(1);
    }

    await page.goto('/?text-size=large&color-mode=light', { waitUntil: 'networkidle' });

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await expectNoAccessibilityViolations(page);

    // Also verify Settings dialog reflows cleanly at 320px with large text size
    await page.getByRole('button', { name: 'More options' }).click();
    await page.getByRole('menuitem', { name: 'Site settings' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));

    const dialogOverflow = await dialog
      .locator('.mat-mdc-dialog-content')
      .evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(dialogOverflow).toBeLessThanOrEqual(1);
    await expectNoAccessibilityViolations(page, '[role="dialog"]');
  });

  test('Footer Cookie Preferences link opens Settings dialog at cookies section without scroll jump and restores focus on Escape', async ({
    page
  }) => {
    await page.goto('/?color-mode=light', { waitUntil: 'networkidle' });

    const footerCookieLink = page.locator('footer.site-footer').getByRole('link', { name: 'Cookie Preferences' });
    await footerCookieLink.scrollIntoViewIfNeeded();
    const scrollBefore = await page.evaluate(() => window.scrollY);

    await footerCookieLink.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect(dialog.locator('[data-settings-section="cookies"]')).toBeFocused();
    await dialog.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));

    // Dialog surface must never scroll (header stays pinned, no blank gap below body, scrolling up reaches top)
    const dialogGeometry = await page.evaluate(() => {
      const surface = document.querySelector<HTMLElement>('.mat-mdc-dialog-surface');
      const header = document.querySelector<HTMLElement>('.settings-dialog__header');
      const body = document.querySelector<HTMLElement>('.settings-dialog__body');
      const appearanceTitle = document.querySelector<HTMLElement>('.settings-dialog__section-title');
      if (!surface || !header || !body || !appearanceTitle) {
        return null;
      }

      const sr = surface.getBoundingClientRect();
      const hr = header.getBoundingClientRect();
      const br = body.getBoundingClientRect();
      const surfaceScrollTop = surface.scrollTop;
      const surfaceOverflowY = surface.scrollHeight - surface.clientHeight;
      const bodyBottomGap = Math.round(sr.bottom - br.bottom);
      const headerVisibleOnOpen = hr.top >= sr.top - 1 && hr.bottom <= sr.bottom + 1;

      body.scrollTop = 0;
      const hrAfter = header.getBoundingClientRect();
      const brAfter = body.getBoundingClientRect();
      const arAfter = appearanceTitle.getBoundingClientRect();

      return {
        surfaceScrollTop,
        surfaceOverflowY,
        bodyBottomGap,
        headerVisibleOnOpen,
        headerVisibleAfterScrollUp: hrAfter.top >= sr.top - 1 && hrAfter.bottom <= sr.bottom + 1,
        appearanceVisibleAfterScrollUp: arAfter.top >= brAfter.top - 1 && arAfter.top >= sr.top - 1
      };
    });
    expect(dialogGeometry).not.toBeNull();
    expect(dialogGeometry?.surfaceScrollTop).toBe(0);
    expect(dialogGeometry?.surfaceOverflowY).toBeLessThanOrEqual(1);
    expect(dialogGeometry?.bodyBottomGap).toBeLessThanOrEqual(2);
    expect(dialogGeometry?.headerVisibleOnOpen).toBe(true);
    expect(dialogGeometry?.headerVisibleAfterScrollUp).toBe(true);
    expect(dialogGeometry?.appearanceVisibleAfterScrollUp).toBe(true);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(footerCookieLink).toBeFocused();

    // Closing the dialog must keep the viewport anchored at the footer (not jump back to top y=0)
    const scrollAfterClose = await page.evaluate(() => window.scrollY);
    expect(Math.abs(scrollAfterClose - scrollBefore)).toBeLessThanOrEqual(100);
    expect(scrollAfterClose).toBeGreaterThan(200);
  });
});
