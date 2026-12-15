import type { ColorMode, ResolvedColorMode } from '@core/services/color-mode/color-mode.models';
import type { TextSize } from '@core/services/text-size/text-size.models';
import type { SiteLanguageOption } from '@core/tokens/site-config.token';

export interface AppStateSnapshot {
  readonly language: string;
  readonly activeLanguageOption: SiteLanguageOption;
  readonly colorMode: ColorMode;
  readonly resolvedColorMode: ResolvedColorMode;
  readonly textSize: TextSize;
}

export interface AppStatePatch {
  readonly language?: string;
  readonly colorMode?: ColorMode;
  readonly textSize?: TextSize;
}

export interface AppStateUpdateOptions {
  persist?: boolean;
  syncQueryParam?: boolean;
  navigateLanguage?: boolean;
}

export interface AppStateQueryParams {
  readonly lang: string;
  readonly colorMode: ColorMode;
  readonly textSize: TextSize;
}
