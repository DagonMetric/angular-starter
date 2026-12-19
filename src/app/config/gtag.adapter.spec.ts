import { DOCUMENT } from '@angular/common';
import { CSP_NONCE, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { LOG_SINK } from '@core/services/logger/logger.models';
import { GTAG_LOG_SINK_NAME } from '@core/services/logger/providers/gtag-logger.sink';
import { WINDOW } from '@core/tokens/browser-tokens';
import { provideDebugModeConfig } from '@core/tokens/debug-mode.token';

import { createGtagAdapter, isGtagConfigured, provideGtagAnalytics } from './gtag.adapter';

interface TestGtagWindow extends Window {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
}

describe('gtag.adapter', () => {
  beforeEach(() => {
    const win = window as TestGtagWindow;
    delete win.dataLayer;
    delete win.gtag;
    win.document.querySelectorAll('script[src*="googletagmanager.com/gtag/js"]').forEach((el) => {
      el.remove();
    });
  });

  afterEach(() => {
    const win = window as TestGtagWindow;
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

  it('emits Consent Mode v2 default denied before config when analyticsConsentGranted is false', () => {
    const doc = TestBed.inject(DOCUMENT);
    createGtagAdapter('G-CONSENT1', {
      windowRef: window,
      documentRef: doc,
      analyticsConsentGranted: false
    });

    const dataLayer = (window as TestGtagWindow).dataLayer ?? [];
    expect(Array.from(dataLayer[0] as ArrayLike<unknown>)).toEqual([
      'consent',
      'default',
      { analytics_storage: 'denied' }
    ]);
    expect(Array.from(dataLayer[2] as ArrayLike<unknown>)).toEqual(['config', 'G-CONSENT1', { send_page_view: false }]);
  });
});
