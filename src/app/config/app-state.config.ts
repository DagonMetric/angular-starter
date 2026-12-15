import { type Provider, computed, inject } from '@angular/core';

import { type AppStateUpdateOptions, provideAppStateSlice } from '@core/services/app-state/app-state.models';
import {
  COLOR_MODE_QUERY_PARAM,
  type ColorMode,
  type ResolvedColorMode,
  isColorMode
} from '@core/services/color-mode/color-mode.models';
import { ColorModeService } from '@core/services/color-mode/color-mode.service';
import { LANGUAGE_QUERY_PARAM } from '@core/services/language/language.models';
import { LanguageService } from '@core/services/language/language.service';
import { TEXT_SIZE_QUERY_PARAM, type TextSize, isTextSize } from '@core/services/text-size/text-size.models';
import { TextSizeService } from '@core/services/text-size/text-size.service';
import { SITE_CONFIG, type SiteLanguageOption } from '@core/tokens/site-config.token';

export interface LanguageSliceState {
  readonly code: string;
  readonly activeOption: SiteLanguageOption;
  readonly supportedLanguages: readonly SiteLanguageOption[];
}

export interface ColorModeSliceState {
  readonly mode: ColorMode;
  readonly resolvedMode: ResolvedColorMode;
}

export function provideAppStateSlices(): Provider[] {
  return [
    provideAppStateSlice<LanguageSliceState, string>(() => {
      const languageService = inject(LanguageService);
      const siteConfig = inject(SITE_CONFIG);
      const storageKey = `${siteConfig.storagePrefix}language`;
      const supportedCodes = siteConfig.supportedLanguages.map((lang) => lang.code);

      return {
        key: 'language',
        value: computed<LanguageSliceState>(() => ({
          code: languageService.language(),
          activeOption: languageService.activeLanguageOption(),
          supportedLanguages: languageService.supportedLanguages
        })),
        patch: (code: string, options?: AppStateUpdateOptions): void => {
          languageService.setLanguage(code, {
            persist: options?.persist,
            syncQueryParam: options?.syncQueryParam,
            navigate: options?.navigate
          });
        },
        reset: (options?: AppStateUpdateOptions): void => {
          languageService.setLanguage(siteConfig.defaultLanguage, {
            persist: options?.persist,
            syncQueryParam: options?.syncQueryParam,
            navigate: options?.navigate
          });
        },
        toQueryParams: () => ({
          [LANGUAGE_QUERY_PARAM]: languageService.language()
        }),
        syncFromStorage: (key: string, newValue: string): void => {
          if (key === storageKey && supportedCodes.includes(newValue)) {
            languageService.setLanguage(newValue, {
              persist: false,
              navigate: false,
              syncQueryParam: false
            });
          }
        }
      };
    }),
    provideAppStateSlice<ColorModeSliceState, ColorMode>(() => {
      const colorModeService = inject(ColorModeService);
      const siteConfig = inject(SITE_CONFIG);
      const storageKey = `${siteConfig.storagePrefix}color-mode`;

      return {
        key: 'colorMode',
        value: computed<ColorModeSliceState>(() => ({
          mode: colorModeService.mode(),
          resolvedMode: colorModeService.resolvedMode()
        })),
        patch: (mode: ColorMode, options?: AppStateUpdateOptions): void => {
          if (isColorMode(mode)) {
            colorModeService.setMode(mode, {
              persist: options?.persist,
              syncQueryParam: options?.syncQueryParam
            });
          }
        },
        reset: (options?: AppStateUpdateOptions): void => {
          colorModeService.setMode(siteConfig.defaultColorMode, {
            persist: options?.persist,
            syncQueryParam: options?.syncQueryParam
          });
        },
        toQueryParams: () => ({
          [COLOR_MODE_QUERY_PARAM]: colorModeService.mode()
        }),
        syncFromStorage: (key: string, newValue: string): void => {
          if (key === storageKey && isColorMode(newValue)) {
            colorModeService.setMode(newValue, {
              persist: false,
              syncQueryParam: false
            });
          }
        }
      };
    }),
    provideAppStateSlice<TextSize>(() => {
      const textSizeService = inject(TextSizeService);
      const siteConfig = inject(SITE_CONFIG);
      const storageKey = `${siteConfig.storagePrefix}text-size`;

      return {
        key: 'textSize',
        value: textSizeService.textSize,
        patch: (size: TextSize, options?: AppStateUpdateOptions): void => {
          if (isTextSize(size)) {
            textSizeService.setTextSize(size, {
              persist: options?.persist,
              syncQueryParam: options?.syncQueryParam
            });
          }
        },
        reset: (options?: AppStateUpdateOptions): void => {
          textSizeService.setTextSize(siteConfig.defaultTextSize, {
            persist: options?.persist,
            syncQueryParam: options?.syncQueryParam
          });
        },
        toQueryParams: () => ({
          [TEXT_SIZE_QUERY_PARAM]: textSizeService.textSize()
        }),
        syncFromStorage: (key: string, newValue: string): void => {
          if (key === storageKey && isTextSize(newValue)) {
            textSizeService.setTextSize(newValue, {
              persist: false,
              syncQueryParam: false
            });
          }
        }
      };
    })
  ];
}
