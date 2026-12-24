import { Component, computed, effect, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatRadioButton, MatRadioGroup } from '@angular/material/radio';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatSlideToggle } from '@angular/material/slide-toggle';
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
import { COLOR_MODES, type ColorMode } from '@core/services/color-mode/color-mode.models';
import { ColorModeService } from '@core/services/color-mode/color-mode.service';
import { LanguageService } from '@core/services/language/language.service';
import { SeoService } from '@core/services/seo/seo.service';
import { TEXT_SIZES, type TextSize } from '@core/services/text-size/text-size.models';
import { TextSizeService } from '@core/services/text-size/text-size.service';
import {
  type FooterLinksPosition,
  type LogoColorMode,
  SITE_CONFIG,
  type SecondaryToolbarNavPosition,
  type TopNavLocation,
  type TopNavigationTextColorMode,
  type TopToolbarBrandPosition,
  type TopToolbarNavPosition,
  type TopToolbarTitleMobileMode
} from '@core/tokens/site-config.token';
import {
  StarterLayoutConfigService,
  type StarterLayoutOverrides
} from '@layouts/starter-layout/starter-layout-config.service';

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
    RouterLink,
    MatButton,
    MatFormField,
    MatLabel,
    MatIcon,
    MatOption,
    MatRadioGroup,
    MatRadioButton,
    MatSelect,
    MatSlideToggle,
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
  protected readonly colorModeService = inject(ColorModeService);
  protected readonly textSizeService = inject(TextSizeService);
  protected readonly layoutConfig = inject(StarterLayoutConfigService);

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

  protected readonly displayedColumns: readonly string[] = ['property', 'value'];
  protected readonly colorModes = COLOR_MODES;
  protected readonly colorModeIcons = COLOR_MODE_ICONS;
  protected readonly textSizes = TEXT_SIZES;

  protected readonly brandPositions: readonly TopToolbarBrandPosition[] = [
    'toolbar-left',
    'beside-content-container',
    'content-container-left',
    'cross-content-container'
  ];
  protected readonly titleMobileModes: readonly TopToolbarTitleMobileMode[] = ['marquee', 'ellipsis'];
  protected readonly textColorModes: readonly TopNavigationTextColorMode[] = ['default', 'muted'];
  protected readonly navLocations: readonly TopNavLocation[] = ['topToolbar', 'secondaryToolbar', 'none'];
  protected readonly topToolbarNavPositions: readonly TopToolbarNavPosition[] = [
    'content-container-left',
    'content-container-right'
  ];
  protected readonly secondaryToolbarNavPositions: readonly SecondaryToolbarNavPosition[] = [
    'toolbar-left',
    'content-container-left'
  ];
  protected readonly footerLinksPositions: readonly FooterLinksPosition[] = ['left', 'right'];
  protected readonly logoColorModes: readonly LogoColorMode[] = ['original', 'monochrome'];

  protected readonly defaultQueryParams = {
    [this.languageService.queryParam]: this.siteConfig.defaultLanguage,
    [this.colorModeService.queryParam]: this.siteConfig.defaultColorMode,
    [this.textSizeService.queryParam]: this.siteConfig.defaultTextSize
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

  protected updateLayout(partial: StarterLayoutOverrides): void {
    this.layoutConfig.patch(partial);
  }

  protected resetLayout(): void {
    this.layoutConfig.reset();
  }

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
