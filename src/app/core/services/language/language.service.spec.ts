import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { LOCAL_STORAGE } from '@core/tokens/browser-tokens';
import { type SiteConfig, provideSiteConfig } from '@core/tokens/site-config.token';

import {
  buildLocalizedPath,
  extractLanguageFromUrl,
  interpolateTranslation,
  provideTranslations,
  stripLanguagePrefix
} from './language.models';
import { LanguageService } from './language.service';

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
    { code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr' },
    { code: 'my', nativeLabel: 'မြန်မာ', englishLabel: 'Myanmar', dir: 'ltr' }
  ],
  defaultColorMode: 'system',
  defaultTextSize: 'default',
  navigation: [],
  footerLinks: []
});

describe('language.models helpers', () => {
  const supported = ['en', 'my'];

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
});
