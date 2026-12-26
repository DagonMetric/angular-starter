import { Component, effect, inject } from '@angular/core';

import { LanguageService } from '@core/services/language/language.service';
import { SeoService } from '@core/services/seo/seo.service';

@Component({
  selector: 'app-about-page',
  templateUrl: './about.page.html',
  styleUrl: './about.page.scss'
})
export class AboutPage {
  private readonly seoService = inject(SeoService);

  protected readonly languageService = inject(LanguageService);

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
