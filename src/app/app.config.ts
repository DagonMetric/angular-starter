import {
  type ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners
} from '@angular/core';
import { MatIconRegistry } from '@angular/material/icon';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling, withViewTransitions } from '@angular/router';

import { provideAppStateSlices } from '@config/app-state.config';
import { APP_TRANSLATIONS } from '@config/i18n';
import { SITE_CONFIG_VALUE } from '@config/site.config';
import { AppStateService } from '@core/services/app-state/app-state.service';
import { provideAppErrorHandler } from '@core/services/error-handling/app-error-handler';
import { provideTranslations } from '@core/services/language/language.models';
import { ScrollSpyService } from '@core/services/scroll-spy/scroll-spy.service';
import { provideSiteConfig } from '@core/tokens/site-config.token';

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideAppErrorHandler(),
    provideSiteConfig(SITE_CONFIG_VALUE),
    provideTranslations(APP_TRANSLATIONS),
    ...provideAppStateSlices(),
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

      // Initialize unified app state (language, color mode, text size) on startup
      inject(AppStateService);

      // Initialize main scroll container spy to toggle document scroll state classes
      inject(ScrollSpyService);
    })
  ]
};
