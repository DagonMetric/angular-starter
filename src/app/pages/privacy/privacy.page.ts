import { Component, effect, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';

import { CookieConsentService } from '@core/services/cookie-consent/cookie-consent.service';
import { LanguageService } from '@core/services/language/language.service';
import { SeoService } from '@core/services/seo/seo.service';

import { PRIVACY_TRANSLATIONS } from './privacy.i18n';

@Component({
  selector: 'app-privacy-page',
  imports: [MatButton],
  templateUrl: './privacy.page.html',
  styleUrl: './privacy.page.scss'
})
export class PrivacyPage {
  private readonly seoService = inject(SeoService);

  protected readonly languageService = inject(LanguageService);
  protected readonly cookieConsentService = inject(CookieConsentService);

  constructor() {
    for (const [lang, dict] of Object.entries(PRIVACY_TRANSLATIONS)) {
      if (dict) {
        this.languageService.registerTranslations(lang, dict, { merge: true, overwrite: false });
      }
    }

    effect(() => {
      this.languageService.language();
      this.seoService.updatePageMeta({
        titleKey: 'pages.privacy.title',
        descriptionKey: 'pages.privacy.description',
        path: '/privacy',
        jsonLd: {
          breadcrumbs: [
            { labelKey: 'nav.home', path: '/' },
            { labelKey: 'nav.privacy', path: '/privacy' }
          ]
        }
      });
    });
  }

  protected acceptCookies(): void {
    this.cookieConsentService.accept();
  }

  protected declineCookies(): void {
    this.cookieConsentService.decline();
  }
}
