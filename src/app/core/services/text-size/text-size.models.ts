import { type EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';

export type TextSize = 'small' | 'default' | 'large';

export const TEXT_SIZES: readonly TextSize[] = ['small', 'default', 'large'];

export const TEXT_SIZE_QUERY_PARAM = 'text-size';

export const TEXT_SIZE_EVENT_NAME = 'change_text_size';

export interface TextSizeConfig {
  readonly storageKey?: string;
  readonly queryParam?: string;
  readonly cleanupQueryParam?: boolean;
  readonly trackEvent?: boolean;
  readonly eventName?: string;
}

export const TEXT_SIZE_CONFIG = new InjectionToken<TextSizeConfig>('TEXT_SIZE_CONFIG');

export function provideTextSizeConfig(config: TextSizeConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: TEXT_SIZE_CONFIG,
      useValue: config
    }
  ]);
}

export interface SetTextSizeOptions {
  persist?: boolean;
  syncQueryParam?: boolean;
}

export function isTextSize(value: unknown): value is TextSize {
  return value === 'small' || value === 'default' || value === 'large';
}
