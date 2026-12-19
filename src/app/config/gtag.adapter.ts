import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  CSP_NONCE,
  type EnvironmentProviders,
  PLATFORM_ID,
  effect,
  inject,
  makeEnvironmentProviders
} from '@angular/core';

import { CookieConsentService } from '@core/services/cookie-consent/cookie-consent.service';
import { LOG_SINK, type LogEventParams, type LogSink } from '@core/services/logger/logger.models';
import { type GtagFunction, createGtagLogSink } from '@core/services/logger/providers/gtag-logger.sink';
import { WINDOW } from '@core/tokens/browser-tokens';
import { APP_DEBUG_MODE } from '@core/tokens/debug-mode.token';

const GTAG_SCRIPT_BASE_URL = 'https://www.googletagmanager.com/gtag/js';
const CSP_NONCE_PLACEHOLDER = '__CSP_NONCE__';

type RawGtagFunction = (command: string, targetOrDate: string | Date, params?: LogEventParams) => void;

interface GtagWindow extends Window {
  dataLayer?: unknown[];
  gtag?: RawGtagFunction;
}

export interface GtagAdapterOptions {
  readonly disabled?: boolean;
  /** When `false`, emits Google Consent Mode v2 `consent default` with `analytics_storage: 'denied'` before `config`. Defaults to `true`. */
  readonly analyticsConsentGranted?: boolean;
  /** Enable GA4 DebugView (`debug_mode: true`) in initial gtag config. */
  readonly debugMode?: boolean;
  /** Whether gtag should send its own initial `page_view`. Defaults to `false` because `ScreenTrackingService` emits page views. */
  readonly sendPageView?: boolean;
  /** Per-request CSP nonce attached to the dynamically injected `gtag.js` script tag. */
  readonly cspNonce?: string | null;
  /** Browser `Window` reference (injected via `WINDOW` token). */
  readonly windowRef: Window | null;
  /** Browser `Document` reference (injected via `DOCUMENT` token). */
  readonly documentRef: Document | null;
}

export interface GtagAnalyticsProviderOptions {
  readonly disabled?: boolean;
  readonly sendPageView?: boolean;
}

export function isGtagConfigured(measurementId: string | null | undefined): boolean {
  return Boolean(measurementId?.trim());
}

function normalizeCspNonce(nonce: string | null | undefined): string | null {
  const trimmed = nonce?.trim();
  if (!trimmed || trimmed === CSP_NONCE_PLACEHOLDER) {
    return null;
  }

  return trimmed;
}

/**
 * Initializes Google Analytics (`gtag.js`) in a CSP-compliant, SSR-safe manner:
 * - Zero inline `<script>` injection (sets up `window.dataLayer` and `window.gtag` directly in JS).
 * - Attaches the active per-request CSP `nonce` to the dynamically loaded `gtag.js` `<script>` tag
 *   so nonce-based CSP and `'strict-dynamic'` allow `gtag.js` and any secondary scripts it loads.
 * - Buffers all early calls via `window.dataLayer` using `arguments` (required by `gtag.js`).
 */
export function createGtagAdapter(
  measurementId: string | null | undefined,
  options: GtagAdapterOptions
): GtagFunction | null {
  const normalizedId = measurementId?.trim() ?? '';
  if (options.disabled === true || !normalizedId || !options.windowRef || !options.documentRef) {
    return null;
  }

  const gtagWindow = options.windowRef as GtagWindow;
  const dataLayer = gtagWindow.dataLayer ?? [];
  gtagWindow.dataLayer = dataLayer;

  const existingGtag = gtagWindow.gtag;
  const rawGtag: RawGtagFunction =
    typeof existingGtag === 'function'
      ? existingGtag
      : function gtagCommand(): void {
          // gtag.js requires the native `arguments` object (not a plain Array) to replay queued commands.
          // eslint-disable-next-line prefer-rest-params
          dataLayer.push(arguments);
        };

  gtagWindow.gtag = rawGtag;

  const scriptSrc = `${GTAG_SCRIPT_BASE_URL}?id=${encodeURIComponent(normalizedId)}`;
  const existingScript = options.documentRef.querySelector(`script[src="${scriptSrc}"]`);

  if (!existingScript) {
    const script = options.documentRef.createElement('script');
    script.async = true;
    script.src = scriptSrc;

    const resolvedNonce = normalizeCspNonce(options.cspNonce);
    if (resolvedNonce) {
      script.nonce = resolvedNonce;
      script.setAttribute('nonce', resolvedNonce);
    }

    options.documentRef.head.appendChild(script);
  }

  if (options.analyticsConsentGranted === false) {
    rawGtag('consent', 'default', { analytics_storage: 'denied' });
  }

  rawGtag('js', new Date());
  rawGtag('config', normalizedId, {
    send_page_view: options.sendPageView ?? false,
    ...(options.debugMode ? { debug_mode: true } : {})
  });

  return (command, targetOrEvent, params) => {
    rawGtag(command, targetOrEvent, params);
  };
}

/**
 * Registers the GA4 `gtag` log sink with automatic, CSP-compliant `gtag.js` script loading.
 * Stays safely disabled on SSR or when `measurementId` is empty/null.
 */
export function provideGtagAnalytics(
  measurementId: string | null | undefined,
  options?: GtagAnalyticsProviderOptions
): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: LOG_SINK,
      multi: true,
      useFactory: (): LogSink => {
        const platformId = inject(PLATFORM_ID);
        const normalizedId = measurementId?.trim() ?? '';

        if (options?.disabled === true || !normalizedId || !isPlatformBrowser(platformId)) {
          return createGtagLogSink({ measurementId: '', disabled: true });
        }

        const windowRef = inject(WINDOW);
        const documentRef = inject(DOCUMENT);
        const cspNonce = inject(CSP_NONCE, { optional: true });
        const debugMode = inject(APP_DEBUG_MODE);
        const cookieConsent = inject(CookieConsentService, { optional: true });

        const gtag = createGtagAdapter(normalizedId, {
          windowRef,
          documentRef,
          cspNonce,
          debugMode,
          analyticsConsentGranted: cookieConsent ? cookieConsent.isAnalyticsAllowed() : true,
          sendPageView: options?.sendPageView
        });

        if (!gtag) {
          return createGtagLogSink({ measurementId: '', disabled: true });
        }

        if (cookieConsent?.enabled) {
          let initialized = false;
          effect(() => {
            const allowed = cookieConsent.isAnalyticsAllowed();
            if (!initialized) {
              initialized = true;
              return;
            }
            if (windowRef) {
              (windowRef as GtagWindow).gtag?.('consent', 'update', {
                analytics_storage: allowed ? 'granted' : 'denied'
              });
            }
          });
        }

        const consentGuardedGtag: GtagFunction = (command, targetOrEvent, params) => {
          if (cookieConsent && !cookieConsent.isAnalyticsAllowed() && command === 'event') {
            return;
          }
          gtag(command, targetOrEvent, params);
        };

        return createGtagLogSink({
          measurementId: normalizedId,
          gtag: consentGuardedGtag
        });
      }
    }
  ]);
}
