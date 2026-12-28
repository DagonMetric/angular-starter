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
export const GTAG_TRUSTED_TYPES_POLICY_NAME = 'app#gtag';

type RawGtagFunction = (command: string, targetOrDate: string | Date, params?: LogEventParams) => void;

interface TrustedTypesPolicyLike {
  createScriptURL(input: string): string;
}

interface TrustedTypesFactoryLike {
  createPolicy(name: string, rules: { createScriptURL: (input: string) => string }): TrustedTypesPolicyLike;
}

interface GtagWindow extends Window {
  dataLayer?: unknown[];
  gtag?: RawGtagFunction;
  trustedTypes?: TrustedTypesFactoryLike;
}

const gtagTrustedTypesPolicyCache = new WeakMap<TrustedTypesFactoryLike, TrustedTypesPolicyLike | null>();

export interface GtagAdapterOptions {
  readonly disabled?: boolean;
  /**
   * Initial analytics consent state. When `false`, emits Google Consent Mode v2 denied defaults
   * and defers injecting `gtag.js` until consent is granted (zero pre-consent third-party requests).
   * Defaults to `true`.
   */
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

function resolveTrustedGtagScriptUrl(windowRef: Window, scriptSrc: string): string {
  const trustedTypes = (windowRef as GtagWindow).trustedTypes;
  if (!trustedTypes || typeof trustedTypes.createPolicy !== 'function') {
    return scriptSrc;
  }

  let policy = gtagTrustedTypesPolicyCache.get(trustedTypes);
  if (policy === undefined) {
    try {
      policy = trustedTypes.createPolicy(GTAG_TRUSTED_TYPES_POLICY_NAME, {
        createScriptURL: (url: string): string => {
          if (!url.startsWith(`${GTAG_SCRIPT_BASE_URL}?id=`)) {
            throw new Error(`Disallowed gtag script URL: ${url}`);
          }
          return url;
        }
      });
    } catch {
      policy = null;
    }
    gtagTrustedTypesPolicyCache.set(trustedTypes, policy);
  }

  return policy ? policy.createScriptURL(scriptSrc) : scriptSrc;
}

export function ensureGtagScriptLoaded(
  measurementId: string,
  options: {
    readonly windowRef: Window;
    readonly documentRef: Document;
    readonly cspNonce?: string | null;
  }
): void {
  const scriptSrc = `${GTAG_SCRIPT_BASE_URL}?id=${encodeURIComponent(measurementId)}`;
  const existingScript = options.documentRef.querySelector(`script[src="${scriptSrc}"]`);
  if (existingScript) {
    return;
  }

  const script = options.documentRef.createElement('script');
  script.async = true;
  script.src = resolveTrustedGtagScriptUrl(options.windowRef, scriptSrc);

  const resolvedNonce = normalizeCspNonce(options.cspNonce);
  if (resolvedNonce) {
    script.nonce = resolvedNonce;
    script.setAttribute('nonce', resolvedNonce);
  }

  options.documentRef.head.appendChild(script);
}

/**
 * Initializes Google Analytics (`gtag.js`) in a CSP-compliant, Trusted-Types-safe, consent-gated,
 * SSR-safe manner:
 * - Zero inline `<script>` injection (sets up `window.dataLayer` and `window.gtag` directly in JS).
 * - Defers injecting `gtag.js` until consent is granted when `analyticsConsentGranted` is `false`
 *   (zero pre-consent third-party network requests or cookies), while queueing full Google Consent
 *   Mode v2 defaults (`analytics_storage`, `ad_storage`, `ad_user_data`, `ad_personalization`).
 * - Attaches the active per-request CSP `nonce` and uses Trusted Types `TrustedScriptURL` when enforced.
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

  const hasExplicitConsentState = options.analyticsConsentGranted !== undefined;
  const consentGranted = options.analyticsConsentGranted !== false;

  if (hasExplicitConsentState) {
    rawGtag('consent', 'default', {
      analytics_storage: consentGranted ? 'granted' : 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied'
    });
  }

  if (consentGranted) {
    ensureGtagScriptLoaded(normalizedId, {
      windowRef: options.windowRef,
      documentRef: options.documentRef,
      cspNonce: options.cspNonce
    });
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
 * Registers the GA4 `gtag` log sink with automatic, CSP-compliant, consent-gated `gtag.js` script loading.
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

        const initialConsent = cookieConsent?.enabled ? cookieConsent.isAnalyticsAllowed() : undefined;

        const gtag = createGtagAdapter(normalizedId, {
          windowRef,
          documentRef,
          cspNonce,
          debugMode,
          analyticsConsentGranted: initialConsent,
          sendPageView: options?.sendPageView
        });

        if (!gtag) {
          return createGtagLogSink({ measurementId: '', disabled: true });
        }

        let lastSyncedConsent = initialConsent ?? true;

        const syncConsent = (allowed: boolean): void => {
          if (allowed === lastSyncedConsent) {
            return;
          }
          lastSyncedConsent = allowed;
          if (allowed && windowRef) {
            ensureGtagScriptLoaded(normalizedId, {
              windowRef,
              documentRef,
              cspNonce
            });
          }
          if (windowRef) {
            (windowRef as GtagWindow).gtag?.('consent', 'update', {
              analytics_storage: allowed ? 'granted' : 'denied',
              ad_storage: 'denied',
              ad_user_data: 'denied',
              ad_personalization: 'denied'
            });
          }
        };

        if (cookieConsent?.enabled) {
          effect(() => {
            syncConsent(cookieConsent.isAnalyticsAllowed());
          });
        }

        const consentGuardedGtag: GtagFunction = (command, targetOrEvent, params) => {
          if (cookieConsent?.enabled) {
            const allowed = cookieConsent.isAnalyticsAllowed();
            if (!allowed && command === 'event') {
              return;
            }
            // Eagerly flush consent update + script load before forwarding synchronous post-accept events (e.g. accept_cookies)
            if (allowed !== lastSyncedConsent) {
              syncConsent(allowed);
            }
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
