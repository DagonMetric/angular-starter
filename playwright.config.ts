import { existsSync } from 'node:fs';

import { chromium, defineConfig, devices } from '@playwright/test';

const PORT = process.env['E2E_PORT'] ?? '4205';
const BASE_URL = process.env['E2E_BASE_URL'] ?? `http://127.0.0.1:${PORT}`;
const IS_CI = Boolean(process.env['CI']);
const HAS_BUNDLED_CHROMIUM = existsSync(chromium.executablePath());
const BROWSER_CHANNEL = process.env['PLAYWRIGHT_CHANNEL'] || (HAS_BUNDLED_CHROMIUM || IS_CI ? undefined : 'chrome');

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: IS_CI,
  retries: IS_CI ? 2 : 0,
  workers: IS_CI ? 2 : undefined,
  reporter: IS_CI ? [['github'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure'
  },
  projects: [
    {
      name: 'desktop-chromium',
      use: { ...devices['Desktop Chrome'], channel: BROWSER_CHANNEL }
    },
    {
      name: 'mobile-chromium',
      use: { ...devices['Pixel 5'], channel: BROWSER_CHANNEL }
    }
  ],
  webServer: process.env['E2E_BASE_URL']
    ? undefined
    : {
        command: 'node dist/app/server/server.mjs',
        env: {
          ...process.env,
          PORT,
          NG_ALLOWED_HOSTS: process.env['NG_ALLOWED_HOSTS'] ?? 'localhost,127.0.0.1'
        },
        url: `${BASE_URL}/healthz`,
        reuseExistingServer: !IS_CI,
        timeout: 30_000,
        gracefulShutdown: { signal: 'SIGTERM', timeout: 2_000 }
      }
});
