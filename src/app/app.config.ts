import { isPlatformBrowser } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  type ApplicationConfig,
  PLATFORM_ID,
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
import { httpErrorLoggingInterceptor } from '@core/interceptors/http-error-logging.interceptor';
import { AppStateService } from '@core/services/app-state/app-state.service';
import { provideAppErrorHandler } from '@core/services/error-handling/app-error-handler';
import { provideTranslations } from '@core/services/language/language.models';
import { LOGGER_CONFIG, LOG_SINK } from '@core/services/logger/logger.models';
import { createConsoleLogSink } from '@core/services/logger/providers/console-logger.sink';
import { ScreenTrackingService } from '@core/services/screen-tracking/screen-tracking.service';
import { ScrollSpyService } from '@core/services/scroll-spy/scroll-spy.service';
import { APP_DEBUG_MODE } from '@core/tokens/debug-mode.token';
import { provideSiteConfig } from '@core/tokens/site-config.token';

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptors([httpErrorLoggingInterceptor])),
    provideAppErrorHandler(),
    {
      provide: LOGGER_CONFIG,
      useFactory: () => ({
        minLevel: inject(APP_DEBUG_MODE) ? 'debug' : 'warn'
      })
    },
    {
      provide: LOG_SINK,
      multi: true,
      useFactory: () =>
        createConsoleLogSink({
          disabled: !isPlatformBrowser(inject(PLATFORM_ID)) || !inject(APP_DEBUG_MODE)
        })
    },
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

      // Initialize automatic page view tracking on router navigations
      inject(ScreenTrackingService);
    })
  ]
};
