import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';

import { provideLanguageConfig, provideTranslations } from '@core/services/language/language.models';
import { LanguageService } from '@core/services/language/language.service';
import { LOCAL_STORAGE } from '@core/tokens/browser-tokens';
import { type AppCoreConfig, provideAppCoreConfig } from '@core/tokens/app-core-config.token';

import { SEO_JSON_LD_SCRIPT_ID, SEO_JSON_LD_TRUSTED_TYPES_POLICY_NAME } from './seo.models';
import { SeoService } from './seo.service';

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
        provideAppCoreConfig(createTestAppCoreConfig()),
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
    expect(meta.getTag('name="robots"')?.content).toBe('index, follow, max-image-preview:large');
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
        provideAppCoreConfig(createTestAppCoreConfig()),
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
    expect(doc.head.querySelector('link[rel="canonical"]')).toBeNull();
    expect(doc.head.querySelectorAll('link[rel="alternate"][data-app-hreflang="true"]').length).toBe(0);
  });

  it('sets noindex robots tag and omits hreflang links site-wide when allowSearchIndexing is false', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(createTestAppCoreConfig({ allowSearchIndexing: false })),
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
    expect(doc.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://example.test/about');
    expect(doc.head.querySelectorAll('link[rel="alternate"][data-app-hreflang="true"]').length).toBe(0);
  });

  it('sets Open Graph and Twitter Card meta tags including og:image when configured', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(
          createTestAppCoreConfig({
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
    const doc = TestBed.inject(DOCUMENT);

    seo.updatePageMeta({
      titleKey: 'pages.home.title',
      descriptionKey: 'pages.home.description',
      path: '/',
      openGraph: {
        type: 'article'
      }
    });

    expect(meta.getTag('property="og:site_name"')?.content).toBe('Starter App');
    expect(meta.getTag('property="og:type"')?.content).toBe('article');
    expect(meta.getTag('property="og:title"')?.content).toBe('Home | Starter App');
    expect(meta.getTag('property="og:description"')?.content).toBe('Welcome home');
    expect(meta.getTag('property="og:url"')?.content).toBe('https://example.test/');
    expect(meta.getTag('property="og:locale"')?.content).toBe('en_US');
    expect(
      Array.from(doc.head.querySelectorAll('meta[property="og:locale:alternate"]')).map((el) =>
        el.getAttribute('content')
      )
    ).toEqual(['my_MM']);
    expect(meta.getTag('property="og:image"')?.content).toBe('https://example.test/images/og-default.png');
    expect(meta.getTag('property="og:image:type"')?.content).toBe('image/png');
    expect(meta.getTag('property="og:image:alt"')?.content).toBe('Home | Starter App');
    expect(meta.getTag('name="twitter:card"')?.content).toBe('summary_large_image');
    expect(meta.getTag('name="twitter:title"')).toBeNull();
    expect(meta.getTag('name="twitter:description"')).toBeNull();
    expect(meta.getTag('name="twitter:image"')).toBeNull();
  });

  it('emits connected JSON-LD Organization, WebSite, and WebPage structured data and removes it when jsonLd is false', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(
          createTestAppCoreConfig({
            contactEmail: 'support@example.test',
            organizationLogoPath: '/images/logo-512.png',
            organizationSameAs: ['https://github.com/example'],
            ogImagePath: '/images/og-default.png',
            ogImageWidth: 1200,
            ogImageHeight: 630
          })
        ),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'site.description': 'Starter App Description',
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
      jsonLd: {
        datePublished: '2026-01-01',
        dateModified: '2026-06-15'
      }
    });

    const script = doc.getElementById(SEO_JSON_LD_SCRIPT_ID);
    expect(script?.getAttribute('type')).toBe('application/ld+json');

    const parsed = JSON.parse(script?.textContent ?? '{}') as {
      '@context': string;
      '@graph': Record<string, unknown>[];
    };
    expect(parsed['@context']).toBe('https://schema.org');
    expect(parsed['@graph'][0]).toEqual({
      '@type': 'Organization',
      '@id': 'https://example.test/#organization',
      name: 'Example Org',
      url: 'https://example.test',
      logo: {
        '@type': 'ImageObject',
        '@id': 'https://example.test/#logo',
        url: 'https://example.test/images/logo-512.png',
        contentUrl: 'https://example.test/images/logo-512.png'
      },
      image: { '@id': 'https://example.test/#logo' },
      sameAs: ['https://github.com/example'],
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: 'support@example.test'
      }
    });
    expect(parsed['@graph'][1]).toEqual({
      '@type': 'WebSite',
      '@id': 'https://example.test/#website',
      url: 'https://example.test/',
      name: 'Starter App',
      description: 'Starter App Description',
      inLanguage: 'en',
      publisher: { '@id': 'https://example.test/#organization' }
    });
    expect(parsed['@graph'][2]).toEqual({
      '@type': 'WebPage',
      '@id': 'https://example.test/about#webpage',
      name: 'About | Starter App',
      description: 'About page',
      url: 'https://example.test/about',
      inLanguage: 'en',
      isPartOf: { '@id': 'https://example.test/#website' },
      primaryImageOfPage: {
        '@type': 'ImageObject',
        '@id': 'https://example.test/about#primaryimage',
        url: 'https://example.test/images/og-default.png',
        contentUrl: 'https://example.test/images/og-default.png',
        width: 1200,
        height: 630
      },
      image: { '@id': 'https://example.test/about#primaryimage' },
      datePublished: '2026-01-01',
      dateModified: '2026-06-15'
    });

    seo.updatePageMeta({
      titleKey: 'pages.about.title',
      descriptionKey: 'pages.about.description',
      path: '/about',
      jsonLd: false
    });
    expect(doc.getElementById(SEO_JSON_LD_SCRIPT_ID)).toBeNull();
  });

  it('uses custom titleSeparator from APP_CORE_CONFIG for fullTitle across title, meta, and JSON-LD', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(createTestAppCoreConfig({ titleSeparator: '-' })),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'site.organizationName': 'Example Org',
            'pages.about.title': 'About',
            'pages.about.description': 'About Starter App'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const seo = TestBed.inject(SeoService);
    const title = TestBed.inject(Title);
    const meta = TestBed.inject(Meta);
    const doc = TestBed.inject(DOCUMENT);

    seo.updatePageMeta({
      titleKey: 'pages.about.title',
      descriptionKey: 'pages.about.description',
      path: '/about'
    });

    expect(title.getTitle()).toBe('About - Starter App');
    expect(meta.getTag('property="og:title"')?.content).toBe('About - Starter App');

    const script = doc.getElementById(SEO_JSON_LD_SCRIPT_ID);
    const parsed = JSON.parse(script?.textContent ?? '{}') as {
      '@graph': Record<string, unknown>[];
    };
    expect(parsed['@graph'][2]['name']).toBe('About - Starter App');
  });

  it('emits optional og:image:width and og:image:height and clears stale dimensions on custom image override', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(
          createTestAppCoreConfig({
            ogImagePath: '/images/og-default.png',
            ogImageWidth: 1200,
            ogImageHeight: 630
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
      path: '/'
    });

    expect(meta.getTag('property="og:image"')?.content).toBe('https://example.test/images/og-default.png');
    expect(meta.getTag('property="og:image:width"')?.content).toBe('1200');
    expect(meta.getTag('property="og:image:height"')?.content).toBe('630');

    seo.updatePageMeta({
      titleKey: 'pages.home.title',
      descriptionKey: 'pages.home.description',
      path: '/post',
      openGraph: {
        imagePath: 'https://cdn.example.test/square.png',
        imageWidth: 800,
        imageHeight: 800
      }
    });

    expect(meta.getTag('property="og:image"')?.content).toBe('https://cdn.example.test/square.png');
    expect(meta.getTag('property="og:image:width"')?.content).toBe('800');
    expect(meta.getTag('property="og:image:height"')?.content).toBe('800');

    seo.updatePageMeta({
      titleKey: 'pages.home.title',
      descriptionKey: 'pages.home.description',
      path: '/post-no-dims',
      openGraph: {
        imagePath: 'https://cdn.example.test/dynamic.png'
      }
    });

    expect(meta.getTag('property="og:image"')?.content).toBe('https://cdn.example.test/dynamic.png');
    expect(meta.getTag('property="og:image:width"')).toBeNull();
    expect(meta.getTag('property="og:image:height"')).toBeNull();
  });

  it('omits site-config default OG image tags when useDefaultOpenGraphFallback is false and uses only page-specific OG tags', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(
          createTestAppCoreConfig({
            useDefaultOpenGraphFallback: false,
            ogImagePath: '/images/og-default.png',
            ogImageWidth: 1200,
            ogImageHeight: 630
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
      path: '/'
    });

    expect(meta.getTag('property="og:image"')).toBeNull();
    expect(meta.getTag('property="og:image:width"')).toBeNull();
    expect(meta.getTag('property="og:image:height"')).toBeNull();
    expect(meta.getTag('name="twitter:card"')).toBeNull();

    seo.updatePageMeta({
      titleKey: 'pages.home.title',
      descriptionKey: 'pages.home.description',
      path: '/post',
      openGraph: {
        imagePath: '/images/post-cover.png',
        imageWidth: 1000,
        imageHeight: 500
      }
    });

    expect(meta.getTag('property="og:image"')?.content).toBe('https://example.test/images/post-cover.png');
    expect(meta.getTag('property="og:image:width"')?.content).toBe('1000');
    expect(meta.getTag('property="og:image:height"')?.content).toBe('500');
    expect(meta.getTag('name="twitter:card"')?.content).toBe('summary_large_image');

    seo.updatePageMeta({
      titleKey: 'pages.home.title',
      descriptionKey: 'pages.home.description',
      path: '/plain'
    });

    expect(meta.getTag('property="og:image"')).toBeNull();
    expect(meta.getTag('property="og:image:type"')).toBeNull();
    expect(meta.getTag('property="og:image:width"')).toBeNull();
    expect(meta.getTag('property="og:image:height"')).toBeNull();
    expect(meta.getTag('property="og:image:alt"')).toBeNull();
    expect(meta.getTag('name="twitter:card"')).toBeNull();
  });

  it('removes all Open Graph and Twitter Card tags when openGraph is false', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(
          createTestAppCoreConfig({
            ogImagePath: '/images/og-default.png',
            ogImageWidth: 1200,
            ogImageHeight: 630
          })
        ),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'pages.home.title': 'Home',
            'pages.home.description': 'Welcome home',
            'pages.private.title': 'Private',
            'pages.private.description': 'Private page'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const seo = TestBed.inject(SeoService);
    const meta = TestBed.inject(Meta);
    const doc = TestBed.inject(DOCUMENT);

    seo.updatePageMeta({
      titleKey: 'pages.home.title',
      descriptionKey: 'pages.home.description',
      path: '/'
    });

    expect(meta.getTag('property="og:title"')?.content).toBe('Home | Starter App');
    expect(meta.getTag('property="og:image"')?.content).toBe('https://example.test/images/og-default.png');
    expect(meta.getTag('name="twitter:card"')?.content).toBe('summary_large_image');
    expect(doc.head.querySelectorAll('meta[property="og:locale:alternate"]').length).toBe(1);

    seo.updatePageMeta({
      titleKey: 'pages.private.title',
      descriptionKey: 'pages.private.description',
      path: '/private',
      openGraph: false
    });

    expect(meta.getTag('property="og:site_name"')).toBeNull();
    expect(meta.getTag('property="og:type"')).toBeNull();
    expect(meta.getTag('property="og:title"')).toBeNull();
    expect(meta.getTag('property="og:description"')).toBeNull();
    expect(meta.getTag('property="og:url"')).toBeNull();
    expect(meta.getTag('property="og:locale"')).toBeNull();
    expect(meta.getTag('property="og:image"')).toBeNull();
    expect(meta.getTag('property="og:image:type"')).toBeNull();
    expect(meta.getTag('property="og:image:width"')).toBeNull();
    expect(meta.getTag('property="og:image:height"')).toBeNull();
    expect(meta.getTag('property="og:image:alt"')).toBeNull();
    expect(meta.getTag('name="twitter:card"')).toBeNull();
    expect(doc.head.querySelectorAll('meta[property="og:locale:alternate"]').length).toBe(0);
  });

  it('supports Person publisher, breadcrumbs, includePublisher/includeWebSite toggles, extraNodes, and XSS-safe JSON-LD serialization', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(
          createTestAppCoreConfig({
            organizationType: 'Person',
            organizationLogoPath: '/images/avatar.png',
            contactEmail: 'author@example.test'
          })
        ),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'site.organizationName': 'Jane Doe',
            'nav.home': 'Home',
            'pages.blog.title': 'Blog Post </script>',
            'pages.blog.description': 'A blog post'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const seo = TestBed.inject(SeoService);
    const doc = TestBed.inject(DOCUMENT);
    const ids = seo.getJsonLdIds('/blog/post');

    expect(ids).toEqual({
      publisherId: 'https://example.test/#person',
      logoId: 'https://example.test/#logo',
      webSiteId: 'https://example.test/#website',
      webPageId: 'https://example.test/blog/post#webpage',
      primaryImageId: 'https://example.test/blog/post#primaryimage',
      breadcrumbId: 'https://example.test/blog/post#breadcrumb'
    });

    seo.updatePageMeta({
      titleKey: 'pages.blog.title',
      descriptionKey: 'pages.blog.description',
      path: '/blog/post',
      jsonLd: {
        webPageType: 'ItemPage',
        breadcrumbs: [{ labelKey: 'nav.home', path: '/' }, { label: '   ' }, { label: 'Blog Post' }],
        extraNodes: [
          {
            '@type': 'BlogPosting',
            headline: 'Blog Post',
            mainEntityOfPage: { '@id': ids.webPageId },
            publisher: { '@id': ids.publisherId }
          }
        ]
      }
    });

    const rawJsonLd = doc.getElementById(SEO_JSON_LD_SCRIPT_ID)?.textContent ?? '';
    expect(rawJsonLd).not.toContain('</script>');
    expect(rawJsonLd).toContain('\\u003c/script>');

    const parsed = JSON.parse(rawJsonLd) as {
      '@context': string;
      '@graph': Record<string, unknown>[];
    };

    expect(parsed['@graph']).toHaveLength(5);
    expect(parsed['@graph'][0]).toEqual({
      '@type': 'Person',
      '@id': 'https://example.test/#person',
      name: 'Jane Doe',
      url: 'https://example.test',
      image: {
        '@type': 'ImageObject',
        '@id': 'https://example.test/#logo',
        url: 'https://example.test/images/avatar.png',
        contentUrl: 'https://example.test/images/avatar.png'
      },
      email: 'author@example.test'
    });
    expect(parsed['@graph'][1]['@type']).toBe('WebSite');
    expect(parsed['@graph'][1]['publisher']).toEqual({ '@id': 'https://example.test/#person' });
    expect(parsed['@graph'][2]['@type']).toBe('ItemPage');
    expect(parsed['@graph'][2]['breadcrumb']).toEqual({ '@id': 'https://example.test/blog/post#breadcrumb' });
    expect(parsed['@graph'][3]).toEqual({
      '@type': 'BreadcrumbList',
      '@id': 'https://example.test/blog/post#breadcrumb',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://example.test/' },
        { '@type': 'ListItem', position: 2, name: 'Blog Post' }
      ]
    });
    expect(parsed['@graph'][4]).toEqual({
      '@type': 'BlogPosting',
      headline: 'Blog Post',
      mainEntityOfPage: { '@id': 'https://example.test/blog/post#webpage' },
      publisher: { '@id': 'https://example.test/#person' }
    });

    seo.updatePageMeta({
      titleKey: 'pages.blog.title',
      descriptionKey: 'pages.blog.description',
      path: '/blog/no-website',
      jsonLd: {
        includeWebSite: false
      }
    });

    const noWebsiteParsed = JSON.parse(doc.getElementById(SEO_JSON_LD_SCRIPT_ID)?.textContent ?? '{}') as {
      '@graph': Record<string, unknown>[];
    };
    expect(noWebsiteParsed['@graph']).toHaveLength(2);
    expect(noWebsiteParsed['@graph'][0]['@type']).toBe('Person');
    expect(noWebsiteParsed['@graph'][1]['isPartOf']).toBeUndefined();
    expect(noWebsiteParsed['@graph'][1]['publisher']).toEqual({ '@id': 'https://example.test/#person' });

    seo.updatePageMeta({
      titleKey: 'pages.blog.title',
      descriptionKey: 'pages.blog.description',
      path: '/blog/single',
      jsonLd: {
        includePublisher: false,
        includeWebSite: false,
        extraNodes: { '@type': 'Article', headline: 'Single Node' }
      }
    });

    const singleParsed = JSON.parse(doc.getElementById(SEO_JSON_LD_SCRIPT_ID)?.textContent ?? '{}') as {
      '@graph': Record<string, unknown>[];
    };
    expect(singleParsed['@graph']).toHaveLength(2);
    expect(singleParsed['@graph'][0]['@type']).toBe('WebPage');
    expect(singleParsed['@graph'][0]['isPartOf']).toBeUndefined();
    expect(singleParsed['@graph'][0]['publisher']).toBeUndefined();
    expect(singleParsed['@graph'][1]).toEqual({ '@type': 'Article', headline: 'Single Node' });
  });

  it('supports Open Graph title/description overrides, og:image:alt/type, and article:* metadata cleanup', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(
          createTestAppCoreConfig({
            ogImagePath: '/images/og-default.jpg',
            ogImageAltKey: 'site.ogImageAlt'
          })
        ),
        provideTranslations({
          en: {
            'site.title': 'Starter App',
            'site.ogImageAlt': 'Starter App Preview Banner',
            'pages.blog.title': 'Angular SSR Guide',
            'pages.blog.description': 'Complete SSR guide'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const seo = TestBed.inject(SeoService);
    const meta = TestBed.inject(Meta);
    const doc = TestBed.inject(DOCUMENT);

    seo.updatePageMeta({
      titleKey: 'pages.blog.title',
      descriptionKey: 'pages.blog.description',
      path: '/blog/ssr',
      openGraph: {
        type: 'article',
        title: 'Angular SSR in Practice',
        description: 'Social summary for Angular SSR',
        article: {
          section: 'Engineering',
          authors: ['https://example.test/authors/jane', 'https://example.test/authors/john'],
          tags: ['Angular', 'SSR']
        }
      },
      jsonLd: {
        datePublished: '2026-01-10',
        dateModified: '2026-02-15'
      }
    });

    expect(meta.getTag('property="og:title"')?.content).toBe('Angular SSR in Practice');
    expect(meta.getTag('property="og:description"')?.content).toBe('Social summary for Angular SSR');
    expect(meta.getTag('property="og:image:type"')?.content).toBe('image/jpeg');
    expect(meta.getTag('property="og:image:alt"')?.content).toBe('Starter App Preview Banner');
    expect(meta.getTag('property="article:published_time"')?.content).toBe('2026-01-10');
    expect(meta.getTag('property="article:modified_time"')?.content).toBe('2026-02-15');
    expect(meta.getTag('property="article:section"')?.content).toBe('Engineering');
    expect(
      Array.from(doc.head.querySelectorAll('meta[property="article:author"]')).map((el) => el.getAttribute('content'))
    ).toEqual(['https://example.test/authors/jane', 'https://example.test/authors/john']);
    expect(
      Array.from(doc.head.querySelectorAll('meta[property="article:tag"]')).map((el) => el.getAttribute('content'))
    ).toEqual(['Angular', 'SSR']);

    seo.updatePageMeta({
      titleKey: 'pages.blog.title',
      descriptionKey: 'pages.blog.description',
      path: '/about',
      openGraph: {
        imagePath: 'https://cdn.example.test/api/og?id=42',
        imageType: 'image/webp',
        imageAlt: 'Custom Dynamic OG Card'
      }
    });

    expect(meta.getTag('property="og:type"')?.content).toBe('website');
    expect(meta.getTag('property="og:image:type"')?.content).toBe('image/webp');
    expect(meta.getTag('property="og:image:alt"')?.content).toBe('Custom Dynamic OG Card');
    expect(meta.getTag('property="article:published_time"')).toBeNull();
    expect(meta.getTag('property="article:modified_time"')).toBeNull();
    expect(meta.getTag('property="article:section"')).toBeNull();
    expect(doc.head.querySelectorAll('meta[property="article:author"]').length).toBe(0);
    expect(doc.head.querySelectorAll('meta[property="article:tag"]').length).toBe(0);
  });

  it('supports dynamic title/description, appendBrandTitle, canonicalPath, path normalization, and custom robots', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideTranslations({
          en: {
            'site.title': 'Starter App'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const seo = TestBed.inject(SeoService);
    const title = TestBed.inject(Title);
    const meta = TestBed.inject(Meta);
    const doc = TestBed.inject(DOCUMENT);

    seo.updatePageMeta({
      title: 'Starter App — Best Angular SSR Starter',
      description: 'Dynamic CMS description',
      path: '/blog/post/?utm_source=newsletter#top',
      appendBrandTitle: false,
      robots: 'index, follow, max-snippet:160'
    });

    expect(title.getTitle()).toBe('Starter App — Best Angular SSR Starter');
    expect(meta.getTag('name="description"')?.content).toBe('Dynamic CMS description');
    expect(meta.getTag('name="robots"')?.content).toBe('index, follow, max-snippet:160');
    expect(doc.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://example.test/blog/post'
    );

    seo.updatePageMeta({
      title: 'Syndicated Post',
      description: '   ',
      path: '/blog/repost',
      canonicalPath: 'https://source.example.test/original#section',
      noIndex: true,
      robots: 'noindex, follow'
    });

    expect(meta.getTag('name="description"')).toBeNull();
    expect(meta.getTag('name="robots"')?.content).toBe('noindex, follow');
    expect(doc.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://source.example.test/original'
    );
  });

  it('supports paginated self-canonicals with prev/next, suppresses hreflang on cross-page canonicals, and emits rich LocalBusiness/SearchAction/Twitter attribution', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(
          createTestAppCoreConfig({
            organizationType: 'EmploymentAgency',
            twitterSite: '@starterjobs',
            contactEmail: 'jobs@example.test',
            contactTelephone: '+95-9-123456789',
            address: {
              streetAddress: '123 Main Rd',
              addressLocality: 'Yangon',
              addressCountry: 'MM'
            },
            searchUrlTemplate: '/jobs?q={search_term_string}'
          })
        ),
        provideTranslations({
          en: {
            'site.title': 'Starter Jobs',
            'site.organizationName': 'Starter Recruitment'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const seo = TestBed.inject(SeoService);
    const meta = TestBed.inject(Meta);
    const doc = TestBed.inject(DOCUMENT);

    seo.updatePageMeta({
      title: 'Open Positions — Page 2',
      description: 'Browse open positions page 2',
      path: '/jobs',
      canonicalPath: '/jobs?page=2',
      pagination: {
        prevPath: '/jobs',
        nextPath: '/jobs?page=3'
      },
      openGraph: {
        twitterCreator: '@recruiter'
      }
    });

    expect(doc.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://example.test/jobs?page=2'
    );
    expect(doc.head.querySelector('link[rel="prev"]')?.getAttribute('href')).toBe('https://example.test/jobs');
    expect(doc.head.querySelector('link[rel="next"]')?.getAttribute('href')).toBe('https://example.test/jobs?page=3');

    const paginatedAlternates = Array.from(
      doc.head.querySelectorAll('link[rel="alternate"][data-app-hreflang="true"]')
    ).map((el) => [el.getAttribute('hreflang'), el.getAttribute('href')]);
    expect(paginatedAlternates).toEqual([
      ['en', 'https://example.test/jobs?page=2'],
      ['my', 'https://example.test/my/jobs?page=2'],
      ['x-default', 'https://example.test/jobs?page=2']
    ]);

    expect(meta.getTag('name="twitter:site"')?.content).toBe('@starterjobs');
    expect(meta.getTag('name="twitter:creator"')?.content).toBe('@recruiter');

    const parsed = JSON.parse(doc.getElementById(SEO_JSON_LD_SCRIPT_ID)?.textContent ?? '{}') as {
      '@graph': Record<string, unknown>[];
    };
    expect(parsed['@graph'][0]).toEqual({
      '@type': 'EmploymentAgency',
      '@id': 'https://example.test/#employmentagency',
      name: 'Starter Recruitment',
      url: 'https://example.test',
      telephone: '+95-9-123456789',
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: 'jobs@example.test',
        telephone: '+95-9-123456789'
      },
      address: {
        '@type': 'PostalAddress',
        streetAddress: '123 Main Rd',
        addressLocality: 'Yangon',
        addressCountry: 'MM'
      }
    });
    expect(parsed['@graph'][1]['potentialAction']).toEqual({
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: 'https://example.test/jobs?q={search_term_string}'
      },
      'query-input': 'required name=search_term_string'
    });

    seo.updatePageMeta({
      title: 'Featured Jobs Alias',
      description: 'Alias pointing to main jobs listing',
      path: '/featured-jobs',
      canonicalPath: '/jobs'
    });

    expect(doc.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://example.test/jobs');
    expect(doc.head.querySelector('link[rel="prev"]')).toBeNull();
    expect(doc.head.querySelector('link[rel="next"]')).toBeNull();
    expect(doc.head.querySelectorAll('link[rel="alternate"][data-app-hreflang="true"]').length).toBe(0);
    expect(doc.head.querySelectorAll('meta[property="og:locale:alternate"]').length).toBe(0);
    expect(meta.getTag('name="twitter:creator"')).toBeNull();
  });

  it('supports BCP-47 hreflang overrides, query-param SEO URLs, and omits redundant hreflang on single-language or none-strategy sites', () => {
    // 1. Custom hreflang + query-param routing strategy
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(
          createTestAppCoreConfig({
            supportedLanguages: [
              { code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr', intlLocale: 'en-US' },
              {
                code: 'zh',
                nativeLabel: '简体中文',
                englishLabel: 'Chinese (Simplified)',
                dir: 'ltr',
                hreflang: 'zh-Hans',
                intlLocale: 'zh-CN'
              }
            ]
          })
        ),
        provideLanguageConfig({ routingStrategy: 'query-param' }),
        provideTranslations({
          en: { 'site.title': 'Global Store' },
          zh: { 'site.title': '全球商店' }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const seo = TestBed.inject(SeoService);
    const lang = TestBed.inject(LanguageService);
    const doc = TestBed.inject(DOCUMENT);

    lang.setLanguage('zh', { navigate: false });
    seo.updatePageMeta({
      title: 'Products',
      description: 'Browse catalog',
      path: '/products',
      canonicalPath: '/products?page=2'
    });

    expect(doc.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://example.test/products?page=2&lang=zh'
    );

    const queryAlternates = Array.from(
      doc.head.querySelectorAll('link[rel="alternate"][data-app-hreflang="true"]')
    ).map((el) => [el.getAttribute('hreflang'), el.getAttribute('href')]);
    expect(queryAlternates).toEqual([
      ['en', 'https://example.test/products?page=2'],
      ['zh-Hans', 'https://example.test/products?page=2&lang=zh'],
      ['x-default', 'https://example.test/products?page=2']
    ]);

    const jsonLd = JSON.parse(doc.getElementById(SEO_JSON_LD_SCRIPT_ID)?.textContent ?? '{}') as {
      '@graph': Record<string, unknown>[];
    };
    expect(jsonLd['@graph'][1]['inLanguage']).toBe('zh-Hans');

    // 2. Single-language site omits redundant hreflang & og:locale:alternate automatically
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(
          createTestAppCoreConfig({
            supportedLanguages: [{ code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr' }]
          })
        ),
        provideTranslations({ en: { 'site.title': 'Mono Site' } }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const singleLangSeo = TestBed.inject(SeoService);
    const singleLangDoc = TestBed.inject(DOCUMENT);
    singleLangSeo.updatePageMeta({
      title: 'About',
      description: 'English-only site',
      path: '/about'
    });

    expect(singleLangDoc.head.querySelectorAll('link[rel="alternate"][data-app-hreflang="true"]').length).toBe(0);
    expect(singleLangDoc.head.querySelectorAll('meta[property="og:locale:alternate"]').length).toBe(0);
  });

  it('appends organizationName to HTML title when appendOrganizationNameToTitle is enabled and deduplicates segments', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(
          createTestAppCoreConfig({
            titleSeparator: '-',
            appendOrganizationNameToTitle: true
          })
        ),
        provideTranslations({
          en: {
            'site.title': 'Privacy & Terms',
            'site.organizationName': 'DagonMetric',
            'pages.privacy.title': 'Privacy Policy'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const seo = TestBed.inject(SeoService);
    const title = TestBed.inject(Title);

    seo.updatePageMeta({
      titleKey: 'site.title',
      description: 'Portal overview',
      path: '/'
    });
    expect(title.getTitle()).toBe('Privacy & Terms - DagonMetric');

    seo.updatePageMeta({
      titleKey: 'pages.privacy.title',
      description: 'Privacy policy',
      path: '/privacy'
    });
    expect(title.getTitle()).toBe('Privacy Policy - Privacy & Terms - DagonMetric');

    seo.updatePageMeta({
      titleKey: 'pages.privacy.title',
      description: 'Privacy policy',
      path: '/privacy',
      appendOrganizationName: false
    });
    expect(title.getTitle()).toBe('Privacy Policy - Privacy & Terms');
  });

  it('strips BCP-47 Unicode extensions from intlLocale when formatting og:locale and og:locale:alternate', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(
          createTestAppCoreConfig({
            supportedLanguages: [
              { code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr', intlLocale: 'en-US' },
              {
                code: 'my',
                nativeLabel: 'မြန်မာ',
                englishLabel: 'Myanmar',
                dir: 'ltr',
                intlLocale: 'my-MM-u-nu-mymr'
              }
            ]
          })
        ),
        provideTranslations({
          en: { 'site.title': 'Starter App', 'pages.home.title': 'Home' },
          my: { 'site.title': 'စတင်အက်ပ်', 'pages.home.title': 'ပင်မစာမျက်နှာ' }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const seo = TestBed.inject(SeoService);
    const meta = TestBed.inject(Meta);
    const doc = TestBed.inject(DOCUMENT);
    const lang = TestBed.inject(LanguageService);

    seo.updatePageMeta({ titleKey: 'pages.home.title', description: 'Home', path: '/' });
    expect(meta.getTag('property="og:locale"')?.content).toBe('en_US');
    const enAlternates = Array.from(doc.head.querySelectorAll('meta[property="og:locale:alternate"]')).map((el) =>
      el.getAttribute('content')
    );
    expect(enAlternates).toEqual(['my_MM']);

    lang.setLanguage('my', { navigate: false });
    seo.updatePageMeta({ titleKey: 'pages.home.title', description: 'ပင်မ', path: '/' });
    expect(meta.getTag('property="og:locale"')?.content).toBe('my_MM');
    const myAlternates = Array.from(doc.head.querySelectorAll('meta[property="og:locale:alternate"]')).map((el) =>
      el.getAttribute('content')
    );
    expect(myAlternates).toEqual(['en_US']);
  });

  it('wraps JSON-LD script textContent with a Trusted Types policy when window.trustedTypes is available', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(createTestAppCoreConfig()),
        provideTranslations({ en: { 'site.title': 'Starter App', 'pages.home.title': 'Home' } }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const seo = TestBed.inject(SeoService);
    const doc = TestBed.inject(DOCUMENT);
    const view = doc.defaultView as (Window & { trustedTypes?: unknown }) | null;
    const originalTrustedTypes = view?.trustedTypes;

    const createScript = vi.fn((input: string) => input);
    const createPolicy = vi.fn(() => ({ createScript }));

    try {
      if (view) {
        view.trustedTypes = { createPolicy };
      }

      seo.updatePageMeta({ titleKey: 'pages.home.title', description: 'Home', path: '/' });
      seo.updatePageMeta({ titleKey: 'pages.home.title', description: 'Home 2', path: '/about' });

      expect(createPolicy).toHaveBeenCalledTimes(1);
      expect(createPolicy).toHaveBeenCalledWith(SEO_JSON_LD_TRUSTED_TYPES_POLICY_NAME, expect.any(Object));
      expect(createScript).toHaveBeenCalledTimes(2);
      expect(doc.getElementById(SEO_JSON_LD_SCRIPT_ID)?.textContent).toContain('"@context":"https://schema.org"');
    } finally {
      if (view) {
        if (originalTrustedTypes === undefined) {
          delete view.trustedTypes;
        } else {
          view.trustedTypes = originalTrustedTypes;
        }
      }
    }
  });

  it('localizes relative WebSite SearchAction urlTemplate for non-default locales while leaving absolute URLs untouched', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(
          createTestAppCoreConfig({
            searchUrlTemplate: '/?q={search_term_string}'
          })
        ),
        provideTranslations({
          en: { 'site.title': 'Starter App', 'pages.home.title': 'Home' },
          my: { 'site.title': 'စတင်အက်ပ်', 'pages.home.title': 'ပင်မစာမျက်နှာ' }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const seo = TestBed.inject(SeoService);
    const lang = TestBed.inject(LanguageService);
    const doc = TestBed.inject(DOCUMENT);

    seo.updatePageMeta({ titleKey: 'pages.home.title', description: 'Home', path: '/' });
    const enGraph = (
      JSON.parse(doc.getElementById(SEO_JSON_LD_SCRIPT_ID)?.textContent ?? '{}') as {
        '@graph': Record<string, unknown>[];
      }
    )['@graph'];
    expect(enGraph[1]['potentialAction']).toEqual({
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: 'https://example.test/?q={search_term_string}'
      },
      'query-input': 'required name=search_term_string'
    });

    lang.setLanguage('my', { navigate: false });
    seo.updatePageMeta({ titleKey: 'pages.home.title', description: 'ပင်မ', path: '/' });
    const myGraph = (
      JSON.parse(doc.getElementById(SEO_JSON_LD_SCRIPT_ID)?.textContent ?? '{}') as {
        '@graph': Record<string, unknown>[];
      }
    )['@graph'];
    expect(myGraph[1]['potentialAction']).toEqual({
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: 'https://example.test/my?q={search_term_string}'
      },
      'query-input': 'required name=search_term_string'
    });
  });

  it('supports brandTitlePosition ("prefix" | "suffix" | "none") for brand-first home titles across title, og:title, and JSON-LD', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAppCoreConfig(createTestAppCoreConfig({ titleSeparator: '-' })),
        provideTranslations({
          en: {
            'site.title': 'DagonMetric',
            'pages.home.seoTitle': 'Official Site',
            'pages.home.description': 'Official site description'
          },
          my: {
            'site.title': 'ဒဂုန်မက်ထရစ်',
            'pages.home.seoTitle': 'တရားဝင် ဆိုက်',
            'pages.home.description': 'တရားဝင် ဆိုက် ဖော်ပြချက်'
          }
        }),
        { provide: LOCAL_STORAGE, useValue: null }
      ]
    });

    const seo = TestBed.inject(SeoService);
    const title = TestBed.inject(Title);
    const meta = TestBed.inject(Meta);
    const lang = TestBed.inject(LanguageService);
    const doc = TestBed.inject(DOCUMENT);

    // Brand-first prefix format for Home page
    seo.updatePageMeta({
      titleKey: 'pages.home.seoTitle',
      descriptionKey: 'pages.home.description',
      brandTitlePosition: 'prefix',
      path: '/'
    });

    expect(title.getTitle()).toBe('DagonMetric - Official Site');
    expect(meta.getTag('property="og:title"')?.content).toBe('DagonMetric - Official Site');
    expect(meta.getTag('property="og:site_name"')?.content).toBe('DagonMetric');
    const enGraph = (
      JSON.parse(doc.getElementById(SEO_JSON_LD_SCRIPT_ID)?.textContent ?? '{}') as {
        '@graph': Record<string, unknown>[];
      }
    )['@graph'];
    expect(enGraph[1]['name']).toBe('DagonMetric');
    expect(enGraph[2]['name']).toBe('DagonMetric - Official Site');

    // Deduplicates when pageTitle matches brandName in prefix mode
    seo.updatePageMeta({
      titleKey: 'site.title',
      descriptionKey: 'pages.home.description',
      brandTitlePosition: 'prefix',
      path: '/'
    });
    expect(title.getTitle()).toBe('DagonMetric');

    // Explicit brandTitlePosition: 'none' omits brand even when appendBrandTitle is not set
    seo.updatePageMeta({
      titleKey: 'pages.home.seoTitle',
      descriptionKey: 'pages.home.description',
      brandTitlePosition: 'none',
      path: '/'
    });
    expect(title.getTitle()).toBe('Official Site');

    // Explicit brandTitlePosition: 'prefix' takes precedence over legacy appendBrandTitle: false and localizes to Myanmar
    lang.setLanguage('my', { navigate: false });
    seo.updatePageMeta({
      titleKey: 'pages.home.seoTitle',
      descriptionKey: 'pages.home.description',
      brandTitlePosition: 'prefix',
      appendBrandTitle: false,
      path: '/'
    });
    expect(title.getTitle()).toBe('ဒဂုန်မက်ထရစ် - တရားဝင် ဆိုက်');
    expect(meta.getTag('property="og:title"')?.content).toBe('ဒဂုန်မက်ထရစ် - တရားဝင် ဆိုက်');
    expect(meta.getTag('property="og:site_name"')?.content).toBe('ဒဂုန်မက်ထရစ်');
  });
});
