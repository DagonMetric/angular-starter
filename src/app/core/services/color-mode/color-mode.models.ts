import { type EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';

export type ColorMode = 'light' | 'dark' | 'system';

export type ResolvedColorMode = 'light' | 'dark';

export const COLOR_MODES: readonly ColorMode[] = ['light', 'dark', 'system'];

export const COLOR_MODE_QUERY_PARAM = 'color-mode';

export const COLOR_MODE_EVENT_NAME = 'change_color_mode';

export interface ColorModeConfig {
  readonly storageKey?: string;
  readonly queryParam?: string;
  readonly cleanupQueryParam?: boolean;
  readonly syncColorSchemeMeta?: boolean;
  readonly themeColors?: Readonly<Record<ResolvedColorMode, string>>;
  readonly trackEvent?: boolean;
  readonly eventName?: string;
}

export const COLOR_MODE_CONFIG = new InjectionToken<ColorModeConfig>('COLOR_MODE_CONFIG');

export function provideColorModeConfig(config: ColorModeConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: COLOR_MODE_CONFIG,
      useValue: config
    }
  ]);
}

export interface SetColorModeOptions {
  persist?: boolean;
  syncQueryParam?: boolean;
}

export function isColorMode(value: unknown): value is ColorMode {
  return value === 'light' || value === 'dark' || value === 'system';
}
