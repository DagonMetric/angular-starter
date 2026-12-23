import { Component, computed, effect, inject } from '@angular/core';
import { MatCell, MatCellDef, MatColumnDef, MatRow, MatRowDef, MatTable } from '@angular/material/table';

import { LanguageService } from '@core/services/language/language.service';
import { SeoService } from '@core/services/seo/seo.service';
import { SITE_CONFIG } from '@core/tokens/site-config.token';

import { environment } from '../../../environments/environment';

interface AboutInfoRow {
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

  protected readonly siteConfig = inject(SITE_CONFIG);
  protected readonly languageService = inject(LanguageService);

  protected readonly appVersion = environment.appVersion;
  protected readonly releaseDate = environment.releaseDate;
  protected readonly isProduction = environment.production;
  protected readonly displayedColumns: readonly string[] = ['property', 'value'];

  protected readonly infoRows = computed<readonly AboutInfoRow[]>(() => {
    this.languageService.language();

    return [
      {
        id: 'title',
        property: this.languageService.translate('common.title'),
        value: this.languageService.translate(this.siteConfig.titleKey)
      },
      ...(this.siteConfig.appId
        ? [
            {
              id: 'appId',
              property: this.languageService.translate('common.appId'),
              value: this.siteConfig.appId
            }
          ]
        : []),
      {
        id: 'version',
        property: this.languageService.translate('common.version'),
        value: `v${this.appVersion}`
      },
      {
        id: 'releaseDate',
        property: this.languageService.translate('common.releaseDate'),
        value: `${this.languageService.formatDate(this.releaseDate, {
          dateStyle: 'medium',
          timeStyle: 'short',
          timeZone: 'UTC'
        })} UTC`
      },
      {
        id: 'build',
        property: this.languageService.translate('common.build'),
        value: this.isProduction ? 'Production' : 'Development'
      }
    ];
  });

  constructor() {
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
