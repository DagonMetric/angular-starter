import { Component, computed, effect, inject } from '@angular/core';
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

import type { ColorModeSliceState, LanguageSliceState } from '@config/app-state.config';
import { AppStateService } from '@core/services/app-state/app-state.service';
import type { ColorMode } from '@core/services/color-mode/color-mode.models';
import { LanguageService } from '@core/services/language/language.service';
import { SeoService } from '@core/services/seo/seo.service';
import type { TextSize } from '@core/services/text-size/text-size.models';
import { SITE_CONFIG } from '@core/tokens/site-config.token';

import { HomePlaygroundComponent } from './home-playground.component';

interface AppStateTableRow {
  readonly id: string;
  readonly icon: string;
  readonly property: string;
  readonly value: string;
}

const COLOR_MODE_ICONS: Record<ColorMode, string> = {
  light: 'light_mode',
  dark: 'dark_mode',
  system: 'contrast'
};

@Component({
  selector: 'app-home-page',
  imports: [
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
    MatRow,
    HomePlaygroundComponent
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
  protected readonly textSize = computed<TextSize>(() => this.textSizeSlice() ?? this.siteConfig.defaultTextSize);

  protected readonly displayedColumns: readonly string[] = ['property', 'value'];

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
        value: `${activeOption.nativeLabel} (${langCode})`
      },
      {
        id: 'colorMode',
        icon: 'palette',
        property: this.languageService.translate('appearance.colorMode.label'),
        value: `${this.languageService.translate(`appearance.colorMode.${mode}`)} (${mode})`
      },
      {
        id: 'resolvedColorMode',
        icon: COLOR_MODE_ICONS[resolvedMode],
        property: this.languageService.translate('pages.home.stateSection.rows.resolvedColorMode'),
        value: `${this.languageService.translate(`appearance.colorMode.${resolvedMode}`)} (${resolvedMode})`
      },
      {
        id: 'textSize',
        icon: 'format_size',
        property: this.languageService.translate('appearance.textSize.label'),
        value: `${this.languageService.translate(`appearance.textSize.${size}`)} (${size})`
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
