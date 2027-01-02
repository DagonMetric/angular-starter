import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import {
  detectAnalyticsProviders,
  formatAnalyticsMode,
  syncAnalyticsProviders,
  transformAppConfigAnalytics
} from './sync-analytics.mjs';

const SAMPLE_APP_CONFIG_GTAG = `import { APP_CORE_CONFIG_VALUE } from '@config/app-core.config';
import { provideAppStateSlices } from '@config/app-state.config';
import { EN_TRANSLATIONS } from '@config/i18n/en';
// import { provideFirebaseAnalytics } from '@core/analytics/firebase-analytics.adapter';
import { provideGtagAnalytics } from '@core/analytics/gtag.adapter';
import { createConsoleLogSink } from '@core/services/logger/providers/console-logger.sink';
// import { FIREBASE_ANALYTICS_LOG_SINK_NAME } from '@core/services/logger/providers/firebase-analytics-logger.sink';
import { GTAG_LOG_SINK_NAME } from '@core/services/logger/providers/gtag-logger.sink';

export const appConfig = {
  providers: [
    {
      provide: LOGGER_CONFIG,
      useFactory: () => ({
        providers: {
          [GTAG_LOG_SINK_NAME]: {
            minLevel: 'error',
            trackEvents: true,
            trackPageViews: true
          }
          // [FIREBASE_ANALYTICS_LOG_SINK_NAME]: {
          //   minLevel: 'error',
          //   trackEvents: true,
          //   trackPageViews: true
          // }
        }
      })
    },
    provideGtagAnalytics(environment.gtagMeasurementId),
    // provideFirebaseAnalytics(environment.firebaseConfig),
    provideAppCoreConfig(APP_CORE_CONFIG_VALUE)
  ]
};
`;

function createFixture(envContent, appConfigContent = SAMPLE_APP_CONFIG_GTAG) {
  const dir = mkdtempSync(join(tmpdir(), 'sync-analytics-test-'));
  mkdirSync(join(dir, 'src', 'environments'), { recursive: true });
  mkdirSync(join(dir, 'src', 'app'), { recursive: true });
  writeFileSync(join(dir, 'src', 'environments', 'environment.production.ts'), envContent, 'utf8');
  writeFileSync(join(dir, 'src', 'app', 'app.config.ts'), appConfigContent, 'utf8');
  return dir;
}

describe('sync-analytics script', () => {
  it('switches app.config.ts cleanly from gtag to firebase (commenting out gtag)', () => {
    const firebaseConfig = transformAppConfigAnalytics(SAMPLE_APP_CONFIG_GTAG, {
      enableGtag: false,
      enableFirebase: true
    });

    assert.match(
      firebaseConfig,
      /^import \{ provideFirebaseAnalytics \} from '@core\/analytics\/firebase-analytics\.adapter';$/m
    );
    assert.match(firebaseConfig, /^\/\/ import \{ provideGtagAnalytics \} from '@core\/analytics\/gtag\.adapter';$/m);
    assert.match(
      firebaseConfig,
      /^import \{ FIREBASE_ANALYTICS_LOG_SINK_NAME \} from '@core\/services\/logger\/providers\/firebase-analytics-logger\.sink';$/m
    );
    assert.match(
      firebaseConfig,
      /^\/\/ import \{ GTAG_LOG_SINK_NAME \} from '@core\/services\/logger\/providers\/gtag-logger\.sink';$/m
    );
    assert.match(firebaseConfig, /^ {10}\/\/ \[GTAG_LOG_SINK_NAME\]: \{$/m);
    assert.match(firebaseConfig, /^ {10}\[FIREBASE_ANALYTICS_LOG_SINK_NAME\]: \{$/m);
    assert.match(firebaseConfig, /^ {4}\/\/ provideGtagAnalytics\(environment\.gtagMeasurementId\),$/m);
    assert.match(firebaseConfig, /^ {4}provideFirebaseAnalytics\(environment\.firebaseConfig\),$/m);

    // Round-trip back to gtag must restore the original gtag layout identically
    const backToGtag = transformAppConfigAnalytics(firebaseConfig, {
      enableGtag: true,
      enableFirebase: false
    });
    assert.equal(backToGtag, SAMPLE_APP_CONFIG_GTAG);
  });

  it('comments out both providers when neither gtagMeasurementId nor firebaseConfig is configured', () => {
    const noneConfig = transformAppConfigAnalytics(SAMPLE_APP_CONFIG_GTAG, {
      enableGtag: false,
      enableFirebase: false
    });

    assert.match(noneConfig, /^\/\/ import \{ provideFirebaseAnalytics \}/m);
    assert.match(noneConfig, /^\/\/ import \{ provideGtagAnalytics \}/m);
    assert.match(noneConfig, /^ {10}\/\/ \[GTAG_LOG_SINK_NAME\]: \{$/m);
    assert.match(noneConfig, /^ {10}\/\/ \[FIREBASE_ANALYTICS_LOG_SINK_NAME\]: \{$/m);
    assert.match(noneConfig, /^ {4}\/\/ provideGtagAnalytics\(environment\.gtagMeasurementId\),$/m);
    assert.match(noneConfig, /^ {4}\/\/ provideFirebaseAnalytics\(environment\.firebaseConfig\),$/m);
  });

  it('uncomments both providers with a comma between logger provider blocks when both are enabled', () => {
    const bothConfig = transformAppConfigAnalytics(SAMPLE_APP_CONFIG_GTAG, {
      enableGtag: true,
      enableFirebase: true
    });

    assert.match(bothConfig, /^import \{ provideFirebaseAnalytics \}/m);
    assert.match(bothConfig, /^import \{ provideGtagAnalytics \}/m);
    assert.match(bothConfig, /trackPageViews: true\n {10}\},\n {10}\[FIREBASE_ANALYTICS_LOG_SINK_NAME\]: \{/);
    assert.match(bothConfig, /^ {4}provideGtagAnalytics\(environment\.gtagMeasurementId\),$/m);
    assert.match(bothConfig, /^ {4}provideFirebaseAnalytics\(environment\.firebaseConfig\),$/m);
  });

  it('detects environment flags, reports drift in --check mode, and stays idempotent after syncing', () => {
    const dir = createFixture(
      `export const environment = {
  gtagMeasurementId: null,
  firebaseConfig: {
    apiKey: 'AIzaSyTest',
    appId: '1:123:web:abc',
    measurementId: 'G-TEST123'
  }
};\n`
    );

    try {
      const flags = detectAnalyticsProviders(dir);
      assert.deepEqual(flags, { enableGtag: false, enableFirebase: true });
      assert.equal(formatAnalyticsMode(flags), 'firebase');

      const checkBefore = syncAnalyticsProviders(dir, { check: true });
      assert.equal(checkBefore.inSync, false);
      assert.equal(checkBefore.issues.length, 1);

      const synced = syncAnalyticsProviders(dir);
      assert.equal(synced.updated, true);
      assert.equal(synced.mode, 'firebase');

      const updatedContent = readFileSync(join(dir, 'src', 'app', 'app.config.ts'), 'utf8');
      assert.match(updatedContent, /^ {4}provideFirebaseAnalytics\(environment\.firebaseConfig\),$/m);
      assert.match(updatedContent, /^ {4}\/\/ provideGtagAnalytics\(environment\.gtagMeasurementId\),$/m);

      const checkAfter = syncAnalyticsProviders(dir, { check: true });
      assert.equal(checkAfter.inSync, true);

      const secondRun = syncAnalyticsProviders(dir);
      assert.equal(secondRun.updated, false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
