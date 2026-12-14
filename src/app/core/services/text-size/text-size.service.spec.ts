import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { LOCAL_STORAGE } from '@core/tokens/browser-tokens';
import { type SiteConfig, provideSiteConfig } from '@core/tokens/site-config.token';

import { TextSizeService } from './text-size.service';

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
  afterEach(() => {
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
});
