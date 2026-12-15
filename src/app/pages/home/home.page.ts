import { Component, computed, effect, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import {
  MatCell,
  MatCellDef,
  MatColumnDef,
  MatHeaderCell,
  MatHeaderCellDef,
  MatHeaderRow,
  MatHeaderRowDef,
  MatRow,
  MatRowDef,
  MatTable
} from '@angular/material/table';
import { RouterLink } from '@angular/router';

import type { ColorModeSliceState, LanguageSliceState } from '@config/app-state.config';
import { AppStateService } from '@core/services/app-state/app-state.service';
import { COLOR_MODES, COLOR_MODE_QUERY_PARAM, type ColorMode } from '@core/services/color-mode/color-mode.models';
import { LANGUAGE_QUERY_PARAM } from '@core/services/language/language.models';
import { LanguageService } from '@core/services/language/language.service';
import { SeoService } from '@core/services/seo/seo.service';
import { TEXT_SIZES, TEXT_SIZE_QUERY_PARAM, type TextSize } from '@core/services/text-size/text-size.models';
import { SITE_CONFIG } from '@core/tokens/site-config.token';

interface AppStateTableRow {
  readonly id: string;
  readonly icon: string;
  readonly property: string;
  readonly value: string;
  readonly queryParam: string;
}

const COLOR_MODE_ICONS: Record<ColorMode, string> = {
  light: 'light_mode',
  dark: 'dark_mode',
  system: 'contrast'
};

@Component({
  selector: 'app-home-page',
  imports: [
    RouterLink,
    MatButton,
    MatIcon,
    MatTable,
    MatColumnDef,
    MatHeaderCellDef,
    MatHeaderCell,
    MatCellDef,
    MatCell,
    MatHeaderRowDef,
    MatHeaderRow,
    MatRowDef,
    MatRow
  ],
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss'
})
export class HomePage {
  private readonly seoService = inject(SeoService);

  protected readonly siteConfig = inject(SITE_CONFIG);
  protected readonly appState = inject(AppStateService);
  protected readonly languageService = inject(LanguageService);

  private readonly languageSlice = this.appState.selectSlice<LanguageSliceState>('language');
  private readonly colorModeSlice = this.appState.selectSlice<ColorModeSliceState>('colorMode');
  private readonly textSizeSlice = this.appState.selectSlice<TextSize>('textSize');

  protected readonly language = computed(() => this.languageSlice()?.code ?? this.siteConfig.defaultLanguage);
  protected readonly supportedLanguages = computed(
    () => this.languageSlice()?.supportedLanguages ?? this.siteConfig.supportedLanguages
  );
  protected readonly colorMode = computed<ColorMode>(
    () => this.colorModeSlice()?.mode ?? this.siteConfig.defaultColorMode
  );
  protected readonly textSize = computed<TextSize>(() => this.textSizeSlice() ?? this.siteConfig.defaultTextSize);

  protected readonly displayedColumns: readonly string[] = ['property', 'value', 'queryParam'];
  protected readonly colorModes = COLOR_MODES;
  protected readonly colorModeIcons = COLOR_MODE_ICONS;
  protected readonly textSizes = TEXT_SIZES;

  protected readonly defaultQueryParams = {
    [LANGUAGE_QUERY_PARAM]: this.siteConfig.defaultLanguage,
    [COLOR_MODE_QUERY_PARAM]: this.siteConfig.defaultColorMode,
    [TEXT_SIZE_QUERY_PARAM]: this.siteConfig.defaultTextSize
  };

  protected readonly darkLargeMyanmarQueryParams = {
    [LANGUAGE_QUERY_PARAM]: 'my',
    [COLOR_MODE_QUERY_PARAM]: 'dark',
    [TEXT_SIZE_QUERY_PARAM]: 'large'
  };

  protected readonly stateRows = computed<readonly AppStateTableRow[]>(() => {
    const languageState = this.languageSlice();
    const colorModeState = this.colorModeSlice();
    const langCode = languageState?.code ?? this.siteConfig.defaultLanguage;
    const activeOption = languageState?.activeOption ?? this.siteConfig.supportedLanguages[0];
    const mode = colorModeState?.mode ?? this.siteConfig.defaultColorMode;
    const resolvedMode = colorModeState?.resolvedMode ?? 'light';
    const size = this.textSize();

    return [
      {
        id: 'language',
        icon: 'language',
        property: this.languageService.translate('appearance.language'),
        value: `${activeOption.nativeLabel} (${langCode})`,
        queryParam: `?${LANGUAGE_QUERY_PARAM}=${langCode}`
      },
      {
        id: 'colorMode',
        icon: 'palette',
        property: this.languageService.translate('appearance.colorMode.label'),
        value: `${this.languageService.translate(`appearance.colorMode.${mode}`)} (${mode})`,
        queryParam: `?${COLOR_MODE_QUERY_PARAM}=${mode}`
      },
      {
        id: 'resolvedColorMode',
        icon: COLOR_MODE_ICONS[resolvedMode],
        property: this.languageService.translate('pages.home.stateSection.rows.resolvedColorMode'),
        value: `${this.languageService.translate(`appearance.colorMode.${resolvedMode}`)} (${resolvedMode})`,
        queryParam: '—'
      },
      {
        id: 'textSize',
        icon: 'format_size',
        property: this.languageService.translate('appearance.textSize.label'),
        value: `${this.languageService.translate(`appearance.textSize.${size}`)} (${size})`,
        queryParam: `?${TEXT_SIZE_QUERY_PARAM}=${size}`
      }
    ];
  });

  constructor() {
    effect(() => {
      this.language();
      this.seoService.updatePageMeta({
        titleKey: 'pages.home.title',
        descriptionKey: 'pages.home.description',
        path: '/'
      });
    });
  }
}
