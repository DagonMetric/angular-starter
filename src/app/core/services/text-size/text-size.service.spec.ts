import { PlatformLocation } from '@angular/common';
import { Component, DOCUMENT, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { LoggerService } from '@core/services/logger/logger.service';
import { LOCAL_STORAGE } from '@core/tokens/browser-tokens';
import { type SiteConfig, provideSiteConfig } from '@core/tokens/site-config.token';

import { provideTextSizeConfig } from './text-size.models';
import { TextSizeService } from './text-size.service';

@Component({ selector: 'app-test-dummy', template: '' })
class TestDummyComponent {}

const createTestSiteConfig = (defaultTextSize: SiteConfig['defaultTextSize'] = 'default'): SiteConfig => ({
  siteUrl: 'https://example.test',
  storagePrefix: 'test:',
  layout: 'topbar-drawer',
  brand: {
    nameKey: 'brand.name',
    organizationName: 'Example Org',
    logoPath: '/icons/logo.svg',
    logoAltKey: 'brand.logoAlt',
    logoWidth: 32,
    logoHeight: 32
  },
  seo: { titleKey: 'seo.title', descriptionKey: 'seo.description' },
  defaultLanguage: 'en',
  supportedLanguages: [{ code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr' }],
  defaultColorMode: 'system',
  defaultTextSize,
  navigation: [],
  footerLinks: []
});

function createMemoryStorage(initial: Record<string, string> = {}): Storage {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return store.size;
    },
    clear: () => {
      store.clear();
    },
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, value);
    }
  };
}

describe('TextSizeService', () => {
  const clearCookies = (): void => {
    const doc = TestBed.inject(DOCUMENT);
    doc.cookie = 'test%3Atext-size=; Path=/; Max-Age=0; SameSite=Lax';
    doc.cookie = 'custom.font=; Path=/; Max-Age=0; SameSite=Lax';
  };

  afterEach(() => {
    clearCookies();
    TestBed.resetTestingModule();
  });

  it('initializes from SITE_CONFIG default and applies data-text-size', () => {
    TestBed.configureTestingModule({
      providers: [
        provideSiteConfig(createTestSiteConfig('default')),
        { provide: LOCAL_STORAGE, useValue: createMemoryStorage() }
      ]
    });

    const service = TestBed.inject(TextSizeService);
    const doc = TestBed.inject(DOCUMENT);

    expect(service.textSize()).toBe('default');
    expect(doc.documentElement.getAttribute('data-text-size')).toBe('default');
  });

  it('restores valid persisted text size from storage', () => {
    const storage = createMemoryStorage({ 'test:text-size': 'large' });
    TestBed.configureTestingModule({
      providers: [provideSiteConfig(createTestSiteConfig('default')), { provide: LOCAL_STORAGE, useValue: storage }]
    });

    const service = TestBed.inject(TextSizeService);

    expect(service.textSize()).toBe('large');
  });

  it('prioritizes URL query param over storage on init and persists in browser', () => {
    const storage = createMemoryStorage({ 'test:text-size': 'small' });
    TestBed.configureTestingModule({
      providers: [
        provideSiteConfig(createTestSiteConfig('default')),
        { provide: LOCAL_STORAGE, useValue: storage },
        {
          provide: PlatformLocation,
          useValue: {
            pathname: '/',
            search: '?text-size=large',
            getBaseHrefFromDOM: () => '/',
            onPopState: () => () => undefined,
            onHashChange: () => () => undefined
          }
        }
      ]
    });

    const service = TestBed.inject(TextSizeService);
    const doc = TestBed.inject(DOCUMENT);

    expect(service.textSize()).toBe('large');
    expect(doc.documentElement.getAttribute('data-text-size')).toBe('large');
    expect(storage.getItem('test:text-size')).toBe('large');
  });

  it('reads query param safely during SSR without touching localStorage', () => {
    const storage = createMemoryStorage({ 'test:text-size': 'small' });
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        provideSiteConfig(createTestSiteConfig('default')),
        { provide: LOCAL_STORAGE, useValue: storage },
        {
          provide: PlatformLocation,
          useValue: {
            pathname: '/',
            search: '?text-size=large',
            getBaseHrefFromDOM: () => '/',
            onPopState: () => () => undefined,
            onHashChange: () => () => undefined
          }
        }
      ]
    });

    const service = TestBed.inject(TextSizeService);
    const doc = TestBed.inject(DOCUMENT);

    expect(service.textSize()).toBe('large');
    expect(doc.documentElement.getAttribute('data-text-size')).toBe('large');
    expect(storage.getItem('test:text-size')).toBe('small');
  });

  it('syncs text size on NavigationEnd query param and updates URL when setTextSize changes it', async () => {
    const storage = createMemoryStorage();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideSiteConfig(createTestSiteConfig('default')),
        { provide: LOCAL_STORAGE, useValue: storage }
      ]
    });

    const router = TestBed.inject(Router);
    const service = TestBed.inject(TextSizeService);

    await router.navigateByUrl('/about?text-size=large');
    expect(service.textSize()).toBe('large');
    expect(storage.getItem('test:text-size')).toBe('large');

    service.setTextSize('small');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(router.url).toBe('/about?text-size=small');
  });

  it('matches text-size query param keys and values case-insensitively', async () => {
    const storage = createMemoryStorage();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideSiteConfig(createTestSiteConfig('default')),
        { provide: LOCAL_STORAGE, useValue: storage }
      ]
    });

    const router = TestBed.inject(Router);
    const service = TestBed.inject(TextSizeService);

    await router.navigateByUrl('/about?TEXT-SIZE=LARGE');
    expect(service.textSize()).toBe('large');
    expect(storage.getItem('test:text-size')).toBe('large');

    service.setTextSize('small');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(router.url).toBe('/about?text-size=small');
  });

  it('supports configurable storageKey and queryParam via provideTextSizeConfig', async () => {
    const storage = createMemoryStorage({ 'custom.font': 'large' });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideSiteConfig(createTestSiteConfig('default')),
        provideTextSizeConfig({ storageKey: 'custom.font', queryParam: 'font' }),
        { provide: LOCAL_STORAGE, useValue: storage }
      ]
    });

    const router = TestBed.inject(Router);
    const service = TestBed.inject(TextSizeService);

    expect(service.storageKey).toBe('custom.font');
    expect(service.queryParam).toBe('font');
    expect(service.textSize()).toBe('large');

    await router.navigateByUrl('/about?FONT=SMALL');
    expect(service.textSize()).toBe('small');
    expect(storage.getItem('custom.font')).toBe('small');

    service.setTextSize('default');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(router.url).toBe('/about?font=default');
  });

  it('updates, persists, and cycles small -> default -> large', () => {
    const storage = createMemoryStorage();
    TestBed.configureTestingModule({
      providers: [provideSiteConfig(createTestSiteConfig('small')), { provide: LOCAL_STORAGE, useValue: storage }]
    });

    const service = TestBed.inject(TextSizeService);
    const doc = TestBed.inject(DOCUMENT);

    service.cycleTextSize();
    expect(service.textSize()).toBe('default');
    expect(storage.getItem('test:text-size')).toBe('default');
    expect(doc.documentElement.getAttribute('data-text-size')).toBe('default');

    service.cycleTextSize();
    expect(service.textSize()).toBe('large');

    service.cycleTextSize();
    expect(service.textSize()).toBe('small');
  });

  it('cleans up text-size query param after applying when cleanupQueryParam is true', async () => {
    const storage = createMemoryStorage();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideSiteConfig(createTestSiteConfig('default')),
        provideTextSizeConfig({ cleanupQueryParam: true }),
        { provide: LOCAL_STORAGE, useValue: storage }
      ]
    });

    const router = TestBed.inject(Router);
    const service = TestBed.inject(TextSizeService);

    await router.navigateByUrl('/about?text-size=large&foo=bar');
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(service.textSize()).toBe('large');
    expect(storage.getItem('test:text-size')).toBe('large');
    expect(router.url).toBe('/about?foo=bar');
  });

  it('tracks text size changes only when trackEvent is true and supports custom eventName', () => {
    // Default: trackEvent is disabled
    TestBed.configureTestingModule({
      providers: [
        provideSiteConfig(createTestSiteConfig('default')),
        { provide: LOCAL_STORAGE, useValue: createMemoryStorage() }
      ]
    });

    const defaultService = TestBed.inject(TextSizeService);
    const defaultLogger = TestBed.inject(LoggerService);
    defaultService.setTextSize('large');
    expect(defaultLogger.events()).toEqual([]);

    // Enabled with custom eventName
    clearCookies();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideSiteConfig(createTestSiteConfig('default')),
        provideTextSizeConfig({ trackEvent: true, eventName: 'font_scale_changed' }),
        { provide: LOCAL_STORAGE, useValue: createMemoryStorage() }
      ]
    });

    const trackedService = TestBed.inject(TextSizeService);
    const trackedLogger = TestBed.inject(LoggerService);
    expect(trackedService.eventName).toBe('font_scale_changed');

    trackedService.setTextSize('large');
    trackedService.setTextSize('large'); // unchanged: should not track again
    expect(trackedLogger.events().length).toBe(1);
    expect(trackedLogger.events()[0]?.name).toBe('font_scale_changed');
    expect(trackedLogger.events()[0]?.params).toMatchObject({ text_size: 'large' });
  });
});
