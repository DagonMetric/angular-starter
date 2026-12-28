import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  type ApplicationConfig,
  PLATFORM_ID,
  // effect,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners
} from '@angular/core';
import { MatIconRegistry } from '@angular/material/icon';
import { provideClientHydration } from '@angular/platform-browser';
import {
  RouteReuseStrategy,
  Router,
  createUrlTreeFromSnapshot,
  isActive,
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withRouterConfig,
  withViewTransitions
} from '@angular/router';

import { provideAppStateSlices } from '@config/app-state.config';
// import { createFirebaseAnalyticsAdapter } from '@core/analytics/firebase-analytics.adapter';
import { provideGtagAnalytics } from '@core/analytics/gtag.adapter';
import { EN_TRANSLATIONS } from '@config/i18n/en';
import { SITE_CONFIG_VALUE } from '@config/site.config';
import { httpErrorLoggingInterceptor } from '@core/interceptors/http-error-logging.interceptor';
import { AppStateService } from '@core/services/app-state/app-state.service';
// import { CookieConsentService } from '@core/services/cookie-consent/cookie-consent.service';
import { provideAppErrorHandler } from '@core/services/error-handling/app-error-handler';
import { provideTranslations } from '@core/services/language/language.models';
import { LanguageService, provideTranslationLoader } from '@core/services/language/language.service';
import { LocalizedRouteReuseStrategy } from '@core/services/language/localized-route-reuse.strategy';
import { LOGGER_CONFIG, LOG_SINK } from '@core/services/logger/logger.models';
import { createConsoleLogSink } from '@core/services/logger/providers/console-logger.sink';
// import {
//   FIREBASE_ANALYTICS_LOG_SINK_NAME,
//   provideFirebaseAnalyticsLogger
// } from '@core/services/logger/providers/firebase-analytics-logger.sink';
import { GTAG_LOG_SINK_NAME } from '@core/services/logger/providers/gtag-logger.sink';
import { RouteAnnouncerService } from '@core/services/route-announcer/route-announcer.service';
import { ScreenTrackingService } from '@core/services/screen-tracking/screen-tracking.service';
import { ScrollSpyService } from '@core/services/scroll-spy/scroll-spy.service';
import { APP_DEBUG_MODE } from '@core/tokens/debug-mode.token';
import { SITE_CONFIG, provideSiteConfig } from '@core/tokens/site-config.token';

import { environment } from '../environments/environment';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptors([httpErrorLoggingInterceptor])),
    provideAppErrorHandler(),
    {
      provide: LOGGER_CONFIG,
      useFactory: () => {
        const siteConfig = inject(SITE_CONFIG);
        return {
          minLevel: inject(APP_DEBUG_MODE) ? 'debug' : 'warn',
          defaultEventProperties: {
            ...(siteConfig.appId ? { app_id: siteConfig.appId } : {}),
            app_version: environment.appVersion
          },
          providers: {
            [GTAG_LOG_SINK_NAME]: {
              minLevel: 'error',
              trackEvents: true,
              trackPageViews: true
            }
            // [FIREBASE_ANALYTICS_LOG_SINK_NAME]: {
            //   minLevel: 'error',
            //   trackEvents: true,
            //   trackPageViews: true
            // }
          }
        };
      }
    },
    {
      provide: LOG_SINK,
      multi: true,
      useFactory: () =>
        createConsoleLogSink({
          disabled: !isPlatformBrowser(inject(PLATFORM_ID)) || !inject(APP_DEBUG_MODE)
        })
    },
    provideGtagAnalytics(environment.gtagMeasurementId),
    // Uncomment to switch back to Firebase Analytics (and disable/remove provideGtagAnalytics or set gtagMeasurementId: null):
    // provideFirebaseAnalyticsLogger(() => {
    //   const cookieConsent = inject(CookieConsentService);
    //   const adapter = createFirebaseAnalyticsAdapter(environment.firebaseConfig, {
    //     debugMode: inject(APP_DEBUG_MODE),
    //     initialAnalyticsConsent: cookieConsent.isAnalyticsAllowed(),
    //     getAnalyticsConsent: () => cookieConsent.isAnalyticsAllowed()
    //   });
    //
    //   if (adapter && cookieConsent.enabled) {
    //     effect(() => {
    //       adapter.setAnalyticsConsent(cookieConsent.isAnalyticsAllowed());
    //     });
    //   }
    //
    //   return adapter;
    // }),
    provideSiteConfig(SITE_CONFIG_VALUE),
    provideTranslations({ en: EN_TRANSLATIONS }),
    provideTranslationLoader((lang) =>
      lang === 'my' ? import('@config/i18n/my').then((m) => m.MY_TRANSLATIONS) : Promise.resolve(EN_TRANSLATIONS)
    ),
    ...provideAppStateSlices(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withRouterConfig({ canceledNavigationResolution: 'computed' }),
      withInMemoryScrolling({
        anchorScrolling: 'enabled',
        scrollPositionRestoration: 'enabled'
      }),
      withViewTransitions({
        skipInitialTransition: true,
        onViewTransitionCreated: ({ transition, to }) => {
          const doc = inject(DOCUMENT);
          if (doc.hidden) {
            transition.skipTransition();
            return;
          }

          const router = inject(Router);
          const toTree = createUrlTreeFromSnapshot(to, []);
          const isSamePath = isActive(toTree, router, {
            paths: 'exact',
            matrixParams: 'exact',
            fragment: 'ignored',
            queryParams: 'ignored'
          });

          if (isSamePath()) {
            doc.documentElement.classList.add('app-no-view-transition');
            void transition.finished
              .catch(() => undefined)
              .finally(() => {
                doc.documentElement.classList.remove('app-no-view-transition');
              });
          }
        }
      })
    ),
    { provide: RouteReuseStrategy, useClass: LocalizedRouteReuseStrategy },
    provideClientHydration(),
    provideAppInitializer(() => {
      const iconRegistry = inject(MatIconRegistry);
      iconRegistry.setDefaultFontSetClass('material-symbols-outlined');

      // Initialize unified app state (language, color mode, text size) on startup
      inject(AppStateService);

      // Initialize main scroll container spy to toggle document scroll state classes
      inject(ScrollSpyService);

      // Initialize automatic page view tracking on router navigations
      inject(ScreenTrackingService);

      // Initialize screen reader route title announcements on SPA navigations
      inject(RouteAnnouncerService);

      // Ensure the active locale's lazy translation dictionary is loaded before first SSR/hydration render
      return inject(LanguageService).ensureInitialized();
    })
  ]
};
