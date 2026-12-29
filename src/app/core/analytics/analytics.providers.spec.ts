import { TestBed } from '@angular/core/testing';

import { LOG_SINK } from '@core/services/logger/logger.models';
import { FIREBASE_ANALYTICS_LOG_SINK_NAME } from '@core/services/logger/providers/firebase-analytics-logger.sink';
import { GTAG_LOG_SINK_NAME } from '@core/services/logger/providers/gtag-logger.sink';
import { LOCAL_STORAGE } from '@core/tokens/browser-tokens';
import { type SiteConfig, provideSiteConfig } from '@core/tokens/site-config.token';

import { provideAppAnalytics } from './analytics.providers';

const TEST_SITE_CONFIG: SiteConfig = {
  siteUrl: 'https://example.test',
  storagePrefix: 'test:',
  titleKey: 'site.title',
  descriptionKey: 'site.description',
  organizationNameKey: 'site.organizationName',
  cookieConsent: {
    enabled: true,
    showDecline: true,
    position: 'right',
    useInverseColorMode: true
  },
  defaultLanguage: 'en',
  supportedLanguages: [{ code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr' }],
  defaultColorMode: 'system',
  defaultTextSize: 'default'
};

const TEST_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyTestKey',
  appId: '1:1234567890:web:abcdef123456',
  measurementId: 'G-FIREBASE01'
};

describe('provideAppAnalytics', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('registers no analytics sink when neither gtagMeasurementId nor firebaseConfig is configured', () => {
    TestBed.configureTestingModule({
      providers: [
        provideSiteConfig(TEST_SITE_CONFIG),
        { provide: LOCAL_STORAGE, useValue: null },
        provideAppAnalytics({ gtagMeasurementId: null, firebaseConfig: null })
      ]
    });

    const sinks = TestBed.inject(LOG_SINK, []);
    expect(sinks).toEqual([]);
  });

  it('registers only gtag sink when gtagMeasurementId is configured', () => {
    TestBed.configureTestingModule({
      providers: [
        provideSiteConfig(TEST_SITE_CONFIG),
        { provide: LOCAL_STORAGE, useValue: null },
        provideAppAnalytics({ gtagMeasurementId: 'G-GTAG00001', firebaseConfig: null })
      ]
    });

    const sinks = TestBed.inject(LOG_SINK, []);
    expect(sinks.map((s) => s.name)).toEqual([GTAG_LOG_SINK_NAME]);
  });

  it('registers only Firebase Analytics sink when gtagMeasurementId is null and firebaseConfig is configured', () => {
    TestBed.configureTestingModule({
      providers: [
        provideSiteConfig(TEST_SITE_CONFIG),
        { provide: LOCAL_STORAGE, useValue: null },
        provideAppAnalytics({ gtagMeasurementId: null, firebaseConfig: TEST_FIREBASE_CONFIG })
      ]
    });

    const sinks = TestBed.inject(LOG_SINK, []);
    expect(sinks.map((s) => s.name)).toEqual([FIREBASE_ANALYTICS_LOG_SINK_NAME]);
  });

  it('prefers gtag and avoids duplicate sinks when both gtagMeasurementId and firebaseConfig are set', () => {
    TestBed.configureTestingModule({
      providers: [
        provideSiteConfig(TEST_SITE_CONFIG),
        { provide: LOCAL_STORAGE, useValue: null },
        provideAppAnalytics({ gtagMeasurementId: 'G-GTAG00001', firebaseConfig: TEST_FIREBASE_CONFIG })
      ]
    });

    const sinks = TestBed.inject(LOG_SINK, []);
    expect(sinks.map((s) => s.name)).toEqual([GTAG_LOG_SINK_NAME]);
  });

  it('registers no analytics sink when disabled is true', () => {
    TestBed.configureTestingModule({
      providers: [
        provideSiteConfig(TEST_SITE_CONFIG),
        { provide: LOCAL_STORAGE, useValue: null },
        provideAppAnalytics(
          { gtagMeasurementId: 'G-GTAG00001', firebaseConfig: TEST_FIREBASE_CONFIG },
          { disabled: true }
        )
      ]
    });

    const sinks = TestBed.inject(LOG_SINK, []);
    expect(sinks).toEqual([]);
  });
});
