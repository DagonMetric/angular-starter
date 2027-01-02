import { Component, computed, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatRadioButton, MatRadioGroup } from '@angular/material/radio';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import { RouterLink } from '@angular/router';

import type { ColorModeSliceState, LanguageSliceState } from '@config/app-state.config';
import { AppStateService } from '@core/services/app-state/app-state.service';
import { COLOR_MODES, type ColorMode } from '@core/services/color-mode/color-mode.models';
import { ColorModeService } from '@core/services/color-mode/color-mode.service';
import { LanguageService } from '@core/services/language/language.service';
import { TEXT_SIZES, type TextSize } from '@core/services/text-size/text-size.models';
import { TextSizeService } from '@core/services/text-size/text-size.service';
import {
  APP_CORE_CONFIG,
  DEFAULT_SITE_TERM_LABEL,
  type LogoColorMode,
  SITE_TERMS,
  type SecondaryToolbarNavPosition,
  type SiteTerm,
  type ToolbarStickyMode,
  type TopNavLocation,
  type TopNavMobileBreakpoint,
  type TopNavMobileMode,
  type TopNavigationTextColorMode,
  type TopToolbarBrandPosition,
  type TopToolbarCompactLogoBreakpoint,
  type TopToolbarLogoSheenCount,
  type TopToolbarNavPosition,
  type TopToolbarTitleMobileMode
} from '@core/tokens/app-core-config.token';
import {
  StarterLayoutConfigService,
  type StarterLayoutOverrides
} from '@layouts/starter-layout/starter-layout-config.service';

const COLOR_MODE_ICONS: Record<ColorMode, string> = {
  light: 'light_mode',
  dark: 'dark_mode',
  system: 'contrast'
};

@Component({
  selector: 'app-home-playground',
  imports: [
    RouterLink,
    MatButton,
    MatFormField,
    MatLabel,
    MatIcon,
    MatOption,
    MatRadioGroup,
    MatRadioButton,
    MatSelect,
    MatSlideToggle
  ],
  templateUrl: './home-playground.component.html',
  styleUrl: './home-playground.component.scss'
})
export class HomePlaygroundComponent {
  protected readonly appCoreConfig = inject(APP_CORE_CONFIG);
  protected readonly appState = inject(AppStateService);
  protected readonly languageService = inject(LanguageService);
  protected readonly colorModeService = inject(ColorModeService);
  protected readonly textSizeService = inject(TextSizeService);
  protected readonly layoutConfig = inject(StarterLayoutConfigService);

  private readonly languageSlice = this.appState.selectSlice<LanguageSliceState>('language');
  private readonly colorModeSlice = this.appState.selectSlice<ColorModeSliceState>('colorMode');
  private readonly textSizeSlice = this.appState.selectSlice<TextSize>('textSize');

  protected readonly language = computed(() => this.languageSlice()?.code ?? this.appCoreConfig.defaultLanguage);
  protected readonly supportedLanguages = computed(
    () => this.languageSlice()?.supportedLanguages ?? this.appCoreConfig.supportedLanguages
  );
  protected readonly colorMode = computed<ColorMode>(
    () => this.colorModeSlice()?.mode ?? this.appCoreConfig.defaultColorMode
  );
  protected readonly textSize = computed<TextSize>(() => this.textSizeSlice() ?? this.appCoreConfig.defaultTextSize);

  protected readonly colorModes = COLOR_MODES;
  protected readonly colorModeIcons = COLOR_MODE_ICONS;
  protected readonly textSizes = TEXT_SIZES;
  protected readonly siteTerms = SITE_TERMS;

  protected readonly brandPositions: readonly TopToolbarBrandPosition[] = [
    'toolbar-left',
    'beside-content-container',
    'content-container-left',
    'cross-content-container'
  ];
  protected readonly titleMobileModes: readonly TopToolbarTitleMobileMode[] = ['marquee', 'ellipsis'];
  protected readonly textColorModes: readonly TopNavigationTextColorMode[] = ['default', 'muted'];
  protected readonly navLocations: readonly TopNavLocation[] = ['topToolbar', 'secondaryToolbar', 'none'];
  protected readonly mobileNavModes: readonly TopNavMobileMode[] = ['scroll', 'menu', 'secondaryToolbar'];
  protected readonly mobileNavBreakpoints: readonly TopNavMobileBreakpoint[] = ['tablet', 'desktop'];
  protected readonly compactLogoBreakpoints: readonly TopToolbarCompactLogoBreakpoint[] = ['none', 'tablet', 'desktop'];
  protected readonly logoSheenCounts: readonly TopToolbarLogoSheenCount[] = [0, 1, 2, 3];
  protected readonly topToolbarNavPositions: readonly TopToolbarNavPosition[] = [
    'content-container-left',
    'content-container-right'
  ];
  protected readonly secondaryToolbarNavPositions: readonly SecondaryToolbarNavPosition[] = [
    'toolbar-left',
    'content-container-left'
  ];
  protected readonly toolbarStickyModes: readonly ToolbarStickyMode[] = [true, 'scroll-up', false];
  protected readonly toolbarMobileStickyModes: readonly (ToolbarStickyMode | null)[] = [null, true, 'scroll-up', false];
  protected readonly logoColorModes: readonly LogoColorMode[] = ['original', 'monochrome'];
  protected readonly hasBrandLogo = Boolean(this.appCoreConfig.layout?.logo || this.appCoreConfig.layout?.wordMarkLogo);

  protected readonly defaultQueryParams = {
    [this.languageService.queryParam]: this.appCoreConfig.defaultLanguage,
    [this.colorModeService.queryParam]: this.appCoreConfig.defaultColorMode,
    [this.textSizeService.queryParam]: this.appCoreConfig.defaultTextSize
  };

  protected readonly darkLargeMyanmarQueryParams = {
    [this.languageService.queryParam]: 'my',
    [this.colorModeService.queryParam]: 'dark',
    [this.textSizeService.queryParam]: 'large'
  };

  protected readonly lightSmallEnglishQueryParams = {
    [this.languageService.queryParam]: 'en',
    [this.colorModeService.queryParam]: 'light',
    [this.textSizeService.queryParam]: 'small'
  };

  protected buildQueryParam(key: string, value: string): Record<string, string> {
    return { [key]: value };
  }

  protected selectLanguage(code: string): void {
    this.languageService.setLanguage(code);
  }

  protected selectColorMode(mode: ColorMode): void {
    this.colorModeService.setMode(mode);
  }

  protected selectTextSize(size: TextSize): void {
    this.textSizeService.setTextSize(size);
  }

  protected siteTermOptionLabel(term: SiteTerm): string {
    const labelConfig = this.appCoreConfig.siteTermLabel ?? DEFAULT_SITE_TERM_LABEL;
    const key = term === 'app' ? labelConfig.appNameKey : labelConfig.websiteNameKey;
    const localized = this.languageService.translate(key, undefined, term);
    return localized.toLowerCase() === term.toLowerCase() ? localized : `${localized} (${term})`;
  }

  protected selectSiteTerm(term: SiteTerm): void {
    this.languageService.setSiteTerm(term);
  }

  protected resetSiteTerm(): void {
    this.languageService.resetSiteTerm();
  }

  protected updateLayout(partial: StarterLayoutOverrides): void {
    this.layoutConfig.patch(partial);
  }

  protected resetLayout(): void {
    this.layoutConfig.reset();
  }
}
