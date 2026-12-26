import { expect, test } from '@playwright/test';

test.describe('Performance (CLS), SEO & CSP Hardening', () => {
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

  test('enforces hardened security headers, inline anti-FOUC CSP nonce, and zero CSP violations', async ({ page }) => {
    const cspViolations: string[] = [];
    await page.addInitScript(() => {
      window.addEventListener('securitypolicyviolation', (event) => {
        const list = (window as unknown as { __cspViolations?: string[] }).__cspViolations ?? [];
        list.push(`${event.violatedDirective}: ${event.blockedURI || 'inline'}`);
        (window as unknown as { __cspViolations?: string[] }).__cspViolations = list;
      });
    });

    const response = await page.goto('/', { waitUntil: 'networkidle' });
    expect(response).not.toBeNull();
    const headers = response?.headers() ?? {};

    expect(headers['x-powered-by']).toBeUndefined();
    expect(headers['cross-origin-resource-policy']).toBe('same-origin');
    expect(headers['permissions-policy']).toContain('payment=()');
    expect(headers['content-security-policy']).toContain('nonce-');

    const externalAppearanceScript = await page.locator('script[src*="appearance-init"]').count();
    expect(externalAppearanceScript).toBe(0);

    const recorded = await page.evaluate(
      () => (window as unknown as { __cspViolations?: string[] }).__cspViolations ?? []
    );
    cspViolations.push(...recorded);
    expect(cspViolations).toEqual([]);
  });

  test('formats Open Graph og:locale cleanly without BCP-47 Unicode extensions and keeps CLS < 0.05', async ({
    page
  }) => {
    await page.addInitScript(() => {
      let cls = 0;
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const layoutShift = entry as PerformanceEntry & { hadRecentInput?: boolean; value?: number };
          if (!layoutShift.hadRecentInput) {
            cls += layoutShift.value ?? 0;
          }
        }
        (window as unknown as { __clsScore?: number }).__clsScore = cls;
      });
      observer.observe({ type: 'layout-shift', buffered: true });
      (window as unknown as { __clsScore?: number }).__clsScore = 0;
    });

    await page.goto('/my', { waitUntil: 'networkidle' });

    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'my_MM');
    await expect(page.locator('meta[property="og:locale:alternate"]')).toHaveAttribute('content', 'en_US');

    const clsScore = await page.evaluate(() => (window as unknown as { __clsScore?: number }).__clsScore ?? 0);
    expect(clsScore).toBeLessThan(0.05);
  });

  test('keeps zero-CLS topbar hydration at 1440px and renders beside-content sticky TOC at 1600px', async ({
    page
  }) => {
    await page.addInitScript(() => {
      let cls = 0;
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const layoutShift = entry as PerformanceEntry & { hadRecentInput?: boolean; value?: number };
          if (!layoutShift.hadRecentInput) {
            cls += layoutShift.value ?? 0;
          }
        }
        (window as unknown as { __clsScore?: number }).__clsScore = cls;
      });
      observer.observe({ type: 'layout-shift', buffered: true });
      (window as unknown as { __clsScore?: number }).__clsScore = 0;
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/', { waitUntil: 'networkidle' });

    await expect(page.locator('mat-toolbar.topbar.topbar--has-wide-beside-brand')).toBeVisible();
    await expect(page.locator('.brand-link--beside-content-container .brand-link__logo')).toBeVisible();
    const clsAt1440 = await page.evaluate(() => (window as unknown as { __clsScore?: number }).__clsScore ?? 0);
    expect(clsAt1440).toBeLessThan(0.05);

    await page.setViewportSize({ width: 1600, height: 900 });
    await expect(page.locator('main.layout-main--full-bleed')).toBeVisible();

    const contentBox = await page.locator('.home-layout__content').boundingBox();
    const tocBox = await page.locator('.home-layout__toc').boundingBox();
    expect(contentBox).not.toBeNull();
    expect(tocBox).not.toBeNull();
    if (contentBox && tocBox) {
      expect(tocBox.x).toBeGreaterThanOrEqual(contentBox.x + contentBox.width - 1);
    }

    const tocPosition = await page.locator('.home-layout__toc').evaluate((el) => getComputedStyle(el).position);
    expect(tocPosition).toBe('sticky');

    // Navigating to a standard contained page restores .layout-main--contained
    await page.locator('mat-toolbar.secondary-toolbar').getByRole('link', { name: 'About' }).click();
    await expect(page.locator('main.layout-main--contained')).toBeVisible();
    await expect(page.locator('main.layout-main--full-bleed')).toHaveCount(0);
  });
});
