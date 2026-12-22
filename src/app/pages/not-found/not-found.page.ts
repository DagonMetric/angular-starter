import { Component, effect, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

import { LanguageService } from '@core/services/language/language.service';
import { LocalizedRoutePipe } from '@core/services/language/localized-route.pipe';
import { SeoService } from '@core/services/seo/seo.service';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink, MatButton, MatIcon, LocalizedRoutePipe],
  templateUrl: './not-found.page.html',
  styleUrl: './not-found.page.scss'
})
export class NotFoundPage {
  private readonly seoService = inject(SeoService);

  protected readonly languageService = inject(LanguageService);

  constructor() {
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
