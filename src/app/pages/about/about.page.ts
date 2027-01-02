import { Component, computed, effect, inject } from '@angular/core';
import { MatCell, MatCellDef, MatColumnDef, MatRow, MatRowDef, MatTable } from '@angular/material/table';

import { LanguageService } from '@core/services/language/language.service';
import { SeoService } from '@core/services/seo/seo.service';
import { APP_CORE_CONFIG } from '@core/tokens/app-core-config.token';

import { environment } from '../../../environments/environment';
import { ABOUT_TRANSLATIONS } from './about.i18n';

interface AppInfoTableRow {
  readonly id: string;
  readonly property: string;
  readonly value: string;
}

@Component({
  selector: 'app-about-page',
  imports: [MatTable, MatColumnDef, MatCellDef, MatCell, MatRowDef, MatRow],
  templateUrl: './about.page.html',
  styleUrl: './about.page.scss'
})
export class AboutPage {
  private readonly seoService = inject(SeoService);

  protected readonly appCoreConfig = inject(APP_CORE_CONFIG);
  protected readonly languageService = inject(LanguageService);

  protected readonly appVersion = environment.appVersion;
  protected readonly releaseDate = environment.releaseDate;
  protected readonly isProduction = environment.production;
  protected readonly displayedColumns: readonly string[] = ['property', 'value'];

  protected readonly infoRows = computed<readonly AppInfoTableRow[]>(() => {
    this.languageService.language();

    return [
      {
        id: 'title',
        property: this.languageService.translate('pages.about.info.rows.title'),
        value: this.languageService.translate(this.appCoreConfig.titleKey)
      },
      ...(this.appCoreConfig.appId
        ? [
            {
              id: 'appId',
              property: this.languageService.translate('pages.about.info.rows.appId'),
              value: this.appCoreConfig.appId
            }
          ]
        : []),
      {
        id: 'version',
        property: this.languageService.translate('pages.about.info.rows.version'),
        value: `v${this.appVersion}`
      },
      {
        id: 'releaseDate',
        property: this.languageService.translate('pages.about.info.rows.releaseDate'),
        value: `${this.languageService.formatDate(this.releaseDate, {
          dateStyle: 'medium',
          timeStyle: 'short',
          timeZone: 'UTC'
        })} UTC`
      },
      {
        id: 'build',
        property: this.languageService.translate('pages.about.info.rows.build'),
        value: this.isProduction ? 'Production' : 'Development'
      }
    ];
  });

  constructor() {
    for (const [lang, dict] of Object.entries(ABOUT_TRANSLATIONS)) {
      if (dict) {
        this.languageService.registerTranslations(lang, dict, { merge: true, overwrite: false });
      }
    }

    effect(() => {
      this.languageService.language();
      this.seoService.updatePageMeta({
        titleKey: 'pages.about.title',
        descriptionKey: 'pages.about.description',
        path: '/about',
        jsonLd: {
          webPageType: 'AboutPage',
          breadcrumbs: [
            { labelKey: 'nav.home', path: '/' },
            { labelKey: 'nav.about', path: '/about' }
          ]
        }
      });
    });
  }
}
