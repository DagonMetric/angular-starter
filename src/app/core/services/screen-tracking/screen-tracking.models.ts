import { type EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';

export interface ScreenTrackingConfig {
  /** Whether automatic page view and event tracking starts enabled. Defaults to `true`. */
  readonly enabled?: boolean;
  /** Skip logging consecutive page views with the exact same `page_path`. Defaults to `true`. */
  readonly deduplicateConsecutivePaths?: boolean;
}

export const SCREEN_TRACKING_CONFIG = new InjectionToken<ScreenTrackingConfig>('SCREEN_TRACKING_CONFIG');

export function provideScreenTrackingConfig(config: ScreenTrackingConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: SCREEN_TRACKING_CONFIG,
      useValue: config
    }
  ]);
}
