import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';

import { provideTranslations } from '@core/services/language/language.models';
import { LanguageService } from '@core/services/language/language.service';
import { LOCAL_STORAGE } from '@core/tokens/browser-tokens';
import { type SiteConfig, provideSiteConfig } from '@core/tokens/site-config.token';

import { SeoService } from './seo.service';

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

describe('SeoService', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('sets localized title, meta description, canonical, and hreflang links', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideSiteConfig(createTestSiteConfig()),
        provideTranslations({
          en: {
            'brand.name': 'Starter App',
            'pages.about.title': 'About',
            'pages.about.description': 'About Starter App'
          },
          my: {
            'brand.name': 'စတင်အက်ပ်',
            'pages.about.title': 'အကြောင်းအရာ',
            'pages.about.description': 'စတင်အက်ပ်အကြောင်း'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const seo = TestBed.inject(SeoService);
    const title = TestBed.inject(Title);
    const meta = TestBed.inject(Meta);
    const doc = TestBed.inject(DOCUMENT);
    const lang = TestBed.inject(LanguageService);

    seo.updatePageMeta({
      titleKey: 'pages.about.title',
      descriptionKey: 'pages.about.description',
      path: '/about'
    });

    expect(title.getTitle()).toBe('About | Starter App');
    expect(meta.getTag('name="description"')?.content).toBe('About Starter App');
    expect(doc.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://example.test/about');

    const alternates = Array.from(doc.head.querySelectorAll('link[rel="alternate"][data-app-hreflang="true"]')).map(
      (el) => [el.getAttribute('hreflang'), el.getAttribute('href')]
    );
    expect(alternates).toEqual([
      ['en', 'https://example.test/about'],
      ['my', 'https://example.test/my/about'],
      ['x-default', 'https://example.test/about']
    ]);

    lang.setLanguage('my', { navigate: false });
    seo.updatePageMeta({
      titleKey: 'pages.about.title',
      descriptionKey: 'pages.about.description',
      path: '/about'
    });

    expect(title.getTitle()).toBe('အကြောင်းအရာ | စတင်အက်ပ်');
    expect(doc.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://example.test/my/about');
  });

  it('sets noindex robots tag when noIndex is true', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideSiteConfig(createTestSiteConfig()),
        provideTranslations({ en: { 'brand.name': 'Starter App', 'pages.notFound.title': '404' } }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const seo = TestBed.inject(SeoService);
    const meta = TestBed.inject(Meta);

    seo.updatePageMeta({
      titleKey: 'pages.notFound.title',
      descriptionKey: 'pages.notFound.description',
      path: '/404',
      noIndex: true
    });

    expect(meta.getTag('name="robots"')?.content).toBe('noindex, nofollow');
  });
});
