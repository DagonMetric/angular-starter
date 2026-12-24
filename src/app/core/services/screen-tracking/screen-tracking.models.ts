import { type EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';

export interface ScreenTrackingConfig {
  /** Whether automatic page view and event tracking starts enabled. Defaults to `true`. */
  readonly enabled?: boolean;
  /** Skip logging consecutive page views with the exact same `page_path`. Defaults to `true`. */
  readonly deduplicateConsecutivePaths?: boolean;
  /**
   * Component selector prefix stripped when deriving `screen_class` from a component selector
   * (e.g. `'app-'` converts `'app-home-page'` to `'HomePage'`). Set to `''` to keep the prefix.
   * Defaults to `'app-'`.
   */
  readonly selectorPrefix?: string;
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
