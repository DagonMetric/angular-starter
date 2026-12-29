import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { LOG_SINK } from '@core/services/logger/logger.models';
import { LoggerService } from '@core/services/logger/logger.service';
import { LOCAL_STORAGE } from '@core/tokens/browser-tokens';
import { type SiteConfig, provideSiteConfig } from '@core/tokens/site-config.token';

import { provideCookieConsentConfig } from './cookie-consent.models';
import { CookieConsentService } from './cookie-consent.service';

const createTestSiteConfig = (cookieConsent?: SiteConfig['cookieConsent']): SiteConfig => ({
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

  it('allows analytics by default when cookieConsent is disabled in SITE_CONFIG', () => {
    TestBed.configureTestingModule({
      providers: [
        provideSiteConfig(
          createTestSiteConfig({ enabled: false, showDecline: true, position: 'right', useInverseColorMode: true })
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
        provideSiteConfig(
          createTestSiteConfig({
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
        provideSiteConfig(
          createTestSiteConfig({ enabled: false, showDecline: true, position: 'right', useInverseColorMode: true })
        ),
        provideCookieConsentConfig({
          enabled: true,
          showDecline: false,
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
    expect(service.learnMorePath).toBe('/cookies');
    expect(service.storageKey).toBe('custom:cc');
    expect(service.position).toBe('left');
    expect(service.useInverseColorMode).toBe(false);
    expect(service.isAnalyticsAllowed()).toBe(true);
  });

  it('allows analytics without prior consent when showDecline is false, and blocks analytics if explicitly declined', () => {
    TestBed.configureTestingModule({
      providers: [
        provideSiteConfig(
          createTestSiteConfig({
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
    expect(service.decision()).toBeNull();
    expect(service.hasDecision()).toBe(false);
    expect(service.shouldShowBanner()).toBe(true);
    expect(service.isAnalyticsAllowed()).toBe(true);

    service.decline();
    expect(service.decision()).toBe('declined');
    expect(service.shouldShowBanner()).toBe(true);
    expect(service.isAnalyticsAllowed()).toBe(false);

    service.accept();
    expect(service.decision()).toBe('accepted');
    expect(service.shouldShowBanner()).toBe(false);
    expect(service.isAnalyticsAllowed()).toBe(true);
  });

  it('avoids circular DI when a LOG_SINK factory injects CookieConsentService', () => {
    TestBed.configureTestingModule({
      providers: [
        provideSiteConfig(
          createTestSiteConfig({ enabled: true, showDecline: true, position: 'right', useInverseColorMode: true })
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
