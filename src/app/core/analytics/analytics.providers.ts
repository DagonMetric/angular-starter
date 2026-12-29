import { type EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import type { FirebaseOptions } from 'firebase/app';

import { isFirebaseAnalyticsConfigured, provideFirebaseAnalytics } from './firebase-analytics.adapter';
import { isGtagConfigured, provideGtagAnalytics } from './gtag.adapter';

export interface AppAnalyticsEnvironmentConfig {
  readonly gtagMeasurementId?: string | null;
  readonly firebaseConfig?: FirebaseOptions | null;
}

export interface AppAnalyticsProviderOptions {
  readonly disabled?: boolean;
  readonly sendPageView?: boolean;
}

/**
 * Automatically registers the active analytics provider from `environment` without requiring
 * manual provider edits in `app.config.ts`.
 *
 * - When `gtagMeasurementId` is configured, registers `provideGtagAnalytics()`.
 * - Otherwise, when `firebaseConfig` is configured, registers `provideFirebaseAnalytics()`.
 * - When neither is configured (or `disabled: true`), registers no analytics sink.
 */
export function provideAppAnalytics(
  config: AppAnalyticsEnvironmentConfig | null | undefined,
  options?: AppAnalyticsProviderOptions
): EnvironmentProviders {
  if (options?.disabled === true || !config) {
    return makeEnvironmentProviders([]);
  }

  if (isGtagConfigured(config.gtagMeasurementId)) {
    return provideGtagAnalytics(config.gtagMeasurementId, options);
  }

  if (isFirebaseAnalyticsConfigured(config.firebaseConfig)) {
    return provideFirebaseAnalytics(config.firebaseConfig, options);
  }

  return makeEnvironmentProviders([]);
}
