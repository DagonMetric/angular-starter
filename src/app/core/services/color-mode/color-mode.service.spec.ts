import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { LOCAL_STORAGE, WINDOW } from '@core/tokens/browser-tokens';
import { type SiteConfig, provideSiteConfig } from '@core/tokens/site-config.token';

import { ColorModeService } from './color-mode.service';

const createTestSiteConfig = (defaultColorMode: SiteConfig['defaultColorMode'] = 'system'): SiteConfig => ({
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
  defaultColorMode,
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

describe('ColorModeService', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('initializes from SITE_CONFIG default and applies data-color-mode to documentElement', () => {
    const storage = createMemoryStorage();
    TestBed.configureTestingModule({
      providers: [provideSiteConfig(createTestSiteConfig('system')), { provide: LOCAL_STORAGE, useValue: storage }]
    });

    const service = TestBed.inject(ColorModeService);
    const doc = TestBed.inject(DOCUMENT);

    expect(service.mode()).toBe('system');
    expect(doc.documentElement.getAttribute('data-color-mode')).toBe('system');
  });

  it('restores valid persisted color mode from storage', () => {
    const storage = createMemoryStorage({ 'test:color-mode': 'dark' });
    TestBed.configureTestingModule({
      providers: [provideSiteConfig(createTestSiteConfig('light')), { provide: LOCAL_STORAGE, useValue: storage }]
    });

    const service = TestBed.inject(ColorModeService);

    expect(service.mode()).toBe('dark');
    expect(service.resolvedMode()).toBe('dark');
  });

  it('persists updates and cycles through light -> dark -> system', () => {
    const storage = createMemoryStorage();
    TestBed.configureTestingModule({
      providers: [provideSiteConfig(createTestSiteConfig('light')), { provide: LOCAL_STORAGE, useValue: storage }]
    });

    const service = TestBed.inject(ColorModeService);
    const doc = TestBed.inject(DOCUMENT);

    service.cycleMode();
    expect(service.mode()).toBe('dark');
    expect(storage.getItem('test:color-mode')).toBe('dark');
    expect(doc.documentElement.getAttribute('data-color-mode')).toBe('dark');

    service.cycleMode();
    expect(service.mode()).toBe('system');

    service.cycleMode();
    expect(service.mode()).toBe('light');
  });

  it('reacts to OS prefers-color-scheme changes when in system mode', () => {
    let changeHandler: ((event: MediaQueryListEvent) => void) | undefined;
    const mockMediaQueryList = {
      matches: false,
      addEventListener: (_type: string, handler: (event: MediaQueryListEvent) => void) => {
        changeHandler = handler;
      },
      removeEventListener: vi.fn()
    };

    const mockWindow = {
      matchMedia: () => mockMediaQueryList
    } as unknown as Window;

    TestBed.configureTestingModule({
      providers: [
        provideSiteConfig(createTestSiteConfig('system')),
        { provide: LOCAL_STORAGE, useValue: createMemoryStorage() },
        { provide: WINDOW, useValue: mockWindow }
      ]
    });

    const service = TestBed.inject(ColorModeService);
    expect(service.resolvedMode()).toBe('light');

    changeHandler?.({ matches: true } as MediaQueryListEvent);
    expect(service.resolvedMode()).toBe('dark');
  });
});
