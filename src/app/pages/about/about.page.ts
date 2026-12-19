import { Component, effect, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

import { LanguageService } from '@core/services/language/language.service';
import { LocalizedRoutePipe } from '@core/services/language/localized-route.pipe';
import { SeoService } from '@core/services/seo/seo.service';
import { SITE_CONFIG } from '@core/tokens/site-config.token';

import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-about-page',
  imports: [RouterLink, MatButton, MatIcon, LocalizedRoutePipe],
  templateUrl: './about.page.html',
  styleUrl: './about.page.scss'
})
export class AboutPage {
  private readonly seoService = inject(SeoService);

  protected readonly siteConfig = inject(SITE_CONFIG);
  protected readonly languageService = inject(LanguageService);
  protected readonly appVersion = environment.appVersion;

  constructor() {
    effect(() => {
      this.languageService.language();
      this.seoService.updatePageMeta({
        titleKey: 'pages.about.title',
        descriptionKey: 'pages.about.description',
        path: '/about'
      });
    });
  }
}
