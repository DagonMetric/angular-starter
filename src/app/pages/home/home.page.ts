import { Component, effect, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatCard, MatCardContent, MatCardHeader, MatCardTitle } from '@angular/material/card';
import { MatIcon } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

import { ColorModeService } from '@core/services/color-mode/color-mode.service';
import { LanguageService } from '@core/services/language/language.service';
import { LocalizedRoutePipe } from '@core/services/language/localized-route.pipe';
import { SeoService } from '@core/services/seo/seo.service';
import { TextSizeService } from '@core/services/text-size/text-size.service';
import { SITE_CONFIG } from '@core/tokens/site-config.token';

@Component({
  selector: 'app-home-page',
  imports: [RouterLink, MatButton, MatCard, MatCardHeader, MatCardTitle, MatCardContent, MatIcon, LocalizedRoutePipe],
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss'
})
export class HomePage {
  private readonly seoService = inject(SeoService);

  protected readonly siteConfig = inject(SITE_CONFIG);
  protected readonly languageService = inject(LanguageService);
  protected readonly colorModeService = inject(ColorModeService);
  protected readonly textSizeService = inject(TextSizeService);

  constructor() {
    effect(() => {
      this.languageService.language();
      this.seoService.updatePageMeta({
        titleKey: 'pages.home.title',
        descriptionKey: 'pages.home.description',
        path: '/'
      });
    });
  }
}
