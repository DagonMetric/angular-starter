import { type EnvironmentProviders, effect, inject, makeEnvironmentProviders } from '@angular/core';
import type { Analytics, AnalyticsSettings } from 'firebase/analytics';
import type { FirebaseApp, FirebaseOptions } from 'firebase/app';

import { CookieConsentService } from '@core/services/cookie-consent/cookie-consent.service';
import type { LogEventParams } from '@core/services/logger/logger.models';
import {
  type FirebaseAnalyticsAdapter,
  provideFirebaseAnalyticsLogger
} from '@core/services/logger/providers/firebase-analytics-logger.sink';
import { APP_DEBUG_MODE } from '@core/tokens/debug-mode.token';

export interface FirebaseAnalyticsSdk {
  getApps(): readonly FirebaseApp[];
  getApp(name?: string): FirebaseApp;
  initializeApp(options: FirebaseOptions, name?: string): FirebaseApp;
  isSupported(): Promise<boolean>;
  initializeAnalytics(app: FirebaseApp, options?: AnalyticsSettings): Analytics;
  getAnalytics(app?: FirebaseApp): Analytics;
  logEvent(analyticsInstance: Analytics, eventName: string, eventParams?: Record<string, unknown>): void;
  setUserId(analyticsInstance: Analytics, id: string | null): void;
  setDefaultEventParameters(customParams: Record<string, unknown>): void;
  setConsent?(consentSettings: Record<string, 'granted' | 'denied'>): void;
  setAnalyticsCollectionEnabled?(analyticsInstance: Analytics, enabled: boolean): void;
}

export interface ConsentAwareFirebaseAnalyticsAdapter extends FirebaseAnalyticsAdapter {
  setAnalyticsConsent(granted: boolean): void;
}

export interface FirebaseAnalyticsAdapterOptions {
  /** Disable adapter creation (returns `null`). */
  readonly disabled?: boolean;
  /** Initial analytics consent state. When `false`, Firebase Analytics stays dormant until `setAnalyticsConsent(true)` is called. Defaults to `true`. */
  readonly initialAnalyticsConsent?: boolean;
  /** Optional reactive consent getter used to synchronize consent eagerly before dispatching synchronous post-accept events (e.g. `accept_cookies`). */
  readonly getAnalyticsConsent?: () => boolean;
  /** Enable GA4 DebugView (`debug_mode: true`) in initial analytics config. */
  readonly debugMode?: boolean;
  /** Whether gtag should send its own initial `page_view`. Defaults to `false` because `ScreenTrackingService` emits `screen_view`. */
  readonly sendPageView?: boolean;
  /** Maximum queued calls retained while the Firebase SDK loads asynchronously. Defaults to `50`. */
  readonly maxPendingCalls?: number;
  /** Optional custom SDK loader (primarily for unit testing). */
  readonly sdkLoader?: () => Promise<FirebaseAnalyticsSdk>;
}

const DEFAULT_MAX_PENDING_CALLS = 50;

type PendingCall =
  | { readonly kind: 'logEvent'; readonly eventName: string; readonly eventParams?: LogEventParams }
  | { readonly kind: 'setUserId'; readonly userId: string | null }
  | { readonly kind: 'setDefaultEventParameters'; readonly properties: LogEventParams };

export function isFirebaseAnalyticsConfigured(config: FirebaseOptions | null | undefined): boolean {
  return Boolean(config?.apiKey?.trim() && config.appId?.trim() && config.measurementId?.trim());
}

async function loadFirebaseAnalyticsSdk(): Promise<FirebaseAnalyticsSdk> {
  const [appModule, analyticsModule] = await Promise.all([import('firebase/app'), import('firebase/analytics')]);

  return {
    getApps: appModule.getApps,
    getApp: appModule.getApp,
    initializeApp: appModule.initializeApp,
    isSupported: analyticsModule.isSupported,
    initializeAnalytics: analyticsModule.initializeAnalytics,
    getAnalytics: analyticsModule.getAnalytics,
    logEvent: (analyticsInstance, eventName, eventParams) => {
      analyticsModule.logEvent(analyticsInstance, eventName, eventParams);
    },
    setUserId: (analyticsInstance, id) => {
      analyticsModule.setUserId(analyticsInstance, id);
    },
    setDefaultEventParameters: (customParams) => {
      analyticsModule.setDefaultEventParameters(customParams);
    },
    setConsent: (consentSettings) => {
      analyticsModule.setConsent(consentSettings);
    },
    setAnalyticsCollectionEnabled: (analyticsInstance, enabled) => {
      analyticsModule.setAnalyticsCollectionEnabled(analyticsInstance, enabled);
    }
  };
}

/**
 * Creates a lazy-loaded, SSR-safe `FirebaseAnalyticsAdapter` backed directly by
 * the modular Firebase JS SDK (`firebase/app` + `firebase/analytics`) without `@angular/fire`.
 *
 * Calls made while `isSupported()` and dynamic imports are resolving are buffered in order
 * and flushed once Analytics is ready. Returns `null` when disabled or unconfigured.
 */
export function createFirebaseAnalyticsAdapter(
  config: FirebaseOptions | null | undefined,
  options?: FirebaseAnalyticsAdapterOptions
): ConsentAwareFirebaseAnalyticsAdapter | null {
  if (options?.disabled === true || !isFirebaseAnalyticsConfigured(config) || !config) {
    return null;
  }

  const maxPendingCalls = Math.max(1, options?.maxPendingCalls ?? DEFAULT_MAX_PENDING_CALLS);
  const sdkLoader = options?.sdkLoader ?? loadFirebaseAnalyticsSdk;

  const getAnalyticsConsent = options?.getAnalyticsConsent;

  let consentGranted = options?.initialAnalyticsConsent ?? getAnalyticsConsent?.() ?? true;
  let initStarted = false;
  let ready: { readonly sdk: FirebaseAnalyticsSdk; readonly analytics: Analytics } | null = null;
  let failed = false;
  const pendingCalls: PendingCall[] = [];

  const buildConsentPayload = (granted: boolean): Record<string, 'granted' | 'denied'> => ({
    analytics_storage: granted ? 'granted' : 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied'
  });

  const dispatch = (call: PendingCall): void => {
    if (!ready || !consentGranted) {
      return;
    }

    switch (call.kind) {
      case 'logEvent':
        ready.sdk.logEvent(ready.analytics, call.eventName, call.eventParams ? { ...call.eventParams } : undefined);
        break;
      case 'setUserId':
        ready.sdk.setUserId(ready.analytics, call.userId);
        break;
      case 'setDefaultEventParameters':
        ready.sdk.setDefaultEventParameters({ ...call.properties });
        break;
    }
  };

  const applyAnalyticsConsent = (granted: boolean): void => {
    if (granted === consentGranted) {
      return;
    }

    consentGranted = granted;
    if (!granted) {
      pendingCalls.length = 0;
    }

    if (ready) {
      ready.sdk.setConsent?.(buildConsentPayload(granted));
      ready.sdk.setAnalyticsCollectionEnabled?.(ready.analytics, granted);
    } else if (granted && !failed) {
      void init();
    }
  };

  const enqueueOrDispatch = (call: PendingCall): void => {
    if (getAnalyticsConsent) {
      const latestConsent = getAnalyticsConsent();
      if (latestConsent !== consentGranted) {
        applyAnalyticsConsent(latestConsent);
      }
    }

    if (failed || !consentGranted) {
      return;
    }

    if (ready) {
      dispatch(call);
      return;
    }

    if (pendingCalls.length >= maxPendingCalls) {
      pendingCalls.shift();
    }

    pendingCalls.push(call);
  };

  const init = async (): Promise<void> => {
    if (initStarted) {
      return;
    }
    initStarted = true;

    try {
      const sdk = await sdkLoader();
      const supported = await sdk.isSupported();
      if (!supported) {
        failed = true;
        pendingCalls.length = 0;
        return;
      }

      sdk.setConsent?.(buildConsentPayload(consentGranted));

      const app = sdk.getApps().length > 0 ? sdk.getApp() : sdk.initializeApp(config);
      const analyticsConfig: Record<string, unknown> = {
        send_page_view: options?.sendPageView ?? false,
        ...(options?.debugMode ? { debug_mode: true } : {})
      };

      let analytics: Analytics;
      try {
        analytics = sdk.initializeAnalytics(app, { config: analyticsConfig });
      } catch {
        analytics = sdk.getAnalytics(app);
      }

      sdk.setAnalyticsCollectionEnabled?.(analytics, consentGranted);
      ready = { sdk, analytics };

      if (consentGranted) {
        const queued = pendingCalls.splice(0, pendingCalls.length);
        for (const call of queued) {
          dispatch(call);
        }
      } else {
        pendingCalls.length = 0;
      }
    } catch {
      failed = true;
      pendingCalls.length = 0;
    }
  };

  if (consentGranted) {
    void init();
  }

  return {
    logEvent(eventName: string, eventParams?: LogEventParams): void {
      enqueueOrDispatch({ kind: 'logEvent', eventName, eventParams });
    },
    setUserId(userId: string | null): void {
      enqueueOrDispatch({ kind: 'setUserId', userId });
    },
    setDefaultEventParameters(properties: LogEventParams): void {
      enqueueOrDispatch({ kind: 'setDefaultEventParameters', properties });
    },
    setAnalyticsConsent(granted: boolean): void {
      consentGranted = granted;
      if (!granted) {
        pendingCalls.length = 0;
      }

      if (ready) {
        ready.sdk.setConsent?.(buildConsentPayload(granted));
        ready.sdk.setAnalyticsCollectionEnabled?.(ready.analytics, granted);
      } else if (granted && !failed) {
        void init();
      }
    }
  };
}

export interface FirebaseAnalyticsProviderOptions {
  readonly disabled?: boolean;
  readonly sendPageView?: boolean;
}

export function provideFirebaseAnalytics(
  config: FirebaseOptions | null | undefined,
  options?: FirebaseAnalyticsProviderOptions
): EnvironmentProviders {
  if (options?.disabled === true || !isFirebaseAnalyticsConfigured(config)) {
    return makeEnvironmentProviders([]);
  }

  return provideFirebaseAnalyticsLogger(
    () => {
      const cookieConsent = inject(CookieConsentService);
      const adapter = createFirebaseAnalyticsAdapter(config, {
        debugMode: inject(APP_DEBUG_MODE),
        initialAnalyticsConsent: cookieConsent.isAnalyticsAllowed(),
        getAnalyticsConsent: () => cookieConsent.isAnalyticsAllowed(),
        sendPageView: options?.sendPageView
      });

      if (adapter && cookieConsent.enabled) {
        effect(() => {
          adapter.setAnalyticsConsent(cookieConsent.isAnalyticsAllowed());
        });
      }

      return adapter;
    },
    { disabled: options?.disabled }
  );
}
