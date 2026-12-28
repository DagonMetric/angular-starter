import { expect, test } from '@playwright/test';

test.describe('SSR, Security Headers & Localized Routing', () => {
  test.beforeEach(async ({ page }) => {
    // Prevent E2E runs from sending telemetry to live analytics or failing offline
    await page.route(
      /^https:\/\/(.*\.)?(googletagmanager\.com|google-analytics\.com|analytics\.google\.com|firebaseinstallations\.googleapis\.com|firebase\.googleapis\.com)\//,
      async (route) => {
        const url = route.request().url();
        if (url.includes('googletagmanager.com')) {
          await route.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
          return;
        }
        if (url.includes('firebaseinstallations.googleapis.com')) {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              name: 'projects/e2e/installations/mock-fid',
              fid: 'mock-fid',
              refreshToken: 'mock-refresh-token',
              authToken: { token: 'mock-auth-token', expiresIn: '604800s' }
            })
          });
          return;
        }
        await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
      }
    );
  });

  test('serves /healthz with HTTP 200 and no-store cache header', async ({ request }) => {
    const response = await request.get('/healthz');
    expect(response.status()).toBe(200);
    expect(response.headers()['cache-control']).toBe('no-store');
    expect(await response.json()).toEqual({ status: 'ok' });
  });

  for (const route of [
    { path: '/', lang: 'en', titlePart: 'Home' },
    { path: '/about', lang: 'en', titlePart: 'About' },
    { path: '/privacy', lang: 'en', titlePart: 'Privacy & Cookie Policy' },
    { path: '/terms', lang: 'en', titlePart: 'Terms of Service' },
    { path: '/my', lang: 'my', titlePart: 'ပင်မစာမျက်နှာ' },
    { path: '/my/about', lang: 'my', titlePart: 'အကြောင်းအရာ' },
    { path: '/my/privacy', lang: 'my', titlePart: 'ကိုယ်ရေးအချက်အလက်နှင့် ကွတ်ကီးမူဝါဒ' },
    { path: '/my/terms', lang: 'my', titlePart: 'ဝန်ဆောင်မှု စည်းကမ်းချက်များ' }
  ]) {
    test(`renders ${route.path} with HTTP 200, SEO metadata, strict CSP nonce, and zero console/CSP errors`, async ({
      page
    }) => {
      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];

      await page.addInitScript(() => {
        const win = window as Window & { __cspViolations?: string[] };
        win.__cspViolations = [];
        document.addEventListener('securitypolicyviolation', (event) => {
          win.__cspViolations?.push(`${event.effectiveDirective}: ${event.blockedURI || event.sample || 'inline'}`);
        });
      });

      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          consoleErrors.push(msg.text());
        }
      });
      page.on('pageerror', (err) => {
        pageErrors.push(err.message);
      });

      const response = await page.goto(route.path, { waitUntil: 'networkidle' });
      expect(response).not.toBeNull();
      expect(response?.status()).toBe(200);

      const headers = response?.headers() ?? {};
      expect(headers['content-security-policy']).toContain('nonce-');
      expect(headers['content-security-policy']).toContain("'strict-dynamic'");
      expect(headers['content-security-policy']).toContain('trusted-types ');
      expect(headers['content-security-policy']).toContain("require-trusted-types-for 'script'");
      expect(headers['x-content-type-options']).toBe('nosniff');
      expect(headers['x-frame-options']).toBe('DENY');
      expect(headers['cache-control']).toBe('private, no-store');
      expect(headers['etag']).toBeUndefined();

      await expect(page.locator('html')).toHaveAttribute('lang', route.lang);
      await expect(page).toHaveTitle(new RegExp(route.titlePart));
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
      await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveCount(1);
      await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);

      const cspViolations = await page.evaluate(
        () => (window as Window & { __cspViolations?: string[] }).__cspViolations ?? []
      );
      expect(cspViolations).toEqual([]);
      expect(pageErrors).toEqual([]);
      expect(consoleErrors).toEqual([]);
    });
  }

  test('sets zero non-essential cookies before user consent on fresh load', async ({ context, page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    const cookies = await context.cookies();
    const nonEssential = cookies.filter(
      (cookie) => !cookie.name.startsWith('app%3A') && !cookie.name.startsWith('app:')
    );
    expect(nonEssential).toEqual([]);
  });

  test('returns HTTP 404 with noindex meta, X-Robots-Tag, and working Back to Home link on unknown routes', async ({
    page
  }) => {
    const response = await page.goto('/does-not-exist', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(404);
    expect(response?.headers()['x-robots-tag']).toBe('noindex, nofollow');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
    await expect(page.locator('h1')).toContainText('404');

    await page.getByRole('link', { name: 'Back to Home' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('h1')).toContainText('Home');
  });

  test('compresses SSR HTML responses with Brotli when client advertises br and handles HEAD cleanly', async ({
    request
  }) => {
    const response = await request.get('/privacy', {
      headers: { 'Accept-Encoding': 'gzip, br' }
    });
    expect(response.status()).toBe(200);
    expect(response.headers()['content-encoding']).toBe('br');
    expect(response.headers()['vary']?.toLowerCase()).toContain('accept-encoding');

    const headResponse = await request.head('/privacy');
    expect(headResponse.status()).toBe(200);
    expect(headResponse.headers()['content-security-policy']).toContain('nonce-');
  });

  test('hoists SEO tags & locale-aware font preloads before inline styles and caches hashed chunks immutably', async ({
    page,
    request
  }) => {
    const myHtml = await (await request.get('/my/privacy')).text();
    const preloadIdx = myHtml.indexOf('rel="preload"');
    const ogIdx = myHtml.indexOf('property="og:title"');
    const styleIdx = myHtml.indexOf('<style ');
    expect(preloadIdx).toBeGreaterThan(-1);
    expect(ogIdx).toBeGreaterThan(-1);
    expect(styleIdx).toBeGreaterThan(-1);
    expect(preloadIdx).toBeLessThan(styleIdx);
    expect(ogIdx).toBeLessThan(styleIdx);
    expect(myHtml).toContain('noto-sans-myanmar-myanmar-400-normal');
    expect(myHtml).toContain('noto-sans-myanmar-myanmar-600-normal');
    expect(myHtml).toMatch(/<link rel="modulepreload" href="\/chunk-[0-9A-Za-z_-]{8}\.js">/);

    const chunkCacheHeaders: string[] = [];
    page.on('response', (res) => {
      if (/\/chunk-[0-9A-Za-z_-]{8}\.js$/.test(new URL(res.url()).pathname)) {
        chunkCacheHeaders.push(res.headers()['cache-control'] ?? '');
      }
    });
    await page.goto('/', { waitUntil: 'networkidle' });
    expect(chunkCacheHeaders.length).toBeGreaterThan(0);
    for (const cacheHeader of chunkCacheHeaders) {
      expect(cacheHeader).toBe('public, max-age=31536000, immutable');
    }
  });
});
