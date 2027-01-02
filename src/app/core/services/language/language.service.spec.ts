import { Directionality } from '@angular/cdk/bidi';
import { PlatformLocation, ViewportScroller } from '@angular/common';
import { Component, DOCUMENT, type OnDestroy, PLATFORM_ID, REQUEST, computed } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  type ActivatedRouteSnapshot,
  RouteReuseStrategy,
  Router,
  RouterOutlet,
  provideRouter,
  withInMemoryScrolling
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';

import { LoggerService } from '@core/services/logger/logger.service';
import { LOCAL_STORAGE, NAVIGATOR } from '@core/tokens/browser-tokens';
import { type AppCoreConfig, provideAppCoreConfig } from '@core/tokens/app-core-config.token';

import {
  type TranslationDictionary,
  buildLocalizedPath,
  buildLocalizedUrl,
  extractLanguageFromUrl,
  extractLanguagePrefixFromUrl,
  interpolateTranslation,
  matchSupportedLanguage,
  parseAcceptLanguageHeader,
  provideLanguageConfig,
  provideTranslations,
  stripLanguagePrefix
} from './language.models';
import { LanguageService, provideTranslationLoader } from './language.service';
import {
  LocalizedCurrencyPipe,
  LocalizedDatePipe,
  LocalizedDigitsPipe,
  LocalizedNumberPipe,
  LocalizedRelativeTimePipe
} from './localized-format.pipes';
import {
  extractNumberingSystem,
  formatMyanmarDate,
  isMyanmarLocale,
  localizeDigitsForLocale
} from './locale-format.utils';
import { LocalizedRoutePipe } from './localized-route.pipe';
import { LocalizedRouteReuseStrategy } from './localized-route-reuse.strategy';

@Component({ selector: 'app-test-dummy', template: '' })
class TestDummyComponent {}

const createTestAppCoreConfig = (overrides?: Partial<AppCoreConfig>): AppCoreConfig => ({
  siteUrl: 'https://example.test',
  storagePrefix: 'test:',
  titleKey: 'site.title',
  descriptionKey: 'site.description',
  organizationNameKey: 'site.organizationName',
  defaultLanguage: 'en',
  supportedLanguages: [
    { code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr', intlLocale: 'en-US' },
    { code: 'my', nativeLabel: 'မြန်မာ', englishLabel: 'Myanmar', dir: 'ltr', intlLocale: 'my-MM' }
  ],
  defaultColorMode: 'system',
  defaultTextSize: 'default',
  ...overrides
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

  it('extracts language prefix case-insensitively and ignores external URLs', () => {
    expect(extractLanguagePrefixFromUrl('/', supported)).toBeNull();
    expect(extractLanguagePrefixFromUrl('/about', supported)).toBeNull();
    expect(extractLanguagePrefixFromUrl('/my', supported)).toBe('my');
    expect(extractLanguagePrefixFromUrl('/MY/about/', supported)).toBe('my');
    expect(extractLanguagePrefixFromUrl('https://external.test/my/about', supported)).toBeNull();
  });

  it('extracts language from optional URL prefix', () => {
    expect(extractLanguageFromUrl('/', supported, 'en')).toBe('en');
    expect(extractLanguageFromUrl('/about?tab=1', supported, 'en')).toBe('en');
    expect(extractLanguageFromUrl('/my', supported, 'en')).toBe('my');
    expect(extractLanguageFromUrl('/my/about#team', supported, 'en')).toBe('my');
  });

  it('strips language prefix cleanly while normalizing slashes and preserving external schemes', () => {
    expect(stripLanguagePrefix('/my/about?x=1', supported)).toBe('/about?x=1');
    expect(stripLanguagePrefix('/MY/', supported)).toBe('/');
    expect(stripLanguagePrefix('//about/', supported)).toBe('/about');
    expect(stripLanguagePrefix('mailto:info@example.test', supported)).toBe('mailto:info@example.test');
  });

  it('builds localized paths across all routing strategies while preserving query, hash, and external URLs', () => {
    expect(buildLocalizedPath('/', 'en', 'en', supported)).toBe('/');
    expect(buildLocalizedPath('/', 'my', 'en', supported)).toBe('/my');
    expect(buildLocalizedPath('/about?a=1#top', 'my', 'en', supported)).toBe('/my/about?a=1#top');
    expect(buildLocalizedPath('/my/about?a=1#top', 'en', 'en', supported)).toBe('/about?a=1#top');
    expect(buildLocalizedPath('/about', 'en', 'en', supported, 'prefix-always')).toBe('/en/about');
    expect(buildLocalizedPath('/my/about', 'my', 'en', supported, 'query-param')).toBe('/about');
    expect(buildLocalizedPath('/my/about', 'my', 'en', supported, 'none')).toBe('/about');
    expect(buildLocalizedPath('https://docs.example.test', 'my', 'en', supported)).toBe('https://docs.example.test');
  });

  it('builds localized URLs including query-param strategy without corrupting hashes', () => {
    expect(buildLocalizedUrl('/jobs?page=2#results', 'my', 'en', supported, { routingStrategy: 'query-param' })).toBe(
      '/jobs?page=2&lang=my#results'
    );
    expect(
      buildLocalizedUrl('/jobs?page=2&lang=my#results', 'en', 'en', supported, { routingStrategy: 'query-param' })
    ).toBe('/jobs?page=2#results');
    expect(buildLocalizedUrl('/about', 'en', 'en', supported, { routingStrategy: 'prefix-always' })).toBe('/en/about');
  });

  it('interpolates {{param}} placeholders including dot/hyphen keys and booleans', () => {
    expect(interpolateTranslation('© {{year}} {{org}}', { year: 2026, org: 'Acme' })).toBe('© 2026 Acme');
    expect(
      interpolateTranslation('Hi {{user.name}} ({{is_active}}) {{unknown}}', {
        'user.name': 'Aye',
        is_active: true
      })
    ).toBe('Hi Aye (true) {{unknown}}');
  });

  it('parses RFC 9110 Accept-Language headers sorted by quality weight', () => {
    expect(parseAcceptLanguageHeader('fr-CH, fr;q=0.9, my-MM;q=0.95, en;q=0.8, *;q=0.5, de;q=0')).toEqual([
      'fr-CH',
      'my-MM',
      'fr',
      'en'
    ]);
    expect(parseAcceptLanguageHeader('')).toEqual([]);
    expect(parseAcceptLanguageHeader(null)).toEqual([]);
  });

  it('matches supported languages by exact tag, Intl.Locale script inference, and primary subtag', () => {
    const candidates = [
      { code: 'en', hreflang: 'en-US', intlLocale: 'en-US' },
      { code: 'zh-hans', hreflang: 'zh-Hans', intlLocale: 'zh-CN' },
      { code: 'zh-hant', hreflang: 'zh-Hant', intlLocale: 'zh-TW' },
      { code: 'my', intlLocale: 'my-MM' }
    ];

    expect(matchSupportedLanguage(['zh-HK', 'en-US'], candidates)).toBe('zh-hant');
    expect(matchSupportedLanguage(['zh-SG'], candidates)).toBe('zh-hans');
    expect(matchSupportedLanguage(['my_MM'], candidates)).toBe('my');
    expect(matchSupportedLanguage(['fr-FR'], candidates)).toBeNull();
  });
});

describe('LanguageService', () => {
  afterEach(() => {
    const doc = TestBed.inject(DOCUMENT);
    doc.cookie = 'test%3Alanguage=; Path=/; Max-Age=0; SameSite=Lax';
    doc.cookie = 'custom.lang=; Path=/; Max-Age=0; SameSite=Lax';
    TestBed.resetTestingModule();
  });

  it('translates keys with fallback chain, hasTranslation checks, and custom fallback text', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(createTestAppCoreConfig()),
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
    expect(service.isMultiLanguage).toBe(true);
    expect(doc.documentElement.lang).toBe('en');
    expect(service.translate('nav.home')).toBe('Home');
    expect(service.translate('common.greet', { name: 'World' })).toBe('Hello World');
    expect(service.hasTranslation('nav.home')).toBe(true);

    service.setLanguage('my', { navigate: false });
    expect(service.language()).toBe('my');
    expect(doc.documentElement.lang).toBe('my');
    expect(service.translate('nav.home')).toBe('ပင်မစာမျက်နှာ');
    expect(service.translate('only.en')).toBe('English only');
    expect(service.hasTranslation('only.en')).toBe(true);
    expect(service.hasTranslation('only.en', { includeFallback: false })).toBe(false);
    expect(service.hasTranslation('missing.key')).toBe(false);
    expect(service.translate('missing.key')).toBe('missing.key');
    expect(service.translate('missing.key', { name: 'Guest' }, 'Welcome {{name}}')).toBe('Welcome Guest');
  });

  it('keeps unprefixed routes deterministic in prefix-except-default mode for zero-flicker SSR hydration while exposing resolvePreferredLanguage', () => {
    const storage = createMemoryStorage({ 'test:language': 'my' });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        { provide: LOCAL_STORAGE, useValue: storage },
        {
          provide: PlatformLocation,
          useValue: {
            pathname: '/about',
            search: '',
            hash: '',
            getBaseHrefFromDOM: () => '/',
            onPopState: () => () => undefined,
            onHashChange: () => () => undefined
          }
        }
      ]
    });

    const service = TestBed.inject(LanguageService);
    expect(service.language()).toBe('en');
    expect(service.resolvePreferredLanguage()).toBe('my');
    expect(storage.getItem('test:language')).toBe('my');
  });

  it('restores persisted language in standalone mode (without Router) and routingStrategy: none without resetting on route changes', async () => {
    const standaloneStorage = createMemoryStorage({ 'test:language': 'my' });
    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig(createTestAppCoreConfig()),
        { provide: LOCAL_STORAGE, useValue: standaloneStorage }
      ]
    });

    const standaloneService = TestBed.inject(LanguageService);
    expect(standaloneService.language()).toBe('my');
    standaloneService.setLanguage('en');
    expect(standaloneService.language()).toBe('en');

    TestBed.resetTestingModule();
    const routedStorage = createMemoryStorage({ 'test:language': 'my' });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideLanguageConfig({ routingStrategy: 'none' }),
        { provide: LOCAL_STORAGE, useValue: routedStorage }
      ]
    });

    const router = TestBed.inject(Router);
    const noneService = TestBed.inject(LanguageService);
    expect(noneService.language()).toBe('my');

    await router.navigateByUrl('/dashboard');
    expect(noneService.language()).toBe('my');
    expect(noneService.localizePath('/settings')).toBe('/settings');
  });

  it('prioritizes ?lang query param over storage (including SSR)', () => {
    const storage = createMemoryStorage({ 'test:language': 'en' });
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        provideRouter([]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        { provide: LOCAL_STORAGE, useValue: storage },
        {
          provide: PlatformLocation,
          useValue: {
            pathname: '/',
            search: '?lang=my',
            hash: '',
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
        provideAppCoreConfig(createTestAppCoreConfig()),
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

  it('matches language query param keys, values, and setLanguage codes case-insensitively', async () => {
    const storage = createMemoryStorage();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        { provide: LOCAL_STORAGE, useValue: storage }
      ]
    });

    const router = TestBed.inject(Router);
    const service = TestBed.inject(LanguageService);

    await router.navigateByUrl('/about?LANG=MY');
    expect(service.language()).toBe('my');
    expect(storage.getItem('test:language')).toBe('my');

    service.setLanguage('EN', { syncQueryParam: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(service.language()).toBe('en');
    expect(router.url).toBe('/about?lang=en');
  });

  it('supports configurable storageKey and queryParam via provideLanguageConfig', async () => {
    const storage = createMemoryStorage({ 'custom.lang': 'my' });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideLanguageConfig({ storageKey: 'custom.lang', queryParam: 'locale', routingStrategy: 'none' }),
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

  it('supports syncQueryParam: true and cleanupQueryParam: true URL normalization', async () => {
    const storage = createMemoryStorage();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideLanguageConfig({ cleanupQueryParam: true }),
        { provide: LOCAL_STORAGE, useValue: storage }
      ]
    });

    const router = TestBed.inject(Router);
    const service = TestBed.inject(LanguageService);

    await router.navigateByUrl('/about?lang=my&tab=overview');
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(service.language()).toBe('my');
    expect(router.url).toBe('/my/about?tab=overview');

    service.setLanguage('en', { syncQueryParam: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(service.language()).toBe('en');
  });

  it('supports prefix-always routing strategy with bare root auto-redirect', async () => {
    const storage = createMemoryStorage({ 'test:language': 'my' });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideLanguageConfig({ routingStrategy: 'prefix-always', autoRedirect: 'root' }),
        { provide: LOCAL_STORAGE, useValue: storage }
      ]
    });

    const router = TestBed.inject(Router);
    const service = TestBed.inject(LanguageService);

    expect(service.localizePath('/about', 'en')).toBe('/en/about');
    expect(service.localizePath('/about', 'my')).toBe('/my/about');

    await router.navigateByUrl('/');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(router.url).toBe('/my');

    service.setLanguage('en');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(router.url).toBe('/en');
  });

  it('supports query-param routing strategy preserving active language across route navigations', async () => {
    const storage = createMemoryStorage({ 'test:language': 'my' });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideLanguageConfig({ routingStrategy: 'query-param' }),
        { provide: LOCAL_STORAGE, useValue: storage }
      ]
    });

    const router = TestBed.inject(Router);
    const service = TestBed.inject(LanguageService);

    expect(service.language()).toBe('my');
    expect(service.localizePath('/about')).toBe('/about');
    expect(service.localizeUrl('/about')).toBe('/about?lang=my');

    await router.navigateByUrl('/about');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(service.language()).toBe('my');
    expect(router.url).toBe('/about?lang=my');

    service.setLanguage('en');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(router.url).toBe('/about');
  });

  it('supports opt-in autoRedirect: root in prefix-except-default mode without hijacking deep links', async () => {
    const storage = createMemoryStorage({ 'test:language': 'my' });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideLanguageConfig({ autoRedirect: 'root' }),
        { provide: LOCAL_STORAGE, useValue: storage }
      ]
    });

    const router = TestBed.inject(Router);
    const service = TestBed.inject(LanguageService);

    // Deep link /about stays in English
    await router.navigateByUrl('/about');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(service.language()).toBe('en');
    expect(router.url).toBe('/about');

    // Fresh boot on root / redirects to /my
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideLanguageConfig({ autoRedirect: 'root' }),
        { provide: LOCAL_STORAGE, useValue: createMemoryStorage({ 'test:language': 'my' }) }
      ]
    });

    const rootRouter = TestBed.inject(Router);
    const rootService = TestBed.inject(LanguageService);
    await rootRouter.navigateByUrl('/');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(rootService.language()).toBe('my');
    expect(rootRouter.url).toBe('/my');
  });

  it('ignores unsupported language codes and cycles through supported languages via cycleLanguage', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const service = TestBed.inject(LanguageService);
    service.setLanguage('fr', { navigate: false });
    expect(service.language()).toBe('en');

    service.cycleLanguage({ navigate: false });
    expect(service.language()).toBe('my');

    service.cycleLanguage({ navigate: false });
    expect(service.language()).toBe('en');
  });

  it('detects language from browser NAVIGATOR and SSR REQUEST Accept-Language when detectBrowserLanguage is enabled', () => {
    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideLanguageConfig({ routingStrategy: 'none', detectBrowserLanguage: true }),
        { provide: LOCAL_STORAGE, useValue: null },
        {
          provide: NAVIGATOR,
          useValue: { languages: ['fr-FR', 'my-MM', 'en-US'], language: 'fr-FR' } as unknown as Navigator
        }
      ]
    });

    expect(TestBed.inject(LanguageService).language()).toBe('my');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideLanguageConfig({ routingStrategy: 'none', detectBrowserLanguage: true }),
        { provide: LOCAL_STORAGE, useValue: null },
        { provide: NAVIGATOR, useValue: null },
        {
          provide: REQUEST,
          useValue: new Request('https://example.test/dashboard', {
            headers: { 'accept-language': 'th-TH, my-MM;q=0.9, en;q=0.8' }
          })
        }
      ]
    });

    expect(TestBed.inject(LanguageService).language()).toBe('my');
  });

  it('syncs <html lang>, <html dir>, RTL signals, and Angular CDK Directionality in real time', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(
          createTestAppCoreConfig({
            supportedLanguages: [
              { code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr', intlLocale: 'en-US' },
              {
                code: 'ar',
                nativeLabel: 'العربية',
                englishLabel: 'Arabic',
                dir: 'rtl',
                hreflang: 'ar-SA',
                intlLocale: 'ar-SA'
              }
            ]
          })
        ),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const service = TestBed.inject(LanguageService);
    const doc = TestBed.inject(DOCUMENT);
    const directionality = TestBed.inject(Directionality);
    const emittedDirs: string[] = [];
    directionality.change.subscribe((dir) => emittedDirs.push(dir));

    expect(service.direction()).toBe('ltr');
    expect(service.isRtl()).toBe(false);

    service.setLanguage('ar', { navigate: false });
    expect(service.direction()).toBe('rtl');
    expect(service.isRtl()).toBe(true);
    expect(service.hreflang()).toBe('ar-SA');
    expect(doc.documentElement.lang).toBe('ar-SA');
    expect(doc.documentElement.dir).toBe('rtl');
    expect(directionality.value).toBe('rtl');
    expect(emittedDirs).toEqual(['rtl']);
  });

  it('formats plural translations via translatePlural with .zero override and default-language plural fallback', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideTranslations({
          en: {
            'jobs.count.zero': 'No open positions',
            'jobs.count.one': '{{formattedCount}} open position',
            'jobs.count.other': '{{formattedCount}} open positions',
            'alerts.count.one': '1 alert',
            'alerts.count.other': '{{count}} alerts'
          },
          my: {
            'jobs.count.zero': 'အလုပ်နေရာ မရှိသေးပါ',
            'jobs.count.other': 'အလုပ်နေရာ {{formattedCount}} ခု'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const service = TestBed.inject(LanguageService);

    expect(service.translatePlural('jobs.count', 0)).toBe('No open positions');
    expect(service.translatePlural('jobs.count', 1)).toBe('1 open position');
    expect(service.translatePlural('jobs.count', 1250)).toBe('1,250 open positions');

    service.setLanguage('my', { navigate: false });
    expect(service.translatePlural('jobs.count', 0)).toBe('အလုပ်နေရာ မရှိသေးပါ');
    expect(service.translatePlural('jobs.count', 1)).toBe(`အလုပ်နေရာ ${service.formatNumber(1)} ခု`);
    // Missing in Myanmar -> falls back to English using English PluralRules ('one' for 1)
    expect(service.translatePlural('alerts.count', 1)).toBe('1 alert');
    expect(service.translatePlural('alerts.count', 3)).toBe('3 alerts');
  });

  it('formats dates, numbers, currency, relative times, and lists using cached Intl formatters', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const service = TestBed.inject(LanguageService);

    expect(service.formatDate('2026-06-15')).toBe(
      new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date('2026-06-15T00:00:00Z'))
    );
    expect(service.formatDate('not-a-date')).toBe('not-a-date');
    expect(service.formatNumber(1234.5)).toBe(new Intl.NumberFormat('en-US').format(1234.5));
    expect(service.formatCurrency(49.99, 'usd')).toBe(
      new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(49.99)
    );
    expect(
      service.formatRelativeTime('2026-06-14T00:00:00Z', {
        now: '2026-06-15T00:00:00Z'
      })
    ).toBe(new Intl.RelativeTimeFormat('en-US', { numeric: 'auto' }).format(-1, 'day'));
    expect(service.formatRelativeTime('invalid-date')).toBe('invalid-date');
    expect(service.formatList(['Angular', 'SSR', 'Material'])).toBe(
      new Intl.ListFormat('en-US').format(['Angular', 'SSR', 'Material'])
    );
    expect(service.formatList([])).toBe('');

    service.setLanguage('my', { navigate: false });
    expect(service.formatDate('2026-06-15')).toBe('၂၀၂၆ ဇွန် ၁၅');
    expect(service.formatNumber(1234.5)).toBe('၁,၂၃၄.၅');
  });

  it('registers feature translations dynamically via registerTranslations and triggers reactive signals', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideTranslations({ en: { 'common.ok': 'OK' } }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const service = TestBed.inject(LanguageService);
    const checkoutHeading = computed(() => service.translate('checkout.heading'));

    expect(checkoutHeading()).toBe('checkout.heading');

    service.registerTranslations(
      'en',
      { 'checkout.heading': 'Checkout', 'common.ok': 'Confirm' },
      { overwrite: false }
    );
    expect(checkoutHeading()).toBe('Checkout');
    expect(service.translate('common.ok')).toBe('OK');

    service.registerTranslations('en', { 'common.ok': 'Confirm' }, { merge: false });
    expect(service.translate('common.ok')).toBe('Confirm');
    expect(service.hasTranslation('checkout.heading')).toBe(false);
  });

  it('lazy-loads dictionaries via provideTranslationLoader with deduplication, Observable support, and error resilience', async () => {
    let myLoadCalls = 0;
    let resolveMy!: (dict: TranslationDictionary) => void;

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(
          createTestAppCoreConfig({
            supportedLanguages: [
              { code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr' },
              { code: 'my', nativeLabel: 'မြန်မာ', englishLabel: 'Myanmar', dir: 'ltr' },
              { code: 'th', nativeLabel: 'ไทย', englishLabel: 'Thai', dir: 'ltr' },
              { code: 'ja', nativeLabel: '日本語', englishLabel: 'Japanese', dir: 'ltr' }
            ]
          })
        ),
        provideTranslations({ en: { 'nav.home': 'Home' } }),
        provideTranslationLoader(
          (lang) => {
            if (lang === 'my') {
              myLoadCalls += 1;
              return new Promise<TranslationDictionary>((resolve) => {
                resolveMy = resolve;
              });
            }
            if (lang === 'th') {
              return of({ 'nav.home': 'หน้าแรก' });
            }
            return Promise.reject(new Error('Chunk 404'));
          },
          { preloadInitialLanguage: false }
        ),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const service = TestBed.inject(LanguageService);
    expect(service.loadedLanguages()).toEqual(['en']);

    // Partial feature registration must not suppress lazy base-dictionary loading
    service.registerTranslations('my', { 'feature.heading': 'ခေါင်းစဉ်' }, { merge: true, overwrite: false });
    expect(service.loadedLanguages()).toEqual(['en']);

    // Concurrent calls deduplicate to a single loader invocation
    const p1 = service.loadLanguage('my');
    const p2 = service.loadLanguage('my');
    expect(service.isLoading()).toBe(true);
    expect(myLoadCalls).toBe(1);

    // Trigger setLanguage('my') then immediately supersede with setLanguage('th') (latest-wins guard)
    service.setLanguage('my', { navigate: false });
    service.setLanguage('th', { navigate: false });

    resolveMy({ 'nav.home': 'ပင်မစာမျက်နှာ' });
    expect(await Promise.all([p1, p2])).toEqual([true, true]);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(service.isLoading()).toBe(false);
    expect(service.language()).toBe('th');
    expect(service.translate('nav.home')).toBe('หน้าแรก');
    expect(service.hasTranslation('feature.heading', { language: 'my', includeFallback: false })).toBe(true);
    expect(service.hasTranslation('nav.home', { language: 'my', includeFallback: false })).toBe(true);
    expect(service.loadedLanguages()).toEqual(['en', 'th', 'my']);

    // Failed chunk load logs warning and returns false without crashing
    expect(await service.loadLanguage('ja')).toBe(false);
  });

  it('tracks language changes only when trackEvent is true and supports custom eventName', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const defaultService = TestBed.inject(LanguageService);
    const defaultLogger = TestBed.inject(LoggerService);
    defaultService.setLanguage('my', { navigate: false, persist: false });
    expect(defaultLogger.events()).toEqual([]);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideLanguageConfig({ trackEvent: true, eventName: 'locale_changed' }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const trackedService = TestBed.inject(LanguageService);
    const trackedLogger = TestBed.inject(LoggerService);
    expect(trackedService.eventName).toBe('locale_changed');

    trackedService.setLanguage('my', { navigate: false, persist: false });
    trackedService.setLanguage('my', { navigate: false, persist: false });
    expect(trackedLogger.events().length).toBe(1);
    expect(trackedLogger.events()[0]?.name).toBe('locale_changed');
    expect(trackedLogger.events()[0]?.params).toMatchObject({ language: 'my' });
  });

  it('preserves scroll position and focus via scroll/focusReset manual and supports replaceUrl when navigating on language change', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: TestDummyComponent }]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const router = TestBed.inject(Router);
    const service = TestBed.inject(LanguageService);
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    service.setLanguage('my');
    expect(navigateSpy).toHaveBeenCalledWith('/my', { scroll: 'manual', focusReset: 'manual' });

    service.setLanguage('en', { replaceUrl: true });
    expect(navigateSpy).not.toHaveBeenCalledWith('/', { replaceUrl: true, scroll: 'manual', focusReset: 'manual' }); // router.url mock stayed '/'

    service.setLanguage('my', { replaceUrl: true });
    expect(navigateSpy).toHaveBeenCalledWith('/my', { replaceUrl: true, scroll: 'manual', focusReset: 'manual' });

    service.setLanguage('en', { syncQueryParam: true });
    expect(navigateSpy).toHaveBeenCalledWith(expect.anything(), {
      replaceUrl: true,
      scroll: 'manual',
      focusReset: 'manual'
    });
  });

  it('reuses parent and lazy child components across localized routes without calling scrollToPosition', async () => {
    let shellDestroyCount = 0;
    let childDestroyCount = 0;

    @Component({ selector: 'app-test-shell', imports: [RouterOutlet], template: '<router-outlet />' })
    class TestShellComponent implements OnDestroy {
      ngOnDestroy(): void {
        shellDestroyCount++;
      }
    }

    @Component({ selector: 'app-test-child', template: '<p>child</p>' })
    class TestChildComponent implements OnDestroy {
      ngOnDestroy(): void {
        childDestroyCount++;
      }
    }

    const childRoutes = [
      { path: '', pathMatch: 'full' as const, loadComponent: () => Promise.resolve(TestChildComponent) }
    ];
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'my', component: TestShellComponent, children: childRoutes },
            { path: '', component: TestShellComponent, children: childRoutes }
          ],
          withInMemoryScrolling({
            anchorScrolling: 'enabled',
            scrollPositionRestoration: 'enabled'
          })
        ),
        { provide: RouteReuseStrategy, useClass: LocalizedRouteReuseStrategy },
        provideAppCoreConfig(createTestAppCoreConfig()),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const harness = await RouterTestingHarness.create('/');
    const router = TestBed.inject(Router);
    const scroller = TestBed.inject(ViewportScroller);
    const service = TestBed.inject(LanguageService);

    await new Promise((resolve) => setTimeout(resolve, 50));

    const scrollSpy = vi.spyOn(scroller, 'scrollToPosition');
    service.setLanguage('my');
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(router.url).toBe('/my');
    expect(shellDestroyCount).toBe(0);
    expect(childDestroyCount).toBe(0);
    expect(scrollSpy).not.toHaveBeenCalled();
    harness.fixture.destroy();
  });

  it('reuses localized parent routes sharing eager component/children or lazy loadComponent/loadChildren and respects differing child resolvers', () => {
    const strategy = new LocalizedRouteReuseStrategy();
    const sharedChildren = [{ path: '', component: TestDummyComponent }];
    const sharedLoadComponent = () => Promise.resolve(TestDummyComponent);
    const sharedLoadChildren = () => Promise.resolve(sharedChildren);

    const defaultParent = { path: '', component: TestDummyComponent, children: sharedChildren };
    const myParent = { path: 'my', component: TestDummyComponent, children: sharedChildren };
    const lazyEnParent = { path: 'en', loadComponent: sharedLoadComponent, loadChildren: sharedLoadChildren };
    const lazyMyParent = { path: 'my', loadComponent: sharedLoadComponent, loadChildren: sharedLoadChildren };
    const otherRoute = { path: 'other', component: TestDummyComponent };

    const enResolver = () => 'en-doc';
    const myResolver = () => 'my-doc';
    const enChildWithResolver = { path: 'privacy', loadComponent: sharedLoadComponent, resolve: { doc: enResolver } };
    const myChildWithResolver = { path: 'privacy', loadComponent: sharedLoadComponent, resolve: { doc: myResolver } };
    const sameChildWithResolver = { path: 'privacy', loadComponent: sharedLoadComponent, resolve: { doc: enResolver } };
    const enParentWithResolvers = { path: '', component: TestDummyComponent, children: [enChildWithResolver] };
    const myParentWithResolvers = { path: 'my', component: TestDummyComponent, children: [myChildWithResolver] };

    const createSnapshot = (routeConfig: ActivatedRouteSnapshot['routeConfig']): ActivatedRouteSnapshot =>
      ({ routeConfig }) as unknown as ActivatedRouteSnapshot;

    expect(strategy.shouldReuseRoute(createSnapshot(myParent), createSnapshot(defaultParent))).toBe(true);
    expect(strategy.shouldReuseRoute(createSnapshot(lazyMyParent), createSnapshot(lazyEnParent))).toBe(true);
    expect(strategy.shouldReuseRoute(createSnapshot(otherRoute), createSnapshot(defaultParent))).toBe(false);
    // Parent shell stays mounted even when children have locale-specific resolvers, while child re-runs its new resolver
    expect(
      strategy.shouldReuseRoute(createSnapshot(myParentWithResolvers), createSnapshot(enParentWithResolvers))
    ).toBe(true);
    expect(strategy.shouldReuseRoute(createSnapshot(myChildWithResolver), createSnapshot(enChildWithResolver))).toBe(
      false
    );
    expect(strategy.shouldReuseRoute(createSnapshot(sameChildWithResolver), createSnapshot(enChildWithResolver))).toBe(
      true
    );
  });

  it('transforms paths via LocalizedRoutePipe using active or explicit language and active routingStrategy', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const service = TestBed.inject(LanguageService);
    const pipe = TestBed.runInInjectionContext(() => new LocalizedRoutePipe());
    expect(pipe.transform('/about', 'en')).toBe('/about');
    expect(pipe.transform('/about', 'my')).toBe('/my/about');
    expect(pipe.transform('/', 'my')).toBe('/my');

    service.setLanguage('my', { navigate: false });
    expect(pipe.transform('/about')).toBe('/my/about');
  });

  it('formats numbers, dates, currencies, and relative times via localized formatting pipes', () => {
    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig({
          ...createTestAppCoreConfig(),
          supportedLanguages: [
            { code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr', intlLocale: 'en-US' },
            { code: 'my', nativeLabel: 'မြန်မာ', englishLabel: 'Myanmar', dir: 'ltr', intlLocale: 'my-MM-u-nu-mymr' }
          ]
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const service = TestBed.inject(LanguageService);
    const numberPipe = TestBed.runInInjectionContext(() => new LocalizedNumberPipe());
    const datePipe = TestBed.runInInjectionContext(() => new LocalizedDatePipe());
    const digitsPipe = TestBed.runInInjectionContext(() => new LocalizedDigitsPipe());
    const currencyPipe = TestBed.runInInjectionContext(() => new LocalizedCurrencyPipe());
    const relativeTimePipe = TestBed.runInInjectionContext(() => new LocalizedRelativeTimePipe());

    expect(numberPipe.transform(null)).toBe('');
    expect(datePipe.transform(undefined)).toBe('');
    expect(digitsPipe.transform(null)).toBe('');
    expect(currencyPipe.transform(null, 'USD')).toBe('');
    expect(relativeTimePipe.transform('')).toBe('');

    expect(numberPipe.transform(2026, { useGrouping: false }, 'en')).toBe('2026');
    expect(numberPipe.transform(2026, { useGrouping: false }, 'my')).toBe('၂၀၂၆');
    expect(datePipe.transform('2026-12-24', { dateStyle: 'medium', timeZone: 'UTC' }, 'my')).toBe('၂၀၂၆ ဒီဇင်ဘာ ၂၄');
    expect(digitsPipe.transform('1.0.0', 'en')).toBe('1.0.0');
    expect(digitsPipe.transform('1.0.0', 'my')).toBe('၁.၀.၀');
    expect(currencyPipe.transform(1500, 'USD', undefined, 'en')).toContain('1,500');
    expect(
      relativeTimePipe.transform(new Date('2026-12-22T00:00:00Z'), { now: new Date('2026-12-24T00:00:00Z') }, 'en')
    ).toBe('2 days ago');

    service.setLanguage('my', { navigate: false });
    expect(numberPipe.transform(2026, { useGrouping: false })).toBe('၂၀၂၆');
    expect(digitsPipe.transform('2.5.0')).toBe('၂.၅.၀');
  });

  it('resolves siteTerm, siteTermLabel, and built-in {{siteTerm}} interpolation across translate and translatePlural', () => {
    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig({
          ...createTestAppCoreConfig(),
          siteTerm: 'website',
          siteTermLabel: {
            websiteNameKey: 'site.term.website',
            appNameKey: 'site.term.app'
          }
        }),
        provideTranslations({
          en: {
            'site.term.website': 'website',
            'site.term.app': 'app',
            'terms.lead': 'By using this {{siteTerm}}, you agree.',
            'alerts.count.one': '1 alert on this {{siteTerm}}',
            'alerts.count.other': '{{formattedCount}} alerts on this {{siteTerm}}'
          },
          my: {
            'site.term.website': 'ဝက်ဘ်ဆိုက်',
            'site.term.app': 'အက်ပ်',
            'terms.lead': 'ဤ{{siteTerm}}ကို အသုံးပြုခြင်းဖြင့် သဘောတူပါသည်။'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const websiteService = TestBed.inject(LanguageService);
    expect(websiteService.defaultSiteTerm).toBe('website');
    expect(websiteService.siteTerm()).toBe('website');
    expect(websiteService.siteTermLabel()).toBe('website');
    expect(websiteService.translate('terms.lead')).toBe('By using this website, you agree.');
    expect(websiteService.translate('terms.lead', { siteTerm: 'platform' })).toBe('By using this platform, you agree.');
    expect(websiteService.translatePlural('alerts.count', 1)).toBe('1 alert on this website');

    websiteService.setSiteTerm('app');
    expect(websiteService.siteTerm()).toBe('app');
    expect(websiteService.siteTermLabel()).toBe('app');
    expect(websiteService.translate('terms.lead')).toBe('By using this app, you agree.');

    websiteService.resetSiteTerm();
    expect(websiteService.siteTerm()).toBe('website');

    websiteService.setLanguage('my', { navigate: false, persist: false });
    expect(websiteService.siteTermLabel()).toBe('ဝက်ဘ်ဆိုက်');
    expect(websiteService.translate('terms.lead')).toBe('ဤဝက်ဘ်ဆိုက်ကို အသုံးပြုခြင်းဖြင့် သဘောတူပါသည်။');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig({
          ...createTestAppCoreConfig(),
          siteTerm: 'app',
          siteTermLabel: {
            websiteNameKey: 'custom.website',
            appNameKey: 'custom.app'
          }
        }),
        provideTranslations({
          en: {
            'custom.app': 'app',
            'cookie.desc': 'Improve the {{siteTerm}}.'
          },
          my: {
            'custom.app': 'အက်ပ်',
            'cookie.desc': '{{siteTerm}} တိုးတက်စေရန်။'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const appService = TestBed.inject(LanguageService);
    expect(appService.defaultSiteTerm).toBe('app');
    expect(appService.siteTerm()).toBe('app');
    expect(appService.siteTermLabel()).toBe('app');
    expect(appService.translate('cookie.desc')).toBe('Improve the app.');

    appService.setLanguage('my', { navigate: false, persist: false });
    expect(appService.siteTermLabel()).toBe('အက်ပ်');
    expect(appService.translate('cookie.desc')).toBe('အက်ပ် တိုးတက်စေရန်။');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig({
          ...createTestAppCoreConfig(),
          siteTerm: 'app'
        }),
        provideTranslations({
          en: {
            'fallback.copy': 'Use this {{siteTerm}}.'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const fallbackService = TestBed.inject(LanguageService);
    expect(fallbackService.siteTermLabel()).toBe('app');
    expect(fallbackService.translate('fallback.copy')).toBe('Use this app.');
  });

  it('localizes digits and formats deterministic Myanmar dates/timestamps regardless of browser ICU coverage', () => {
    expect(extractNumberingSystem('my-MM-u-nu-mymr')).toBe('mymr');
    expect(extractNumberingSystem('en-US')).toBeUndefined();
    expect(isMyanmarLocale('my')).toBe(true);
    expect(isMyanmarLocale('my-MM-u-nu-mymr')).toBe(true);
    expect(isMyanmarLocale('en-US')).toBe(false);

    expect(localizeDigitsForLocale('1.0.0', 'en-US')).toBe('1.0.0');
    expect(localizeDigitsForLocale('1.0.0', 'my-MM')).toBe('၁.၀.၀');
    expect(localizeDigitsForLocale('1.0.0', 'my-MM-u-nu-latn')).toBe('1.0.0');
    expect(localizeDigitsForLocale('2026', 'ar-EG-u-nu-arab')).toBe('٢٠٢٦');

    const utcChristmas = new Date('2026-12-25T00:00:00Z');
    expect(formatMyanmarDate(utcChristmas, { dateStyle: 'full', timeZone: 'UTC' }, 'my-MM')).toBe(
      'သောကြာ၊ ၂၀၂၆ ဒီဇင်ဘာ ၂၅'
    );
    expect(formatMyanmarDate(utcChristmas, { dateStyle: 'short', timeZone: 'UTC' }, 'my-MM')).toBe('၂၅/၁၂/၂၀၂၆');
    expect(
      formatMyanmarDate(
        utcChristmas,
        {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          timeZone: 'UTC',
          timeZoneName: 'short'
        },
        'my-MM-u-nu-mymr'
      )
    ).toBe('၂၀၂၆ ဒီဇင်ဘာ ၂၅၊ ၀၀:၀၀ UTC');
    expect(
      formatMyanmarDate(utcChristmas, { dateStyle: 'long', numberingSystem: 'latn', timeZone: 'UTC' }, 'my-MM')
    ).toBe('2026 ဒီဇင်ဘာ 25');

    TestBed.configureTestingModule({
      providers: [
        provideAppCoreConfig({
          ...createTestAppCoreConfig(),
          supportedLanguages: [
            { code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr', intlLocale: 'en-US' },
            { code: 'my', nativeLabel: 'မြန်မာ', englishLabel: 'Myanmar', dir: 'ltr', intlLocale: 'my-MM-u-nu-mymr' }
          ]
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const service = TestBed.inject(LanguageService);
    expect(service.localizeDigits('1.0.0')).toBe('1.0.0');
    expect(service.localizeDigits('1.0.0', 'my')).toBe('၁.၀.၀');

    service.setLanguage('my', { navigate: false });
    expect(service.localizeDigits('0.9.2')).toBe('၀.၉.၂');
    expect(
      service.formatDate('2026-12-25T00:00:00Z', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'UTC',
        timeZoneName: 'short'
      })
    ).toBe('၂၀၂၆ ဒီဇင်ဘာ ၂၅၊ ၀၀:၀၀ UTC');
  });
});
