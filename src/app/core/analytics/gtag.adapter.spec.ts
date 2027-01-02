import { DOCUMENT } from '@angular/common';
import { CSP_NONCE, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { CookieConsentService } from '@core/services/cookie-consent/cookie-consent.service';
import { LOG_SINK } from '@core/services/logger/logger.models';
import { GTAG_LOG_SINK_NAME } from '@core/services/logger/providers/gtag-logger.sink';
import { LOCAL_STORAGE, WINDOW } from '@core/tokens/browser-tokens';
import { provideDebugModeConfig } from '@core/tokens/debug-mode.token';
import { type AppCoreConfig, provideAppCoreConfig } from '@core/tokens/app-core-config.token';

import {
  GTAG_TRUSTED_TYPES_POLICY_NAME,
  createGtagAdapter,
  isGtagConfigured,
  provideGtagAnalytics
} from './gtag.adapter';

const TEST_APP_CORE_CONFIG: AppCoreConfig = {
  siteUrl: 'https://example.test',
  storagePrefix: 'test:',
  titleKey: 'site.title',
  descriptionKey: 'site.description',
  organizationNameKey: 'site.org',
  defaultLanguage: 'en',
  supportedLanguages: [{ code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr' }],
  defaultColorMode: 'system',
  defaultTextSize: 'default',
  cookieConsent: {
    enabled: true,
    showDecline: true,
    position: 'right',
    useInverseColorMode: true
  }
};

interface TestGtagWindow extends Window {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  trustedTypes?: unknown;
}

describe('gtag.adapter', () => {
  beforeEach(() => {
    const win = window as TestGtagWindow;
    delete win.dataLayer;
    delete win.gtag;
    win.document.cookie = 'test%3Acookie-consent=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    win.document.querySelectorAll('script[src*="googletagmanager.com/gtag/js"]').forEach((el) => {
      el.remove();
    });
  });

  afterEach(() => {
    const win = window as TestGtagWindow;
    win.document.cookie = 'test%3Acookie-consent=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    win.document.querySelectorAll('script[src*="googletagmanager.com/gtag/js"]').forEach((el) => {
      el.remove();
    });
    delete win.dataLayer;
    delete win.gtag;
    TestBed.resetTestingModule();
  });

  it('returns null when disabled or measurementId is empty', () => {
    const doc = TestBed.inject(DOCUMENT);
    expect(isGtagConfigured('G-TEST123')).toBe(true);
    expect(isGtagConfigured('')).toBe(false);
    expect(isGtagConfigured(null)).toBe(false);
    expect(createGtagAdapter(null, { windowRef: window, documentRef: doc })).toBeNull();
    expect(createGtagAdapter('G-TEST123', { disabled: true, windowRef: window, documentRef: doc })).toBeNull();
  });

  it('injects nonced gtag.js script without inline script and queues commands via arguments', () => {
    const doc = TestBed.inject(DOCUMENT);
    const gtag = createGtagAdapter('G-TEST123', {
      windowRef: window,
      documentRef: doc,
      cspNonce: 'nonce-xyz-123',
      debugMode: true
    });

    expect(gtag).not.toBeNull();

    const script = doc.querySelector<HTMLScriptElement>(
      'script[src="https://www.googletagmanager.com/gtag/js?id=G-TEST123"]'
    );
    expect(script).not.toBeNull();
    expect(script?.async).toBe(true);
    expect(script?.getAttribute('nonce')).toBe('nonce-xyz-123');

    gtag?.('event', 'sign_up', { method: 'email' });

    const dataLayer = (window as TestGtagWindow).dataLayer ?? [];
    expect(dataLayer.length).toBe(3);

    // Verify entries are native Arguments objects (not plain Arrays), as required by gtag.js
    expect(Object.prototype.toString.call(dataLayer[0])).toBe('[object Arguments]');
    expect(Array.from(dataLayer[1] as ArrayLike<unknown>)).toEqual([
      'config',
      'G-TEST123',
      { send_page_view: false, debug_mode: true }
    ]);
    expect(Array.from(dataLayer[2] as ArrayLike<unknown>)).toEqual(['event', 'sign_up', { method: 'email' }]);
  });

  it('omits nonce attribute when CSP nonce is unreplaced placeholder and avoids duplicate scripts', () => {
    const doc = TestBed.inject(DOCUMENT);
    createGtagAdapter('G-DUP456', {
      windowRef: window,
      documentRef: doc,
      cspNonce: '__CSP_NONCE__'
    });
    createGtagAdapter('G-DUP456', {
      windowRef: window,
      documentRef: doc,
      cspNonce: 'real-nonce'
    });

    const scripts = doc.querySelectorAll('script[src="https://www.googletagmanager.com/gtag/js?id=G-DUP456"]');
    expect(scripts.length).toBe(1);
    expect(scripts[0].getAttribute('nonce')).toBeNull();
  });

  it('wires CSP_NONCE via provideGtagAnalytics in browser and stays disabled on SSR', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: WINDOW, useValue: window },
        { provide: CSP_NONCE, useValue: 'di-nonce-999' },
        provideDebugModeConfig({ forceEnabled: false }),
        provideGtagAnalytics('G-DI789')
      ]
    });

    const sinks = TestBed.inject(LOG_SINK);
    const doc = TestBed.inject(DOCUMENT);
    const gtagSink = sinks.find((s) => s.name === GTAG_LOG_SINK_NAME);
    expect(gtagSink).toBeDefined();

    const script = doc.querySelector<HTMLScriptElement>(
      'script[src="https://www.googletagmanager.com/gtag/js?id=G-DI789"]'
    );
    expect(script?.getAttribute('nonce')).toBe('di-nonce-999');

    // Verify SSR does not inject script
    TestBed.resetTestingModule();
    doc.querySelectorAll('script[src*="googletagmanager.com/gtag/js"]').forEach((el) => {
      el.remove();
    });

    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: WINDOW, useValue: null },
        provideGtagAnalytics('G-SSR000')
      ]
    });

    TestBed.inject(LOG_SINK);
    expect(doc.querySelector('script[src*="G-SSR000"]')).toBeNull();
  });

  it('defers gtag.js injection and emits full Consent Mode v2 denied defaults when analyticsConsentGranted is false', () => {
    const doc = TestBed.inject(DOCUMENT);
    createGtagAdapter('G-CONSENT1', {
      windowRef: window,
      documentRef: doc,
      analyticsConsentGranted: false
    });

    expect(doc.querySelector('script[src*="G-CONSENT1"]')).toBeNull();

    const dataLayer = (window as TestGtagWindow).dataLayer ?? [];
    expect(Array.from(dataLayer[0] as ArrayLike<unknown>)).toEqual([
      'consent',
      'default',
      {
        analytics_storage: 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied'
      }
    ]);
    expect(Array.from(dataLayer[2] as ArrayLike<unknown>)).toEqual(['config', 'G-CONSENT1', { send_page_view: false }]);
  });

  it('dynamically injects gtag.js and sends consent update once CookieConsentService accepts', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: WINDOW, useValue: window },
        { provide: LOCAL_STORAGE, useValue: null },
        { provide: CSP_NONCE, useValue: 'consent-nonce-1' },
        provideAppCoreConfig(TEST_APP_CORE_CONFIG),
        provideDebugModeConfig({ forceEnabled: false }),
        provideGtagAnalytics('G-DEFER99')
      ]
    });

    const doc = TestBed.inject(DOCUMENT);
    const consent = TestBed.inject(CookieConsentService);
    TestBed.inject(LOG_SINK);
    TestBed.tick();

    expect(consent.isAnalyticsAllowed()).toBe(false);
    expect(doc.querySelector('script[src*="G-DEFER99"]')).toBeNull();

    consent.accept();
    TestBed.tick();

    const script = doc.querySelector<HTMLScriptElement>(
      'script[src="https://www.googletagmanager.com/gtag/js?id=G-DEFER99"]'
    );
    expect(script).not.toBeNull();
    expect(script?.getAttribute('nonce')).toBe('consent-nonce-1');

    const dataLayer = ((window as TestGtagWindow).dataLayer ?? []).map((entry) =>
      Array.from(entry as ArrayLike<unknown>)
    );
    const updateIndex = dataLayer.findIndex((entry) => entry[0] === 'consent' && entry[1] === 'update');
    const acceptIndex = dataLayer.findIndex((entry) => entry[0] === 'event' && entry[1] === 'accept_cookies');
    expect(updateIndex).toBeGreaterThan(-1);
    expect(dataLayer[updateIndex]).toEqual([
      'consent',
      'update',
      {
        analytics_storage: 'granted',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied'
      }
    ]);
    expect(acceptIndex).toBeGreaterThan(updateIndex);
  });

  it('emits full Consent Mode v2 defaults for returning accepted visitors and flushes consent update before synchronous accept_cookies', () => {
    const doc = TestBed.inject(DOCUMENT);
    createGtagAdapter('G-RETURN1', {
      windowRef: window,
      documentRef: doc,
      analyticsConsentGranted: true
    });

    const initialDataLayer = (window as TestGtagWindow).dataLayer ?? [];
    expect(Array.from(initialDataLayer[0] as ArrayLike<unknown>)).toEqual([
      'consent',
      'default',
      {
        analytics_storage: 'granted',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied'
      }
    ]);

    // Verify synchronous accept_cookies ordering before Angular effect() flushes
    TestBed.resetTestingModule();
    delete (window as TestGtagWindow).dataLayer;
    delete (window as TestGtagWindow).gtag;
    doc.querySelectorAll('script[src*="googletagmanager.com/gtag/js"]').forEach((el) => {
      el.remove();
    });

    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: WINDOW, useValue: window },
        { provide: LOCAL_STORAGE, useValue: null },
        provideAppCoreConfig(TEST_APP_CORE_CONFIG),
        provideDebugModeConfig({ forceEnabled: false }),
        provideGtagAnalytics('G-SYNC99')
      ]
    });

    const consent = TestBed.inject(CookieConsentService);
    const sinks = TestBed.inject(LOG_SINK);
    const gtagSink = sinks.find((s) => s.name === GTAG_LOG_SINK_NAME);
    expect(gtagSink).toBeDefined();

    // Accept and synchronously emit accept_cookies BEFORE TestBed.tick()
    consent.accept();
    gtagSink?.trackEvent?.({ name: 'accept_cookies', params: {} });

    const dataLayer = ((window as TestGtagWindow).dataLayer ?? []).map((entry) =>
      Array.from(entry as ArrayLike<unknown>)
    );
    const updateIndex = dataLayer.findIndex((entry) => entry[0] === 'consent' && entry[1] === 'update');
    const eventIndex = dataLayer.findIndex((entry) => entry[0] === 'event' && entry[1] === 'accept_cookies');
    expect(updateIndex).toBeGreaterThan(-1);
    expect(eventIndex).toBeGreaterThan(updateIndex);
  });

  it('uses Trusted Types createScriptURL policy when window.trustedTypes is present', () => {
    const doc = TestBed.inject(DOCUMENT);
    const win = window as TestGtagWindow;
    const originalTrustedTypes = win.trustedTypes;

    const createScriptURL = vi.fn((url: string) => url);
    const createPolicy = vi.fn(() => ({ createScriptURL }));

    try {
      win.trustedTypes = { createPolicy };
      createGtagAdapter('G-TT123', {
        windowRef: window,
        documentRef: doc
      });

      expect(createPolicy).toHaveBeenCalledTimes(1);
      expect(createPolicy).toHaveBeenCalledWith(GTAG_TRUSTED_TYPES_POLICY_NAME, expect.any(Object));
      expect(createScriptURL).toHaveBeenCalledWith('https://www.googletagmanager.com/gtag/js?id=G-TT123');
    } finally {
      if (originalTrustedTypes === undefined) {
        delete win.trustedTypes;
      } else {
        win.trustedTypes = originalTrustedTypes;
      }
    }
  });
});
