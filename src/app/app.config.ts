import {
  type ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners
} from '@angular/core';
import { MatIconRegistry } from '@angular/material/icon';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling, withViewTransitions } from '@angular/router';

import { APP_TRANSLATIONS } from '@config/i18n';
import { SITE_CONFIG_VALUE } from '@config/site.config';
import { ColorModeService } from '@core/services/color-mode/color-mode.service';
import { provideTranslations } from '@core/services/language/language.models';
import { LanguageService } from '@core/services/language/language.service';
import { TextSizeService } from '@core/services/text-size/text-size.service';
import { provideSiteConfig } from '@core/tokens/site-config.token';

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideSiteConfig(SITE_CONFIG_VALUE),
    provideTranslations(APP_TRANSLATIONS),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({
        anchorScrolling: 'enabled',
        scrollPositionRestoration: 'enabled'
      }),
      withViewTransitions()
    ),
    provideClientHydration(withEventReplay()),
    provideAppInitializer(() => {
      const iconRegistry = inject(MatIconRegistry);
      iconRegistry.setDefaultFontSetClass('material-symbols-outlined');

      // Initialize appearance and language services on startup
      inject(ColorModeService);
      inject(TextSizeService);
      inject(LanguageService);
    })
  ]
};
