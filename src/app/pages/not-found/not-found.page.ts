import { Component, RESPONSE_INIT, effect, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

import { LanguageService } from '@core/services/language/language.service';
import { LocalizedRoutePipe } from '@core/services/language/localized-route.pipe';
import { SeoService } from '@core/services/seo/seo.service';

import { NOT_FOUND_TRANSLATIONS } from './not-found.i18n';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink, MatButton, MatIcon, LocalizedRoutePipe],
  templateUrl: './not-found.page.html',
  styleUrl: './not-found.page.scss'
})
export class NotFoundPage {
  private readonly seoService = inject(SeoService);
  private readonly responseInit = inject(RESPONSE_INIT, { optional: true });

  protected readonly languageService = inject(LanguageService);

  constructor() {
    if (this.responseInit) {
      this.responseInit.status = 404;
      this.responseInit.statusText = 'Not Found';
    }
    for (const [lang, dict] of Object.entries(NOT_FOUND_TRANSLATIONS)) {
      if (dict) {
        this.languageService.registerTranslations(lang, dict, { merge: true, overwrite: false });
      }
    }

    effect(() => {
      this.languageService.language();
      this.seoService.updatePageMeta({
        titleKey: 'pages.notFound.title',
        descriptionKey: 'pages.notFound.description',
        path: '/404',
        noIndex: true,
        openGraph: false,
        jsonLd: false
      });
    });
  }
}
