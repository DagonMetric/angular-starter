import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';

import { provideTranslations } from '@core/services/language/language.models';
import { LanguageService } from '@core/services/language/language.service';
import { LOCAL_STORAGE } from '@core/tokens/browser-tokens';
import { type SiteConfig, provideSiteConfig } from '@core/tokens/site-config.token';

import { SEO_JSON_LD_SCRIPT_ID } from './seo.models';
import { SeoService } from './seo.service';

const createTestSiteConfig = (overrides?: Partial<SiteConfig>): SiteConfig => ({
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
  mainNavLinks: [],
  ...overrides
});

describe('SeoService', () => {
  afterEach(() => {
    const doc = TestBed.inject(DOCUMENT);
    doc.cookie = 'test%3Alanguage=; Path=/; Max-Age=0; SameSite=Lax';
    TestBed.resetTestingModule();
  });

  it('sets localized title, meta description, canonical, and hreflang links', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideSiteConfig(createTestSiteConfig()),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'pages.about.title': 'About',
            'pages.about.description': 'About Starter App'
          },
          my: {
            'site.title': 'စတင်အက်ပ်',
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

  it('sets noindex robots tag and omits hreflang links when noIndex is true', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideSiteConfig(createTestSiteConfig()),
        provideTranslations({ en: { 'site.title': 'Starter App', 'pages.notFound.title': '404' } }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const seo = TestBed.inject(SeoService);
    const meta = TestBed.inject(Meta);
    const doc = TestBed.inject(DOCUMENT);

    seo.updatePageMeta({
      titleKey: 'pages.notFound.title',
      descriptionKey: 'pages.notFound.description',
      path: '/404',
      noIndex: true
    });

    expect(meta.getTag('name="robots"')?.content).toBe('noindex, nofollow');
    expect(doc.head.querySelectorAll('link[rel="alternate"][data-app-hreflang="true"]').length).toBe(0);
  });

  it('sets noindex robots tag and omits hreflang links site-wide when allowSearchIndexing is false', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideSiteConfig(createTestSiteConfig({ allowSearchIndexing: false })),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'pages.about.title': 'About',
            'pages.about.description': 'About Starter App'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const seo = TestBed.inject(SeoService);
    const meta = TestBed.inject(Meta);
    const doc = TestBed.inject(DOCUMENT);

    seo.updatePageMeta({
      titleKey: 'pages.about.title',
      descriptionKey: 'pages.about.description',
      path: '/about'
    });

    expect(meta.getTag('name="robots"')?.content).toBe('noindex, nofollow');
    expect(doc.head.querySelectorAll('link[rel="alternate"][data-app-hreflang="true"]').length).toBe(0);
  });

  it('sets Open Graph and Twitter Card meta tags including og:image when configured', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideSiteConfig(
          createTestSiteConfig({
            ogImagePath: '/images/og-default.png'
          })
        ),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'pages.home.title': 'Home',
            'pages.home.description': 'Welcome home'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const seo = TestBed.inject(SeoService);
    const meta = TestBed.inject(Meta);

    seo.updatePageMeta({
      titleKey: 'pages.home.title',
      descriptionKey: 'pages.home.description',
      path: '/',
      ogType: 'article'
    });

    expect(meta.getTag('property="og:site_name"')?.content).toBe('Starter App');
    expect(meta.getTag('property="og:type"')?.content).toBe('article');
    expect(meta.getTag('property="og:title"')?.content).toBe('Home | Starter App');
    expect(meta.getTag('property="og:description"')?.content).toBe('Welcome home');
    expect(meta.getTag('property="og:url"')?.content).toBe('https://example.test/');
    expect(meta.getTag('property="og:locale"')?.content).toBe('en_US');
    expect(meta.getTag('property="og:image"')?.content).toBe('https://example.test/images/og-default.png');
    expect(meta.getTag('name="twitter:card"')?.content).toBe('summary_large_image');
    expect(meta.getTag('name="twitter:title"')?.content).toBe('Home | Starter App');
    expect(meta.getTag('name="twitter:description"')?.content).toBe('Welcome home');
    expect(meta.getTag('name="twitter:image"')?.content).toBe('https://example.test/images/og-default.png');
  });

  it('emits JSON-LD Organization and WebPage structured data and removes it when includeJsonLd is false', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideSiteConfig(
          createTestSiteConfig({
            contactEmail: 'support@example.test'
          })
        ),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'site.organizationName': 'Example Org',
            'pages.about.title': 'About',
            'pages.about.description': 'About page'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const seo = TestBed.inject(SeoService);
    const doc = TestBed.inject(DOCUMENT);

    seo.updatePageMeta({
      titleKey: 'pages.about.title',
      descriptionKey: 'pages.about.description',
      path: '/about',
      datePublished: '2026-01-01',
      dateModified: '2026-06-15'
    });

    const script = doc.getElementById(SEO_JSON_LD_SCRIPT_ID);
    expect(script?.getAttribute('type')).toBe('application/ld+json');

    const parsed = JSON.parse(script?.textContent ?? '{}') as {
      '@context': string;
      '@graph': Record<string, unknown>[];
    };
    expect(parsed['@context']).toBe('https://schema.org');
    expect(parsed['@graph'][0]['@type']).toBe('Organization');
    expect(parsed['@graph'][0]['name']).toBe('Example Org');
    expect(parsed['@graph'][0]['contactPoint']).toEqual({
      '@type': 'ContactPoint',
      contactType: 'customer support',
      email: 'support@example.test'
    });
    expect(parsed['@graph'][1]).toEqual({
      '@type': 'WebPage',
      name: 'About | Starter App',
      description: 'About page',
      url: 'https://example.test/about',
      inLanguage: 'en',
      datePublished: '2026-01-01',
      dateModified: '2026-06-15'
    });

    seo.updatePageMeta({
      titleKey: 'pages.about.title',
      descriptionKey: 'pages.about.description',
      path: '/about',
      includeJsonLd: false
    });
    expect(doc.getElementById(SEO_JSON_LD_SCRIPT_ID)).toBeNull();
  });
});
