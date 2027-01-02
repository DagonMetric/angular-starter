import type { Direction } from '@angular/cdk/bidi';
import { type Provider, computed, inject } from '@angular/core';

import { type AppStateUpdateOptions, provideAppStateSlice } from '@core/services/app-state/app-state.models';
import { type ColorMode, type ResolvedColorMode, isColorMode } from '@core/services/color-mode/color-mode.models';
import { ColorModeService } from '@core/services/color-mode/color-mode.service';
import { LanguageService } from '@core/services/language/language.service';
import { type TextSize, isTextSize } from '@core/services/text-size/text-size.models';
import { TextSizeService } from '@core/services/text-size/text-size.service';
import { APP_CORE_CONFIG, type SiteLanguageOption } from '@core/tokens/app-core-config.token';

export interface LanguageSliceState {
  readonly code: string;
  readonly direction: Direction;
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
      const appCoreConfig = inject(APP_CORE_CONFIG);

      return {
        key: 'language',
        value: computed<LanguageSliceState>(() => ({
          code: languageService.language(),
          direction: languageService.direction(),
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
          languageService.setLanguage(appCoreConfig.defaultLanguage, {
            persist: options?.persist,
            syncQueryParam: options?.syncQueryParam,
            navigate: options?.navigate
          });
        },
        toQueryParams: () => ({
          [languageService.queryParam]: languageService.language()
        }),
        syncFromStorage: (key: string, newValue: string): void => {
          if (key === languageService.storageKey) {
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
      const appCoreConfig = inject(APP_CORE_CONFIG);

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
          colorModeService.setMode(appCoreConfig.defaultColorMode, {
            persist: options?.persist,
            syncQueryParam: options?.syncQueryParam
          });
        },
        toQueryParams: () => ({
          [colorModeService.queryParam]: colorModeService.mode()
        }),
        syncFromStorage: (key: string, newValue: string): void => {
          if (key === colorModeService.storageKey && isColorMode(newValue)) {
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
      const appCoreConfig = inject(APP_CORE_CONFIG);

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
          textSizeService.setTextSize(appCoreConfig.defaultTextSize, {
            persist: options?.persist,
            syncQueryParam: options?.syncQueryParam
          });
        },
        toQueryParams: () => ({
          [textSizeService.queryParam]: textSizeService.textSize()
        }),
        syncFromStorage: (key: string, newValue: string): void => {
          if (key === textSizeService.storageKey && isTextSize(newValue)) {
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
