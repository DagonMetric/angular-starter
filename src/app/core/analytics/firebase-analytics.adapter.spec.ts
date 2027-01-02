import type { Analytics } from 'firebase/analytics';
import type { FirebaseApp, FirebaseOptions } from 'firebase/app';
import { vi } from 'vitest';

import { TestBed } from '@angular/core/testing';

import { LOG_SINK } from '@core/services/logger/logger.models';
import { FIREBASE_ANALYTICS_LOG_SINK_NAME } from '@core/services/logger/providers/firebase-analytics-logger.sink';
import { LOCAL_STORAGE } from '@core/tokens/browser-tokens';
import { type AppCoreConfig, provideAppCoreConfig } from '@core/tokens/app-core-config.token';

import {
  type FirebaseAnalyticsSdk,
  createFirebaseAnalyticsAdapter,
  isFirebaseAnalyticsConfigured,
  provideFirebaseAnalytics
} from './firebase-analytics.adapter';

const VALID_CONFIG: FirebaseOptions = {
  apiKey: 'AIzaSyTestKey',
  authDomain: 'example.firebaseapp.com',
  projectId: 'example-project',
  appId: '1:123456789:web:abcdef',
  measurementId: 'G-TEST12345'
};

function createMockSdk(overrides: Partial<FirebaseAnalyticsSdk> = {}): FirebaseAnalyticsSdk {
  const mockApp = { name: '[DEFAULT]' } as FirebaseApp;
  const mockAnalytics: Analytics = { app: mockApp };

  return {
    getApps: vi.fn(() => []),
    getApp: vi.fn(() => mockApp),
    initializeApp: vi.fn(() => mockApp),
    isSupported: vi.fn(() => Promise.resolve(true)),
    initializeAnalytics: vi.fn(() => mockAnalytics),
    getAnalytics: vi.fn(() => mockAnalytics),
    logEvent: vi.fn(),
    setUserId: vi.fn(),
    setDefaultEventParameters: vi.fn(),
    ...overrides
  };
}

function flushMicrotasks(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

describe('firebase-analytics.adapter', () => {
  it('returns null when disabled or config is incomplete', () => {
    expect(isFirebaseAnalyticsConfigured(VALID_CONFIG)).toBe(true);
    expect(isFirebaseAnalyticsConfigured({ apiKey: '', appId: '', measurementId: '' })).toBe(false);
    expect(createFirebaseAnalyticsAdapter({ apiKey: 'key' })).toBeNull();
    expect(createFirebaseAnalyticsAdapter(VALID_CONFIG, { disabled: true })).toBeNull();
  });

  it('queues calls until async initialization finishes, then flushes in order and dispatches directly', async () => {
    const sdk = createMockSdk();
    let resolveLoader!: (value: FirebaseAnalyticsSdk) => void;
    const sdkLoader = vi.fn(
      () =>
        new Promise<FirebaseAnalyticsSdk>((resolve) => {
          resolveLoader = resolve;
        })
    );

    const adapter = createFirebaseAnalyticsAdapter(VALID_CONFIG, {
      debugMode: true,
      sdkLoader
    });

    expect(adapter).not.toBeNull();

    // Calls before SDK resolves are buffered
    adapter?.setUserId?.('user-1');
    adapter?.setDefaultEventParameters?.({ app_env: 'test' });
    adapter?.logEvent('screen_view', { firebase_screen: '/home' });

    expect(sdk.logEvent).not.toHaveBeenCalled();

    resolveLoader(sdk);
    await flushMicrotasks();

    expect(sdk.initializeApp).toHaveBeenCalledWith(VALID_CONFIG);
    expect(sdk.initializeAnalytics).toHaveBeenCalledWith(expect.anything(), {
      config: { send_page_view: false, debug_mode: true }
    });
    expect(sdk.setUserId).toHaveBeenCalledWith(expect.anything(), 'user-1');
    expect(sdk.setDefaultEventParameters).toHaveBeenCalledWith({ app_env: 'test' });
    expect(sdk.logEvent).toHaveBeenCalledWith(expect.anything(), 'screen_view', { firebase_screen: '/home' });

    // Calls after initialization dispatch immediately
    adapter?.logEvent('button_click', { id: 'cta' });
    expect(sdk.logEvent).toHaveBeenCalledWith(expect.anything(), 'button_click', { id: 'cta' });
  });

  it('reuses existing FirebaseApp and falls back to getAnalytics if initializeAnalytics throws', async () => {
    const existingApp = { name: '[DEFAULT]' } as FirebaseApp;
    const existingAnalytics: Analytics = { app: existingApp };
    const sdk = createMockSdk({
      getApps: vi.fn(() => [existingApp]),
      getApp: vi.fn(() => existingApp),
      initializeAnalytics: vi.fn(() => {
        throw new Error('analytics/already-exists');
      }),
      getAnalytics: vi.fn(() => existingAnalytics)
    });

    const adapter = createFirebaseAnalyticsAdapter(VALID_CONFIG, {
      sdkLoader: () => Promise.resolve(sdk)
    });

    adapter?.logEvent('ping');
    await flushMicrotasks();

    expect(sdk.initializeApp).not.toHaveBeenCalled();
    expect(sdk.getApp).toHaveBeenCalled();
    expect(sdk.getAnalytics).toHaveBeenCalledWith(existingApp);
    expect(sdk.logEvent).toHaveBeenCalledWith(existingAnalytics, 'ping', undefined);
  });

  it('becomes a silent no-op when isSupported() resolves to false', async () => {
    const sdk = createMockSdk({
      isSupported: vi.fn(() => Promise.resolve(false))
    });

    const adapter = createFirebaseAnalyticsAdapter(VALID_CONFIG, {
      sdkLoader: () => Promise.resolve(sdk)
    });

    adapter?.logEvent('ignored_before');
    await flushMicrotasks();
    adapter?.logEvent('ignored_after');

    expect(sdk.initializeApp).not.toHaveBeenCalled();
    expect(sdk.logEvent).not.toHaveBeenCalled();
  });

  it('caps pending queue size to maxPendingCalls while initialization is pending', async () => {
    const sdk = createMockSdk();
    let resolveLoader!: (value: FirebaseAnalyticsSdk) => void;

    const adapter = createFirebaseAnalyticsAdapter(VALID_CONFIG, {
      maxPendingCalls: 2,
      sdkLoader: () =>
        new Promise<FirebaseAnalyticsSdk>((resolve) => {
          resolveLoader = resolve;
        })
    });

    adapter?.logEvent('ev_1');
    adapter?.logEvent('ev_2');
    adapter?.logEvent('ev_3');

    resolveLoader(sdk);
    await flushMicrotasks();

    expect(sdk.logEvent).toHaveBeenCalledTimes(2);
    expect(sdk.logEvent).toHaveBeenNthCalledWith(1, expect.anything(), 'ev_2', undefined);
    expect(sdk.logEvent).toHaveBeenNthCalledWith(2, expect.anything(), 'ev_3', undefined);
  });

  it('stays dormant while initialAnalyticsConsent is false and toggles consent/collection dynamically', async () => {
    const sdk = createMockSdk({
      setConsent: vi.fn(),
      setAnalyticsCollectionEnabled: vi.fn()
    });
    const sdkLoader = vi.fn(() => Promise.resolve(sdk));

    const adapter = createFirebaseAnalyticsAdapter(VALID_CONFIG, {
      initialAnalyticsConsent: false,
      sdkLoader
    });

    adapter?.logEvent('blocked_event');
    await flushMicrotasks();

    expect(sdkLoader).not.toHaveBeenCalled();
    expect(sdk.logEvent).not.toHaveBeenCalled();

    adapter?.setAnalyticsConsent(true);
    adapter?.logEvent('allowed_event');
    await flushMicrotasks();

    expect(sdkLoader).toHaveBeenCalledTimes(1);
    expect(sdk.setConsent).toHaveBeenCalledWith({
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied'
    });
    expect(sdk.setAnalyticsCollectionEnabled).toHaveBeenCalledWith(expect.anything(), true);
    expect(sdk.logEvent).toHaveBeenCalledWith(expect.anything(), 'allowed_event', undefined);

    adapter?.setAnalyticsConsent(false);
    adapter?.logEvent('revoked_event');

    expect(sdk.setConsent).toHaveBeenCalledWith({
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied'
    });
    expect(sdk.setAnalyticsCollectionEnabled).toHaveBeenCalledWith(expect.anything(), false);
    expect(sdk.logEvent).toHaveBeenCalledTimes(1);
  });

  it('eagerly synchronizes consent via getAnalyticsConsent before dispatching synchronous post-accept events', async () => {
    const sdk = createMockSdk({
      setConsent: vi.fn(),
      setAnalyticsCollectionEnabled: vi.fn()
    });
    const sdkLoader = vi.fn(() => Promise.resolve(sdk));
    let allowed = false;

    const adapter = createFirebaseAnalyticsAdapter(VALID_CONFIG, {
      initialAnalyticsConsent: false,
      getAnalyticsConsent: () => allowed,
      sdkLoader
    });

    adapter?.logEvent('pre_consent_event');
    expect(sdkLoader).not.toHaveBeenCalled();

    allowed = true;
    adapter?.logEvent('accept_cookies');
    await flushMicrotasks();

    expect(sdkLoader).toHaveBeenCalledTimes(1);
    expect(sdk.logEvent).toHaveBeenCalledWith(expect.anything(), 'accept_cookies', undefined);
  });

  it('registers Firebase Analytics LOG_SINK via provideFirebaseAnalytics only when configured and enabled', () => {
    const appCoreConfig: AppCoreConfig = {
      siteUrl: 'https://example.test',
      storagePrefix: 'test:',
      titleKey: 'site.title',
      descriptionKey: 'site.description',
      organizationNameKey: 'site.organizationName',
      cookieConsent: { enabled: true, showDecline: true, position: 'right', useInverseColorMode: true },
      defaultLanguage: 'en',
      supportedLanguages: [{ code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr' }],
      defaultColorMode: 'system',
      defaultTextSize: 'default'
    };

    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig(appCoreConfig),
        { provide: LOCAL_STORAGE, useValue: null },
        provideFirebaseAnalytics(null)
      ]
    });
    expect(TestBed.inject(LOG_SINK, [])).toEqual([]);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig(appCoreConfig),
        { provide: LOCAL_STORAGE, useValue: null },
        provideFirebaseAnalytics(VALID_CONFIG)
      ]
    });
    expect(TestBed.inject(LOG_SINK, []).map((s) => s.name)).toEqual([FIREBASE_ANALYTICS_LOG_SINK_NAME]);
    TestBed.resetTestingModule();
  });
});
