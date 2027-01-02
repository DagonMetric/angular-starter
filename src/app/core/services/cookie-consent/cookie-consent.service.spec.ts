import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { LOG_SINK } from '@core/services/logger/logger.models';
import { LoggerService } from '@core/services/logger/logger.service';
import { LOCAL_STORAGE } from '@core/tokens/browser-tokens';
import { type AppCoreConfig, provideAppCoreConfig } from '@core/tokens/app-core-config.token';

import { provideCookieConsentConfig } from './cookie-consent.models';
import { CookieConsentService } from './cookie-consent.service';

const createTestAppCoreConfig = (cookieConsent?: AppCoreConfig['cookieConsent']): AppCoreConfig => ({
  siteUrl: 'https://example.test',
  storagePrefix: 'test:',
  titleKey: 'site.title',
  descriptionKey: 'site.description',
  organizationNameKey: 'site.organizationName',
  cookieConsent,
  defaultLanguage: 'en',
  supportedLanguages: [{ code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr' }],
  defaultColorMode: 'system',
  defaultTextSize: 'default'
});

describe('CookieConsentService', () => {
  afterEach(() => {
    const doc = TestBed.inject(DOCUMENT);
    doc.cookie = 'test%3Acookie-consent=; Path=/; Max-Age=0; SameSite=Lax';
    TestBed.resetTestingModule();
  });

  it('allows analytics by default when cookieConsent is disabled in APP_CORE_CONFIG', () => {
    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig(
          createTestAppCoreConfig({ enabled: false, showDecline: true, position: 'right', useInverseColorMode: true })
        ),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const service = TestBed.inject(CookieConsentService);
    expect(service.enabled).toBe(false);
    expect(service.decision()).toBeNull();
    expect(service.shouldShowBanner()).toBe(false);
    expect(service.isAnalyticsAllowed()).toBe(true);
  });

  it('blocks analytics until accepted when cookieConsent is enabled, and persists accept/decline/reset', () => {
    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig(
          createTestAppCoreConfig({
            enabled: true,
            showDecline: true,
            learnMorePath: '/privacy',
            position: 'right',
            useInverseColorMode: true
          })
        ),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const service = TestBed.inject(CookieConsentService);
    const logger = TestBed.inject(LoggerService);

    expect(service.enabled).toBe(true);
    expect(service.learnMorePath).toBe('/privacy');
    expect(service.decision()).toBeNull();
    expect(service.hasDecision()).toBe(false);
    expect(service.shouldShowBanner()).toBe(true);
    expect(service.isAnalyticsAllowed()).toBe(false);

    service.accept();
    expect(service.decision()).toBe('accepted');
    expect(service.hasDecision()).toBe(true);
    expect(service.shouldShowBanner()).toBe(false);
    expect(service.isAnalyticsAllowed()).toBe(true);
    expect(logger.events().some((e) => e.name === 'accept_cookies')).toBe(true);

    service.decline();
    expect(service.decision()).toBe('declined');
    expect(service.shouldShowBanner()).toBe(false);
    expect(service.isAnalyticsAllowed()).toBe(false);
    expect(logger.events().some((e) => e.name === 'decline_cookies')).toBe(true);

    service.reset();
    expect(service.decision()).toBeNull();
    expect(service.hasDecision()).toBe(false);
    expect(service.shouldShowBanner()).toBe(true);
    expect(service.isAnalyticsAllowed()).toBe(false);
  });

  it('supports provideCookieConsentConfig overrides', () => {
    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig(
          createTestAppCoreConfig({ enabled: false, showDecline: true, position: 'right', useInverseColorMode: true })
        ),
        provideCookieConsentConfig({
          enabled: true,
          showDecline: false,
          repromptDeclinedAfterDays: 30,
          learnMorePath: '/cookies',
          storageKey: 'custom:cc',
          position: 'left',
          useInverseColorMode: false
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const service = TestBed.inject(CookieConsentService);
    expect(service.enabled).toBe(true);
    expect(service.showDecline).toBe(false);
    expect(service.repromptDeclinedAfterDays).toBe(30);
    expect(service.learnMorePath).toBe('/cookies');
    expect(service.storageKey).toBe('custom:cc');
    expect(service.position).toBe('left');
    expect(service.useInverseColorMode).toBe(false);
    expect(service.isAnalyticsAllowed()).toBe(true);
  });

  it('allows analytics without prior consent when showDecline is false, hides banner and blocks analytics when declined', () => {
    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig(
          createTestAppCoreConfig({
            enabled: true,
            showDecline: false,
            position: 'right',
            useInverseColorMode: true
          })
        ),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const service = TestBed.inject(CookieConsentService);
    expect(service.enabled).toBe(true);
    expect(service.showDecline).toBe(false);
    expect(service.repromptDeclinedAfterDays).toBeNull();
    expect(service.decision()).toBeNull();
    expect(service.declinedAt()).toBeNull();
    expect(service.hasDecision()).toBe(false);
    expect(service.shouldShowBanner()).toBe(true);
    expect(service.isAnalyticsAllowed()).toBe(true);

    service.decline();
    expect(service.decision()).toBe('declined');
    expect(service.declinedAt()).not.toBeNull();
    expect(service.isDeclineExpired()).toBe(false);
    expect(service.shouldShowBanner()).toBe(false);
    expect(service.isAnalyticsAllowed()).toBe(false);

    service.accept();
    expect(service.decision()).toBe('accepted');
    expect(service.declinedAt()).toBeNull();
    expect(service.isDeclineExpired()).toBe(false);
    expect(service.shouldShowBanner()).toBe(false);
    expect(service.isAnalyticsAllowed()).toBe(true);
  });

  it('re-prompts declined users after repromptDeclinedAfterDays while keeping analytics blocked until accepted', () => {
    const baseTime = new Date('2026-01-01T00:00:00.000Z').getTime();
    const thirtyDaysMs = 30 * 86_400_000;
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(baseTime);

    try {
      const storageMap = new Map<string, string>();
      const fakeStorage = {
        getItem: (key: string) => storageMap.get(key) ?? null,
        setItem: (key: string, value: string) => {
          storageMap.set(key, value);
        },
        removeItem: (key: string) => {
          storageMap.delete(key);
        }
      } as unknown as Storage;

      const config = createTestAppCoreConfig({
        enabled: true,
        showDecline: false,
        repromptDeclinedAfterDays: 30,
        position: 'right',
        useInverseColorMode: true
      });

      TestBed.configureTestingModule({
        providers: [provideAppCoreConfig(config), { provide: LOCAL_STORAGE, useValue: fakeStorage }]
      });

      const service = TestBed.inject(CookieConsentService);
      service.decline();
      expect(service.shouldShowBanner()).toBe(false);
      expect(service.isAnalyticsAllowed()).toBe(false);
      expect(storageMap.get('test:cookie-consent')).toBe(`declined:${String(baseTime)}`);

      // Still within 30 days on next visit -> banner stays hidden, analytics stays blocked
      nowSpy.mockReturnValue(baseTime + thirtyDaysMs - 1000);
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [provideAppCoreConfig(config), { provide: LOCAL_STORAGE, useValue: fakeStorage }]
      });
      const beforeExpiry = TestBed.inject(CookieConsentService);
      expect(beforeExpiry.decision()).toBe('declined');
      expect(beforeExpiry.isDeclineExpired()).toBe(false);
      expect(beforeExpiry.shouldShowBanner()).toBe(false);
      expect(beforeExpiry.isAnalyticsAllowed()).toBe(false);

      // At 30 days -> re-prompts while keeping analytics blocked
      nowSpy.mockReturnValue(baseTime + thirtyDaysMs);
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [provideAppCoreConfig(config), { provide: LOCAL_STORAGE, useValue: fakeStorage }]
      });
      const afterExpiry = TestBed.inject(CookieConsentService);
      expect(afterExpiry.decision()).toBe('declined');
      expect(afterExpiry.isDeclineExpired()).toBe(true);
      expect(afterExpiry.shouldShowBanner()).toBe(true);
      expect(afterExpiry.isAnalyticsAllowed()).toBe(false);

      // Re-declining refreshes timestamp and hides banner again
      afterExpiry.decline();
      expect(afterExpiry.isDeclineExpired()).toBe(false);
      expect(afterExpiry.shouldShowBanner()).toBe(false);
      expect(afterExpiry.isAnalyticsAllowed()).toBe(false);
      expect(afterExpiry.declinedAt()).toBe(baseTime + thirtyDaysMs);

      // Accepted decisions never re-prompt regardless of elapsed time
      afterExpiry.accept();
      nowSpy.mockReturnValue(baseTime + thirtyDaysMs * 10);
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [provideAppCoreConfig(config), { provide: LOCAL_STORAGE, useValue: fakeStorage }]
      });
      const acceptedLater = TestBed.inject(CookieConsentService);
      expect(acceptedLater.decision()).toBe('accepted');
      expect(acceptedLater.isDeclineExpired()).toBe(false);
      expect(acceptedLater.shouldShowBanner()).toBe(false);
      expect(acceptedLater.isAnalyticsAllowed()).toBe(true);
    } finally {
      nowSpy.mockRestore();
    }
  });

  it('avoids circular DI when a LOG_SINK factory injects CookieConsentService', () => {
    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig(
          createTestAppCoreConfig({ enabled: true, showDecline: true, position: 'right', useInverseColorMode: true })
        ),
        { provide: LOCAL_STORAGE, useValue: null },
        {
          provide: LOG_SINK,
          multi: true,
          useFactory: () => {
            const consent = TestBed.inject(CookieConsentService);
            return {
              name: 'consentTestSink',
              write: () => {
                consent.isAnalyticsAllowed();
              }
            };
          }
        }
      ]
    });

    const logger = TestBed.inject(LoggerService);
    const consent = TestBed.inject(CookieConsentService);
    expect(logger).toBeDefined();
    expect(consent.isAnalyticsAllowed()).toBe(false);
  });
});
