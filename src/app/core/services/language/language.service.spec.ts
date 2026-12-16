import { PlatformLocation } from '@angular/common';
import { Component, DOCUMENT, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { type ActivatedRouteSnapshot, Router, provideRouter } from '@angular/router';

import { LoggerService } from '@core/services/logger/logger.service';
import { LOCAL_STORAGE, NAVIGATOR } from '@core/tokens/browser-tokens';
import { type SiteConfig, provideSiteConfig } from '@core/tokens/site-config.token';

import {
  buildLocalizedPath,
  extractLanguageFromUrl,
  extractLanguagePrefixFromUrl,
  interpolateTranslation,
  provideLanguageConfig,
  provideTranslations,
  stripLanguagePrefix
} from './language.models';
import { LanguageService } from './language.service';
import { LocalizedRoutePipe } from './localized-route.pipe';
import { LocalizedRouteReuseStrategy } from './localized-route-reuse.strategy';

@Component({ selector: 'app-test-dummy', template: '' })
class TestDummyComponent {}

const createTestSiteConfig = (): SiteConfig => ({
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
  supportedLanguages: [
    { code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr', intlLocale: 'en-US' },
    { code: 'my', nativeLabel: 'မြန်မာ', englishLabel: 'Myanmar', dir: 'ltr', intlLocale: 'my-MM' }
  ],
  defaultColorMode: 'system',
  defaultTextSize: 'default',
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

describe('language.models helpers', () => {
  const supported = ['en', 'my'];

  it('extracts language prefix or null when absent', () => {
    expect(extractLanguagePrefixFromUrl('/', supported)).toBeNull();
    expect(extractLanguagePrefixFromUrl('/about', supported)).toBeNull();
    expect(extractLanguagePrefixFromUrl('/my', supported)).toBe('my');
    expect(extractLanguagePrefixFromUrl('/my/about', supported)).toBe('my');
  });

  it('extracts language from optional URL prefix', () => {
    expect(extractLanguageFromUrl('/', supported, 'en')).toBe('en');
    expect(extractLanguageFromUrl('/about?tab=1', supported, 'en')).toBe('en');
    expect(extractLanguageFromUrl('/my', supported, 'en')).toBe('my');
    expect(extractLanguageFromUrl('/my/about#team', supported, 'en')).toBe('my');
  });

  it('strips language prefix cleanly', () => {
    expect(stripLanguagePrefix('/my/about?x=1', supported)).toBe('/about?x=1');
    expect(stripLanguagePrefix('/my', supported)).toBe('/');
    expect(stripLanguagePrefix('/about', supported)).toBe('/about');
  });

  it('builds localized paths preserving query and hash', () => {
    expect(buildLocalizedPath('/', 'en', 'en', supported)).toBe('/');
    expect(buildLocalizedPath('/', 'my', 'en', supported)).toBe('/my');
    expect(buildLocalizedPath('/about?a=1#top', 'my', 'en', supported)).toBe('/my/about?a=1#top');
    expect(buildLocalizedPath('/my/about?a=1#top', 'en', 'en', supported)).toBe('/about?a=1#top');
  });

  it('interpolates {{param}} placeholders', () => {
    expect(interpolateTranslation('© {{year}} {{org}}', { year: 2026, org: 'Acme' })).toBe('© 2026 Acme');
  });
});

describe('LanguageService', () => {
  afterEach(() => {
    const doc = TestBed.inject(DOCUMENT);
    doc.cookie = 'test%3Alanguage=; Path=/; Max-Age=0; SameSite=Lax';
    doc.cookie = 'custom.lang=; Path=/; Max-Age=0; SameSite=Lax';
    TestBed.resetTestingModule();
  });

  it('translates keys with fallback to default language and raw key', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideSiteConfig(createTestSiteConfig()),
        provideTranslations({
          en: {
            'nav.home': 'Home',
            'only.en': 'English only',
            'common.greet': 'Hello {{name}}'
          },
          my: {
            'nav.home': 'ပင်မစာမျက်နှာ'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const service = TestBed.inject(LanguageService);
    const doc = TestBed.inject(DOCUMENT);

    expect(service.language()).toBe('en');
    expect(doc.documentElement.lang).toBe('en');
    expect(service.translate('nav.home')).toBe('Home');
    expect(service.translate('common.greet', { name: 'World' })).toBe('Hello World');

    service.setLanguage('my', { navigate: false });
    expect(service.language()).toBe('my');
    expect(doc.documentElement.lang).toBe('my');
    expect(service.translate('nav.home')).toBe('ပင်မစာမျက်နှာ');
    expect(service.translate('only.en')).toBe('English only');
    expect(service.translate('missing.key')).toBe('missing.key');
  });

  it('restores persisted language from localStorage when URL has no query param or prefix', () => {
    const storage = createMemoryStorage({ 'test:language': 'my' });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideSiteConfig(createTestSiteConfig()),
        { provide: LOCAL_STORAGE, useValue: storage }
      ]
    });

    const service = TestBed.inject(LanguageService);
    expect(service.language()).toBe('my');
  });

  it('prioritizes ?lang query param over storage (including SSR)', () => {
    const storage = createMemoryStorage({ 'test:language': 'en' });
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        provideRouter([]),
        provideSiteConfig(createTestSiteConfig()),
        { provide: LOCAL_STORAGE, useValue: storage },
        {
          provide: PlatformLocation,
          useValue: {
            pathname: '/',
            search: '?lang=my',
            getBaseHrefFromDOM: () => '/',
            onPopState: () => () => undefined,
            onHashChange: () => () => undefined
          }
        }
      ]
    });

    const service = TestBed.inject(LanguageService);
    const doc = TestBed.inject(DOCUMENT);

    expect(service.language()).toBe('my');
    expect(doc.documentElement.lang).toBe('my');
  });

  it('syncs with ?lang query param on NavigationEnd and strips stale ?lang on path navigation', async () => {
    const storage = createMemoryStorage();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideSiteConfig(createTestSiteConfig()),
        { provide: LOCAL_STORAGE, useValue: storage }
      ]
    });

    const router = TestBed.inject(Router);
    const service = TestBed.inject(LanguageService);

    await router.navigateByUrl('/about?lang=my&color-mode=dark');
    expect(service.language()).toBe('my');
    expect(storage.getItem('test:language')).toBe('my');

    service.setLanguage('en');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(service.language()).toBe('en');
    expect(router.url).toBe('/about?color-mode=dark');
  });

  it('matches language query param keys and values case-insensitively', async () => {
    const storage = createMemoryStorage();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideSiteConfig(createTestSiteConfig()),
        { provide: LOCAL_STORAGE, useValue: storage }
      ]
    });

    const router = TestBed.inject(Router);
    const service = TestBed.inject(LanguageService);

    await router.navigateByUrl('/about?LANG=MY');
    expect(service.language()).toBe('my');
    expect(storage.getItem('test:language')).toBe('my');

    service.setLanguage('en', { syncQueryParam: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(router.url).toBe('/about?lang=en');
  });

  it('supports configurable storageKey and queryParam via provideLanguageConfig', async () => {
    const storage = createMemoryStorage({ 'custom.lang': 'my' });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideSiteConfig(createTestSiteConfig()),
        provideLanguageConfig({ storageKey: 'custom.lang', queryParam: 'locale' }),
        { provide: LOCAL_STORAGE, useValue: storage }
      ]
    });

    const router = TestBed.inject(Router);
    const service = TestBed.inject(LanguageService);

    expect(service.storageKey).toBe('custom.lang');
    expect(service.queryParam).toBe('locale');
    expect(service.language()).toBe('my');

    await router.navigateByUrl('/about?LOCALE=EN');
    expect(service.language()).toBe('en');
    expect(storage.getItem('custom.lang')).toBe('en');

    service.setLanguage('my', { syncQueryParam: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(router.url).toBe('/about?locale=my');
  });

  it('supports syncQueryParam: true to update ?lang query param without changing path prefix', async () => {
    const storage = createMemoryStorage();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideSiteConfig(createTestSiteConfig()),
        { provide: LOCAL_STORAGE, useValue: storage }
      ]
    });

    const router = TestBed.inject(Router);
    const service = TestBed.inject(LanguageService);

    await router.navigateByUrl('/about');
    service.setLanguage('my', { syncQueryParam: true });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(service.language()).toBe('my');
    expect(router.url).toBe('/about?lang=my');
  });

  it('ignores unsupported language codes', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideSiteConfig(createTestSiteConfig()),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const service = TestBed.inject(LanguageService);
    service.setLanguage('fr', { navigate: false });

    expect(service.language()).toBe('en');
  });

  it('detects browser language from NAVIGATOR when detectBrowserLanguage is enabled', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideSiteConfig(createTestSiteConfig()),
        provideLanguageConfig({ detectBrowserLanguage: true }),
        { provide: LOCAL_STORAGE, useValue: null },
        {
          provide: NAVIGATOR,
          useValue: { languages: ['fr-FR', 'my-MM', 'en-US'], language: 'fr-FR' } as unknown as Navigator
        }
      ]
    });

    const service = TestBed.inject(LanguageService);
    expect(service.language()).toBe('my');
  });

  it('formats dates and numbers using active language intlLocale and returns raw input for invalid dates', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideSiteConfig(createTestSiteConfig()),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const service = TestBed.inject(LanguageService);

    expect(service.formatDate('2026-06-15')).toBe(
      new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date('2026-06-15T00:00:00Z'))
    );
    expect(service.formatDate('not-a-date')).toBe('not-a-date');
    expect(service.formatNumber(1234.5)).toBe(new Intl.NumberFormat('en-US').format(1234.5));

    service.setLanguage('my', { navigate: false });
    expect(service.formatDate('2026-06-15')).toBe(
      new Intl.DateTimeFormat('my-MM', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date('2026-06-15T00:00:00Z'))
    );
    expect(service.formatNumber(1234.5)).toBe(new Intl.NumberFormat('my-MM').format(1234.5));
  });

  it('tracks language changes only when trackEvent is true and supports custom eventName', () => {
    // Default: trackEvent is disabled
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideSiteConfig(createTestSiteConfig()),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const defaultService = TestBed.inject(LanguageService);
    const defaultLogger = TestBed.inject(LoggerService);
    defaultService.setLanguage('my', { navigate: false, persist: false });
    expect(defaultLogger.events()).toEqual([]);

    // Enabled with custom eventName
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideSiteConfig(createTestSiteConfig()),
        provideLanguageConfig({ trackEvent: true, eventName: 'locale_changed' }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const trackedService = TestBed.inject(LanguageService);
    const trackedLogger = TestBed.inject(LoggerService);
    expect(trackedService.eventName).toBe('locale_changed');

    trackedService.setLanguage('my', { navigate: false, persist: false });
    trackedService.setLanguage('my', { navigate: false, persist: false }); // unchanged: should not track again
    expect(trackedLogger.events().length).toBe(1);
    expect(trackedLogger.events()[0]?.name).toBe('locale_changed');
    expect(trackedLogger.events()[0]?.params).toMatchObject({ language: 'my' });
  });

  it('preserves scroll position via scroll: manual when navigating on language change', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideSiteConfig(createTestSiteConfig()),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const router = TestBed.inject(Router);
    const service = TestBed.inject(LanguageService);
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    service.setLanguage('my');
    expect(navigateSpy).toHaveBeenCalledWith('/my', { scroll: 'manual' });

    service.setLanguage('en', { syncQueryParam: true });
    expect(navigateSpy).toHaveBeenCalledWith(expect.anything(), { replaceUrl: true, scroll: 'manual' });
  });

  it('reuses localized parent routes that share the same layout component and children', () => {
    const strategy = new LocalizedRouteReuseStrategy();
    const sharedChildren = [{ path: '', component: TestDummyComponent }];
    const defaultParent = { path: '', component: TestDummyComponent, children: sharedChildren };
    const myParent = { path: 'my', component: TestDummyComponent, children: sharedChildren };
    const otherRoute = { path: 'other', component: TestDummyComponent };
    const createSnapshot = (routeConfig: ActivatedRouteSnapshot['routeConfig']): ActivatedRouteSnapshot =>
      ({ routeConfig }) as unknown as ActivatedRouteSnapshot;

    expect(strategy.shouldReuseRoute(createSnapshot(myParent), createSnapshot(defaultParent))).toBe(true);
    expect(strategy.shouldReuseRoute(createSnapshot(otherRoute), createSnapshot(defaultParent))).toBe(false);
  });

  it('transforms paths via LocalizedRoutePipe using active or explicit language', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideSiteConfig(createTestSiteConfig()),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const pipe = TestBed.runInInjectionContext(() => new LocalizedRoutePipe());
    expect(pipe.transform('/about', 'en')).toBe('/about');
    expect(pipe.transform('/about', 'my')).toBe('/my/about');
    expect(pipe.transform('/', 'my')).toBe('/my');
  });
});
