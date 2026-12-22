import { Component, effect, inject } from '@angular/core';

import { LanguageService } from '@core/services/language/language.service';
import { SeoService } from '@core/services/seo/seo.service';

@Component({
  selector: 'app-terms-page',
  templateUrl: './terms.page.html',
  styleUrl: './terms.page.scss'
})
export class TermsPage {
  private readonly seoService = inject(SeoService);

  protected readonly languageService = inject(LanguageService);

  constructor() {
    effect(() => {
      this.languageService.language();
      this.seoService.updatePageMeta({
        titleKey: 'pages.terms.title',
        descriptionKey: 'pages.terms.description',
        path: '/terms',
        jsonLd: {
          breadcrumbs: [
            { labelKey: 'nav.home', path: '/' },
            { labelKey: 'nav.terms', path: '/terms' }
          ]
        }
      });
    });
  }
}
