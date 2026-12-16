import { isPlatformBrowser } from '@angular/common';
import {
  type EnvironmentProviders,
  InjectionToken,
  PLATFORM_ID,
  inject,
  isDevMode,
  makeEnvironmentProviders
} from '@angular/core';

import { readQueryParamFromUrl } from '@core/utils/url-query-params';

import { WINDOW } from './browser-tokens';

export const DEFAULT_DEBUG_QUERY_PARAM = 'debug';

export interface DebugModeConfig {
  /** Query param name checked when outside dev mode. Defaults to `'debug'`. */
  readonly queryParam?: string;
  /** Optional secret/expected query value required to enable debug mode in production. */
  readonly expectedValue?: string;
  /** Allow overriding automatic `isDevMode()` detection (useful in tests). */
  readonly forceEnabled?: boolean;
}

export const DEBUG_MODE_CONFIG = new InjectionToken<DebugModeConfig>('DEBUG_MODE_CONFIG');

export function provideDebugModeConfig(config: DebugModeConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: DEBUG_MODE_CONFIG,
      useValue: config
    }
  ]);
}

export const APP_DEBUG_MODE = new InjectionToken<boolean>('APP_DEBUG_MODE', {
  providedIn: 'root',
  factory: () => {
    const config = inject(DEBUG_MODE_CONFIG, { optional: true });
    if (typeof config?.forceEnabled === 'boolean') {
      return config.forceEnabled;
    }

    if (isDevMode()) {
      return true;
    }

    const platformId = inject(PLATFORM_ID);
    const windowRef = inject(WINDOW);
    if (!isPlatformBrowser(platformId) || !windowRef?.location.search) {
      return false;
    }

    const queryParam = config?.queryParam?.trim() || DEFAULT_DEBUG_QUERY_PARAM;
    const rawValue = readQueryParamFromUrl(windowRef.location.search, queryParam);
    if (rawValue === null) {
      return false;
    }

    if (config?.expectedValue !== undefined) {
      return rawValue === config.expectedValue;
    }

    const normalized = rawValue.trim().toLowerCase();
    return normalized === '1' || normalized === 'true';
  }
});
