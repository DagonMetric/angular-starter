import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Component, DestroyRef, PLATFORM_ID, afterNextRender, computed, effect, inject, signal } from '@angular/core';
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
import type { ColorMode } from '@core/services/color-mode/color-mode.models';
import { LanguageService } from '@core/services/language/language.service';
import { SeoService } from '@core/services/seo/seo.service';
import type { TextSize } from '@core/services/text-size/text-size.models';
import { SITE_CONFIG } from '@core/tokens/site-config.token';

import { environment } from '../../../environments/environment';
import { HomePlaygroundComponent } from './home-playground.component';
import { HOME_TRANSLATIONS } from './home.i18n';

interface AppStateTableRow {
  readonly id: string;
  readonly icon: string;
  readonly property: string;
  readonly value: string;
}

interface AppInfoTableRow {
  readonly id: string;
  readonly property: string;
  readonly value: string;
}

interface HomeTocItem {
  readonly id: string;
  readonly label: string;
  readonly level: 2 | 3;
}

const HOME_TOC_ENTRIES: readonly { readonly id: string; readonly labelKey: string; readonly level: 2 | 3 }[] = [
  { id: 'playground-heading', labelKey: 'pages.home.playground.heading', level: 2 },
  { id: 'preferences-heading', labelKey: 'pages.home.preferences.heading', level: 3 },
  { id: 'site-term-heading', labelKey: 'pages.home.siteTerm.heading', level: 3 },
  { id: 'layout-adjustments-heading', labelKey: 'pages.home.layoutAdjustments.heading', level: 3 },
  { id: 'app-state-heading', labelKey: 'pages.home.stateSection.heading', level: 2 },
  { id: 'app-info-heading', labelKey: 'pages.home.infoSection.heading', level: 2 }
];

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
    RouterLink,
    HomePlaygroundComponent
  ],
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss'
})
export class HomePage {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly seoService = inject(SeoService);

  protected readonly siteConfig = inject(SITE_CONFIG);
  protected readonly appState = inject(AppStateService);
  protected readonly languageService = inject(LanguageService);

  protected readonly activeTocId = signal('');

  private readonly languageSlice = this.appState.selectSlice<LanguageSliceState>('language');
  private readonly colorModeSlice = this.appState.selectSlice<ColorModeSliceState>('colorMode');
  private readonly textSizeSlice = this.appState.selectSlice<TextSize>('textSize');

  protected readonly language = computed(() => this.languageSlice()?.code ?? this.siteConfig.defaultLanguage);
  protected readonly textSize = computed<TextSize>(() => this.textSizeSlice() ?? this.siteConfig.defaultTextSize);

  protected readonly appVersion = environment.appVersion;
  protected readonly releaseDate = environment.releaseDate;
  protected readonly isProduction = environment.production;
  protected readonly displayedColumns: readonly string[] = ['property', 'value'];

  protected readonly tocHeading = computed(() => {
    this.language();
    return this.languageService.translate('pages.home.toc.heading');
  });

  protected readonly tocItems = computed<readonly HomeTocItem[]>(() => {
    this.language();
    return HOME_TOC_ENTRIES.map((entry) => ({
      id: entry.id,
      label: this.languageService.translate(entry.labelKey),
      level: entry.level
    }));
  });

  protected readonly infoRows = computed<readonly AppInfoTableRow[]>(() => {
    this.language();

    return [
      {
        id: 'title',
        property: this.languageService.translate('pages.home.infoSection.rows.title'),
        value: this.languageService.translate(this.siteConfig.titleKey)
      },
      ...(this.siteConfig.appId
        ? [
            {
              id: 'appId',
              property: this.languageService.translate('pages.home.infoSection.rows.appId'),
              value: this.siteConfig.appId
            }
          ]
        : []),
      {
        id: 'version',
        property: this.languageService.translate('pages.home.infoSection.rows.version'),
        value: `v${this.appVersion}`
      },
      {
        id: 'releaseDate',
        property: this.languageService.translate('pages.home.infoSection.rows.releaseDate'),
        value: `${this.languageService.formatDate(this.releaseDate, {
          dateStyle: 'medium',
          timeStyle: 'short',
          timeZone: 'UTC'
        })} UTC`
      },
      {
        id: 'build',
        property: this.languageService.translate('pages.home.infoSection.rows.build'),
        value: this.isProduction ? 'Production' : 'Development'
      }
    ];
  });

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
    for (const [lang, dict] of Object.entries(HOME_TRANSLATIONS)) {
      if (dict) {
        this.languageService.registerTranslations(lang, dict, { merge: true, overwrite: false });
      }
    }

    effect(() => {
      this.language();
      this.seoService.updatePageMeta({
        titleKey: 'pages.home.title',
        descriptionKey: 'pages.home.description',
        path: '/'
      });
    });

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') {
        return;
      }

      const mainEl = this.document.getElementById('main-content');
      const resolvedScrollMargin = mainEl ? Number.parseFloat(getComputedStyle(mainEl).scrollMarginTop) : Number.NaN;
      const topOffsetPx =
        Number.isFinite(resolvedScrollMargin) && resolvedScrollMargin > 0 ? resolvedScrollMargin + 16 : 120;

      const observed = new Set<Element>();
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting && entry.target.id) {
              this.activeTocId.set(entry.target.id);
              break;
            }
          }
        },
        {
          rootMargin: `-${String(Math.round(topOffsetPx))}px 0px -65% 0px`,
          threshold: 0
        }
      );

      const observeHeadings = (): void => {
        for (const item of HOME_TOC_ENTRIES) {
          const headingEl = this.document.getElementById(item.id);
          if (headingEl && !observed.has(headingEl)) {
            observed.add(headingEl);
            observer.observe(headingEl);
          }
        }
      };

      observeHeadings();

      // Re-check once after idle hydration when deferred playground headings mount in CSR
      let mutationObserver: MutationObserver | null = null;
      if (observed.size < HOME_TOC_ENTRIES.length && typeof MutationObserver !== 'undefined' && mainEl) {
        mutationObserver = new MutationObserver(() => {
          observeHeadings();
          if (observed.size >= HOME_TOC_ENTRIES.length) {
            mutationObserver?.disconnect();
            mutationObserver = null;
          }
        });
        mutationObserver.observe(mainEl, { childList: true, subtree: true });
      }

      this.destroyRef.onDestroy(() => {
        observer.disconnect();
        mutationObserver?.disconnect();
      });
    });
  }

  protected onTocLinkClick(event: MouseEvent, sectionId: string): void {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    this.activeTocId.set(sectionId);
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const headingEl = this.document.getElementById(sectionId);
    if (headingEl && typeof headingEl.scrollIntoView === 'function') {
      headingEl.scrollIntoView({ block: 'start' });
      if (!headingEl.hasAttribute('tabindex')) {
        headingEl.setAttribute('tabindex', '-1');
      }
      headingEl.focus({ preventScroll: true });
    }
  }
}
