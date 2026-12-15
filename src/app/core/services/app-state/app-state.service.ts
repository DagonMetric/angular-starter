import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, PLATFORM_ID, Service, type Signal, computed, inject } from '@angular/core';

import {
  COLOR_MODE_QUERY_PARAM,
  type ColorMode,
  type SetColorModeOptions,
  isColorMode
} from '@core/services/color-mode/color-mode.models';
import { ColorModeService } from '@core/services/color-mode/color-mode.service';
import { LANGUAGE_QUERY_PARAM, type SetLanguageOptions } from '@core/services/language/language.models';
import { LanguageService } from '@core/services/language/language.service';
import {
  type SetTextSizeOptions,
  TEXT_SIZE_QUERY_PARAM,
  type TextSize,
  isTextSize
} from '@core/services/text-size/text-size.models';
import { TextSizeService } from '@core/services/text-size/text-size.service';
import { WINDOW } from '@core/tokens/browser-tokens';
import { SITE_CONFIG } from '@core/tokens/site-config.token';

import type { AppStatePatch, AppStateQueryParams, AppStateSnapshot, AppStateUpdateOptions } from './app-state.models';

@Service()
export class AppStateService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly windowRef = inject(WINDOW);
  private readonly siteConfig = inject(SITE_CONFIG);
  private readonly languageService = inject(LanguageService);
  private readonly colorModeService = inject(ColorModeService);
  private readonly textSizeService = inject(TextSizeService);

  private readonly supportedLanguageCodes = this.siteConfig.supportedLanguages.map((lang) => lang.code);
  private readonly colorModeStorageKey = `${this.siteConfig.storagePrefix}color-mode`;
  private readonly textSizeStorageKey = `${this.siteConfig.storagePrefix}text-size`;
  private readonly languageStorageKey = `${this.siteConfig.storagePrefix}language`;

  readonly language = this.languageService.language;
  readonly activeLanguageOption = this.languageService.activeLanguageOption;
  readonly supportedLanguages = this.languageService.supportedLanguages;
  readonly colorMode = this.colorModeService.mode;
  readonly resolvedColorMode = this.colorModeService.resolvedMode;
  readonly textSize = this.textSizeService.textSize;

  readonly state = computed<AppStateSnapshot>(() => ({
    language: this.language(),
    activeLanguageOption: this.activeLanguageOption(),
    colorMode: this.colorMode(),
    resolvedColorMode: this.resolvedColorMode(),
    textSize: this.textSize()
  }));

  constructor() {
    this.listenToCrossTabStorage();
  }

  select<T>(selector: (state: AppStateSnapshot) => T): Signal<T> {
    return computed(() => selector(this.state()));
  }

  patchState(patch: AppStatePatch, options?: AppStateUpdateOptions): void {
    if (patch.colorMode !== undefined) {
      this.colorModeService.setMode(patch.colorMode, {
        persist: options?.persist,
        syncQueryParam: options?.syncQueryParam
      });
    }

    if (patch.textSize !== undefined) {
      this.textSizeService.setTextSize(patch.textSize, {
        persist: options?.persist,
        syncQueryParam: options?.syncQueryParam
      });
    }

    if (patch.language !== undefined) {
      this.languageService.setLanguage(patch.language, {
        persist: options?.persist,
        syncQueryParam: options?.syncQueryParam,
        navigate: options?.navigateLanguage
      });
    }
  }

  setLanguage(code: string, options?: SetLanguageOptions): void {
    this.languageService.setLanguage(code, options);
  }

  setColorMode(mode: ColorMode, options?: SetColorModeOptions): void {
    this.colorModeService.setMode(mode, options);
  }

  cycleColorMode(options?: SetColorModeOptions): void {
    this.colorModeService.cycleMode(options);
  }

  setTextSize(size: TextSize, options?: SetTextSizeOptions): void {
    this.textSizeService.setTextSize(size, options);
  }

  cycleTextSize(options?: SetTextSizeOptions): void {
    this.textSizeService.cycleTextSize(options);
  }

  reset(options?: AppStateUpdateOptions): void {
    this.patchState(
      {
        language: this.siteConfig.defaultLanguage,
        colorMode: this.siteConfig.defaultColorMode,
        textSize: this.siteConfig.defaultTextSize
      },
      options
    );
  }

  toQueryParams(): AppStateQueryParams {
    return {
      [LANGUAGE_QUERY_PARAM]: this.language(),
      [COLOR_MODE_QUERY_PARAM]: this.colorMode(),
      [TEXT_SIZE_QUERY_PARAM]: this.textSize()
    };
  }

  private listenToCrossTabStorage(): void {
    if (
      !isPlatformBrowser(this.platformId) ||
      !this.windowRef ||
      typeof this.windowRef.addEventListener !== 'function'
    ) {
      return;
    }

    const onStorage = (event: StorageEvent): void => {
      if (!event.key || event.newValue === null) {
        return;
      }

      if (event.key === this.colorModeStorageKey && isColorMode(event.newValue)) {
        this.colorModeService.setMode(event.newValue, { persist: false, syncQueryParam: false });
      } else if (event.key === this.textSizeStorageKey && isTextSize(event.newValue)) {
        this.textSizeService.setTextSize(event.newValue, { persist: false, syncQueryParam: false });
      } else if (event.key === this.languageStorageKey && this.supportedLanguageCodes.includes(event.newValue)) {
        this.languageService.setLanguage(event.newValue, {
          persist: false,
          navigate: false,
          syncQueryParam: false
        });
      }
    };

    this.windowRef.addEventListener('storage', onStorage);
    this.destroyRef.onDestroy(() => {
      this.windowRef?.removeEventListener('storage', onStorage);
    });
  }
}
