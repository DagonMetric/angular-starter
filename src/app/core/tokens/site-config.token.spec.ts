import { REQUEST_CONTEXT } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  SITE_CONFIG,
  type SiteConfig,
  provideServerSiteConfig,
  provideSiteConfig,
  validateSiteConfig
} from './site-config.token';

const createValidSiteConfig = (): SiteConfig => ({
  siteUrl: 'https://example.test',
  storagePrefix: 'test:',
  titleKey: 'site.title',
  descriptionKey: 'site.description',
  organizationNameKey: 'site.organizationName',
  layout: {
    useContentContainer: true,
    logo: {
      path: '/icons/logo.svg',
      altKey: 'site.logoAlt',
      width: 32,
      height: 32
    },
    wordMarkLogo: {
      path: '/images/wordmark-logo-22h.svg',
      altKey: 'site.logoAlt',
      width: 128,
      height: 22
    },
    topNavigation: {
      showNavIn: 'topToolbar',
      showNavIcons: false,
      textColorMode: 'default',
      navLinks: [
        {
          id: 'home',
          labelKey: 'nav.home',
          path: '/',
          icon: 'home',
          exact: true
        }
      ]
    },
    topToolbar: {
      brandPosition: 'beside-content-container',
      navPosition: 'content-container-left',
      sticky: true,
      useWordMarkLogo: false,
      useCompactLogoOnMobile: 'none',
      logoColorMode: 'original',
      showTitle: true,
      titleMobileMode: 'marquee',
      showLanguagePicker: false,
      showColorModePicker: false,
      showMoreMenu: true
    },
    secondaryToolbar: {
      navPosition: 'content-container-left',
      sticky: true
    },
    footer: {
      showFooter: true,
      showDivider: true,
      showLogo: false,
      useWordMarkLogo: false,
      logoColorMode: 'original',
      showCopyright: true,
      showLanguagePicker: true,
      links: [
        {
          labelKey: 'nav.home',
          path: '/'
        }
      ]
    }
  },
  defaultLanguage: 'en',
  supportedLanguages: [
    {
      code: 'en',
      nativeLabel: 'English',
      englishLabel: 'English',
      dir: 'ltr'
    },
    {
      code: 'my',
      nativeLabel: 'မြန်မာ',
      englishLabel: 'Myanmar',
      dir: 'ltr'
    }
  ],
  defaultColorMode: 'system',
  defaultTextSize: 'default'
});

describe('site-config.token', () => {
  it('validates a well-formed SiteConfig', () => {
    const config = createValidSiteConfig();
    const parsed = validateSiteConfig(config);

    expect(parsed.defaultLanguage).toBe('en');
    expect(parsed.supportedLanguages.map((lang) => lang.code)).toEqual(['en', 'my']);
  });

  it('provides validated SITE_CONFIG through Angular DI', () => {
    const config = createValidSiteConfig();

    TestBed.configureTestingModule({
      providers: [provideSiteConfig(config)]
    });

    const injected = TestBed.inject(SITE_CONFIG);

    expect(injected.siteUrl).toBe(config.siteUrl);
    expect(injected.storagePrefix).toBe(config.storagePrefix);
  });

  it('throws when defaultLanguage is not in supportedLanguages', () => {
    const invalidConfig: SiteConfig = {
      ...createValidSiteConfig(),
      defaultLanguage: 'fr'
    };

    expect(() => validateSiteConfig(invalidConfig)).toThrow(/defaultLanguage/);
  });

  it('throws when supportedLanguages contains duplicate language codes', () => {
    const base = createValidSiteConfig();
    const duplicateLangConfig: SiteConfig = {
      ...base,
      supportedLanguages: [
        ...base.supportedLanguages,
        {
          code: 'en',
          nativeLabel: 'English Duplicate',
          englishLabel: 'English Duplicate',
          dir: 'ltr'
        }
      ]
    };

    expect(() => validateSiteConfig(duplicateLangConfig)).toThrow(/unique/);
  });

  it('throws when siteUrl is not a valid URL', () => {
    const invalidUrlConfig: SiteConfig = {
      ...createValidSiteConfig(),
      siteUrl: 'not-a-url'
    };

    expect(() => validateSiteConfig(invalidUrlConfig)).toThrow();
  });

  it('validates optional appId and rejects whitespace-only values', () => {
    const valid = validateSiteConfig({
      ...createValidSiteConfig(),
      appId: '  angular-starter.dagonmetric.dev  '
    });

    expect(valid.appId).toBe('angular-starter.dagonmetric.dev');

    expect(() =>
      validateSiteConfig({
        ...createValidSiteConfig(),
        appId: '   '
      })
    ).toThrow();
  });

  it('validates optional siteTerm and siteTermLabel and rejects invalid values', () => {
    const websiteConfig = validateSiteConfig({
      ...createValidSiteConfig(),
      siteTerm: 'website',
      siteTermLabel: {
        websiteNameKey: 'site.term.website',
        appNameKey: 'site.term.app'
      }
    });

    expect(websiteConfig.siteTerm).toBe('website');
    expect(websiteConfig.siteTermLabel).toEqual({
      websiteNameKey: 'site.term.website',
      appNameKey: 'site.term.app'
    });

    const appConfig = validateSiteConfig({
      ...createValidSiteConfig(),
      siteTerm: 'app'
    });

    expect(appConfig.siteTerm).toBe('app');

    expect(() =>
      validateSiteConfig({
        ...createValidSiteConfig(),
        siteTerm: 'portal' as SiteConfig['siteTerm']
      })
    ).toThrow();

    expect(() =>
      validateSiteConfig({
        ...createValidSiteConfig(),
        siteTermLabel: {
          websiteNameKey: '',
          appNameKey: 'site.term.app'
        }
      })
    ).toThrow();
  });

  it('validates optional allowSearchIndexing boolean flag', () => {
    const blockedConfig = validateSiteConfig({
      ...createValidSiteConfig(),
      allowSearchIndexing: false
    });

    expect(blockedConfig.allowSearchIndexing).toBe(false);
  });

  it('validates optional pwa boolean flag and shortTitleKey', () => {
    const pwaConfig = validateSiteConfig({
      ...createValidSiteConfig(),
      pwa: true,
      shortTitleKey: 'site.shortTitle'
    });

    expect(pwaConfig.pwa).toBe(true);
    expect(pwaConfig.shortTitleKey).toBe('site.shortTitle');

    const disabledPwaConfig = validateSiteConfig({
      ...createValidSiteConfig(),
      pwa: false
    });

    expect(disabledPwaConfig.pwa).toBe(false);
  });

  it('validates optional titleSeparator and rejects whitespace-only values', () => {
    const customConfig = validateSiteConfig({
      ...createValidSiteConfig(),
      titleSeparator: ' - '
    });

    expect(customConfig.titleSeparator).toBe('-');

    expect(() =>
      validateSiteConfig({
        ...createValidSiteConfig(),
        titleSeparator: '   '
      })
    ).toThrow();
  });

  it('validates optional useDefaultOpenGraphFallback, ogImageWidth, ogImageHeight, and ogImageAltKey', () => {
    const validConfig = validateSiteConfig({
      ...createValidSiteConfig(),
      useDefaultOpenGraphFallback: false,
      ogImagePath: '/images/og-default.png',
      ogImageWidth: 1200,
      ogImageHeight: 630,
      ogImageAltKey: 'site.ogImageAlt'
    });

    expect(validConfig.useDefaultOpenGraphFallback).toBe(false);
    expect(validConfig.ogImageWidth).toBe(1200);
    expect(validConfig.ogImageHeight).toBe(630);
    expect(validConfig.ogImageAltKey).toBe('site.ogImageAlt');

    expect(() =>
      validateSiteConfig({
        ...createValidSiteConfig(),
        ogImageWidth: 0
      })
    ).toThrow();

    expect(() =>
      validateSiteConfig({
        ...createValidSiteConfig(),
        ogImageHeight: 630.5
      })
    ).toThrow();
  });

  it('validates optional organizationType, organizationLogoPath, and organizationSameAs', () => {
    const personConfig = validateSiteConfig({
      ...createValidSiteConfig(),
      organizationType: 'Person',
      organizationLogoPath: '/images/logo-512.png',
      organizationSameAs: ['https://github.com/example']
    });

    expect(personConfig.organizationType).toBe('Person');
    expect(personConfig.organizationLogoPath).toBe('/images/logo-512.png');
    expect(personConfig.organizationSameAs).toEqual(['https://github.com/example']);

    const agencyConfig = validateSiteConfig({
      ...createValidSiteConfig(),
      organizationType: 'EmploymentAgency'
    });

    expect(agencyConfig.organizationType).toBe('EmploymentAgency');

    expect(() =>
      validateSiteConfig({
        ...createValidSiteConfig(),
        organizationType: 'invalid type'
      })
    ).toThrow();

    expect(() =>
      validateSiteConfig({
        ...createValidSiteConfig(),
        organizationSameAs: ['not-a-url']
      })
    ).toThrow();

    const richPublicConfig = validateSiteConfig({
      ...createValidSiteConfig(),
      twitterSite: '@dagonmetric',
      contactTelephone: '+95-9-123456789',
      address: {
        addressLocality: 'Yangon',
        addressCountry: 'MM'
      },
      searchUrlTemplate: '/jobs?q={search_term_string}'
    });

    expect(richPublicConfig.twitterSite).toBe('@dagonmetric');
    expect(richPublicConfig.contactTelephone).toBe('+95-9-123456789');
    expect(richPublicConfig.address?.addressCountry).toBe('MM');
    expect(richPublicConfig.searchUrlTemplate).toBe('/jobs?q={search_term_string}');

    expect(() =>
      validateSiteConfig({
        ...createValidSiteConfig(),
        twitterSite: 'missing_at_sign'
      })
    ).toThrow();

    expect(() =>
      validateSiteConfig({
        ...createValidSiteConfig(),
        searchUrlTemplate: '/jobs?q=fixed'
      })
    ).toThrow();
  });

  it('supports ISO 639-3, BCP-47 script/region language codes, optional hreflang, and case-insensitive uniqueness', () => {
    const multilingualConfig = validateSiteConfig({
      ...createValidSiteConfig(),
      supportedLanguages: [
        { code: 'en', nativeLabel: 'English', englishLabel: 'English', dir: 'ltr', intlLocale: 'en-US' },
        { code: 'shn', nativeLabel: 'တႆး', englishLabel: 'Shan', dir: 'ltr', intlLocale: 'shn-MM' },
        {
          code: 'zh-hans',
          nativeLabel: '简体中文',
          englishLabel: 'Chinese (Simplified)',
          dir: 'ltr',
          hreflang: 'zh-Hans',
          intlLocale: 'zh-CN'
        },
        { code: 'es-419', nativeLabel: 'Español', englishLabel: 'Spanish (LatAm)', dir: 'ltr' }
      ]
    });

    expect(multilingualConfig.supportedLanguages.map((l) => l.code)).toEqual(['en', 'shn', 'zh-hans', 'es-419']);

    expect(() =>
      validateSiteConfig({
        ...createValidSiteConfig(),
        supportedLanguages: [
          { code: 'pt-BR', nativeLabel: 'Português', englishLabel: 'Portuguese', dir: 'ltr' },
          { code: 'pt-br', nativeLabel: 'Português 2', englishLabel: 'Portuguese 2', dir: 'ltr' }
        ],
        defaultLanguage: 'pt-BR'
      })
    ).toThrow(/unique/);
  });

  it('validates layout topNavigation, topToolbar, and secondaryToolbar config', () => {
    const parsed = validateSiteConfig({
      ...createValidSiteConfig(),
      layout: {
        ...createValidSiteConfig().layout,
        useContentContainer: true,
        topNavigation: {
          showNavIn: 'secondaryToolbar',
          showNavIcons: true,
          textColorMode: 'muted',
          mobileNavMode: 'secondaryToolbar',
          mobileNavBreakpoint: 'tablet',
          navLinks: [
            { id: 'home', labelKey: 'nav.home', path: '/' },
            { id: 'partner', labelKey: 'nav.partner', path: 'https://partner.example', external: true, rel: 'nofollow' }
          ]
        },
        topToolbar: {
          brandPosition: 'cross-content-container',
          navPosition: 'content-container-right',
          sticky: false,
          useWordMarkLogo: true,
          useCompactLogoOnMobile: 'desktop',
          logoColorMode: 'monochrome',
          logoSheenOnLoad: 2,
          navLinksSheenOnLoad: true,
          showTitle: false,
          titleMobileMode: 'ellipsis',
          showLanguagePicker: false,
          collapseLanguagePickerOnMobile: true,
          showColorModePicker: false,
          collapseColorModePickerOnMobile: true,
          showMoreMenu: true
        },
        secondaryToolbar: {
          navPosition: 'toolbar-left',
          sticky: false
        },
        footer: {
          showFooter: true,
          showDivider: true,
          divider: {
            path: '/images/footer-divider.svg',
            width: 120,
            height: 18,
            layout: 'center-ornament',
            colorMode: 'original'
          },
          showLogo: true,
          useWordMarkLogo: true,
          logoColorMode: 'monochrome',
          textColorMode: 'muted',
          showCopyright: true,
          showLanguagePicker: true,
          links: [{ labelKey: 'nav.home', path: '/' }]
        }
      }
    });

    expect(parsed.layout?.topNavigation).toEqual({
      showNavIn: 'secondaryToolbar',
      showNavIcons: true,
      textColorMode: 'muted',
      mobileNavMode: 'secondaryToolbar',
      mobileNavBreakpoint: 'tablet',
      navLinks: [
        { id: 'home', labelKey: 'nav.home', path: '/' },
        { id: 'partner', labelKey: 'nav.partner', path: 'https://partner.example', external: true, rel: 'nofollow' }
      ]
    });
    expect(parsed.layout?.topToolbar?.navPosition).toBe('content-container-right');
    expect(parsed.layout?.topToolbar?.sticky).toBe(false);
    expect(parsed.layout?.topToolbar?.useCompactLogoOnMobile).toBe('desktop');
    expect(parsed.layout?.topToolbar?.logoColorMode).toBe('monochrome');
    expect(parsed.layout?.topToolbar?.logoSheenOnLoad).toBe(2);
    expect(parsed.layout?.topToolbar?.navLinksSheenOnLoad).toBe(true);
    expect(parsed.layout?.topToolbar?.showTitle).toBe(false);
    expect(parsed.layout?.topToolbar?.titleMobileMode).toBe('ellipsis');
    expect(parsed.layout?.topToolbar?.collapseLanguagePickerOnMobile).toBe(true);
    expect(parsed.layout?.topToolbar?.collapseColorModePickerOnMobile).toBe(true);
    expect(parsed.layout?.secondaryToolbar).toEqual({
      navPosition: 'toolbar-left',
      sticky: false
    });
    expect(parsed.layout?.footer?.divider).toEqual({
      path: '/images/footer-divider.svg',
      width: 120,
      height: 18,
      layout: 'center-ornament',
      colorMode: 'original'
    });
    expect(parsed.layout?.footer?.textColorMode).toBe('muted');

    const validBase = createValidSiteConfig();
    const baseTopToolbar = validBase.layout?.topToolbar;
    const baseSecondaryToolbar = validBase.layout?.secondaryToolbar;
    if (!baseTopToolbar || !baseSecondaryToolbar) {
      throw new Error('Expected default topToolbar and secondaryToolbar in test fixture');
    }

    const scrollUpSticky = validateSiteConfig({
      ...validBase,
      layout: {
        ...validBase.layout,
        useContentContainer: true,
        topToolbar: {
          ...baseTopToolbar,
          sticky: true,
          stickyOnMobile: 'scroll-up'
        },
        secondaryToolbar: {
          ...baseSecondaryToolbar,
          sticky: 'scroll-up',
          stickyOnMobile: false
        }
      }
    });
    expect(scrollUpSticky.layout?.topToolbar?.sticky).toBe(true);
    expect(scrollUpSticky.layout?.topToolbar?.stickyOnMobile).toBe('scroll-up');
    expect(scrollUpSticky.layout?.secondaryToolbar?.sticky).toBe('scroll-up');
    expect(scrollUpSticky.layout?.secondaryToolbar?.stickyOnMobile).toBe(false);

    expect(() =>
      validateSiteConfig({
        ...validBase,
        layout: {
          ...validBase.layout,
          useContentContainer: true,
          topToolbar: {
            ...baseTopToolbar,
            sticky: 'always' as 'scroll-up'
          }
        }
      })
    ).toThrow();

    expect(() =>
      validateSiteConfig({
        ...validBase,
        layout: {
          ...validBase.layout,
          useContentContainer: true,
          secondaryToolbar: {
            ...baseSecondaryToolbar,
            stickyOnMobile: 'always' as 'scroll-up'
          }
        }
      })
    ).toThrow();
  });

  it('rejects unsafe javascript:, data:, and protocol-relative URL schemes in nav, footer, and logo paths', () => {
    expect(() =>
      validateSiteConfig({
        ...createValidSiteConfig(),
        layout: {
          ...createValidSiteConfig().layout,
          useContentContainer: true,
          topNavigation: {
            showNavIn: 'topToolbar',
            showNavIcons: false,
            textColorMode: 'default',
            navLinks: [{ id: 'bad', labelKey: 'nav.home', path: 'javascript:alert(1)', external: true }]
          }
        }
      })
    ).toThrow(/path/);

    expect(() =>
      validateSiteConfig({
        ...createValidSiteConfig(),
        layout: {
          ...createValidSiteConfig().layout,
          useContentContainer: true,
          footer: {
            showFooter: true,
            showDivider: true,
            showLogo: false,
            useWordMarkLogo: true,
            logoColorMode: 'original',
            showCopyright: true,
            showLanguagePicker: true,
            links: [{ labelKey: 'nav.home', path: '//evil.example/phish' }]
          }
        }
      })
    ).toThrow(/path/);

    expect(() =>
      validateSiteConfig({
        ...createValidSiteConfig(),
        layout: {
          ...createValidSiteConfig().layout,
          useContentContainer: true,
          footer: {
            showFooter: true,
            showDivider: true,
            showLogo: false,
            useWordMarkLogo: true,
            logoColorMode: 'original',
            showCopyright: true,
            showLanguagePicker: true,
            links: [{ labelKey: 'nav.home', path: '/\\evil.example/phish' }]
          }
        }
      })
    ).toThrow(/path/);

    expect(() =>
      validateSiteConfig({
        ...createValidSiteConfig(),
        layout: {
          ...createValidSiteConfig().layout,
          useContentContainer: true,
          logo: { path: 'data:image/svg+xml,<svg/>', altKey: 'site.logoAlt', width: 32, height: 32 }
        }
      })
    ).toThrow(/path/);

    expect(() =>
      validateSiteConfig({
        ...createValidSiteConfig(),
        layout: {
          ...createValidSiteConfig().layout,
          useContentContainer: true,
          footer: {
            showFooter: true,
            showDivider: true,
            divider: { path: 'javascript:alert(1)', width: 120, height: 18 },
            showLogo: false,
            useWordMarkLogo: true,
            logoColorMode: 'original',
            showCopyright: true,
            showLanguagePicker: true,
            links: []
          }
        }
      })
    ).toThrow(/path/);
  });

  it('overrides SITE_CONFIG siteUrl and allowSearchIndexing from SSR REQUEST_CONTEXT via provideServerSiteConfig()', () => {
    const config = createValidSiteConfig();

    TestBed.configureTestingModule({
      providers: [
        provideServerSiteConfig(config),
        {
          provide: REQUEST_CONTEXT,
          useValue: {
            siteUrl: 'https://staging.example.test///',
            allowSearchIndexing: false
          }
        }
      ]
    });

    const injected = TestBed.inject(SITE_CONFIG);
    expect(injected.siteUrl).toBe('https://staging.example.test');
    expect(injected.allowSearchIndexing).toBe(false);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideServerSiteConfig(config)]
    });

    const fallback = TestBed.inject(SITE_CONFIG);
    expect(fallback.siteUrl).toBe(config.siteUrl);
    expect(fallback.allowSearchIndexing).toBe(config.allowSearchIndexing);
  });

  it('validates optional footer.linkGroups and footer.linksLayout', () => {
    const validGrouped = validateSiteConfig({
      ...createValidSiteConfig(),
      layout: {
        useContentContainer: true,
        footer: {
          showFooter: true,
          showDivider: true,
          showLogo: false,
          useWordMarkLogo: true,
          logoColorMode: 'original',
          showCopyright: true,
          showLanguagePicker: true,
          linksLayout: 'columns',
          linkGroups: [
            {
              id: 'company',
              titleKey: 'nav.footerGroupCompany',
              links: [{ labelKey: 'nav.about', path: '/about' }]
            },
            {
              id: 'legal',
              links: [
                { labelKey: 'nav.footerPrivacy', path: 'https://legal.example.test/privacy', external: true },
                { labelKey: 'nav.footerCookiePreferences', path: '?open-dialog=settings&dialog-section=cookies' }
              ]
            }
          ]
        }
      }
    });

    expect(validGrouped.layout?.footer?.linksLayout).toBe('columns');
    expect(validGrouped.layout?.footer?.linkGroups?.length).toBe(2);
    expect(validGrouped.layout?.footer?.links).toEqual([]);

    expect(() =>
      validateSiteConfig({
        ...createValidSiteConfig(),
        layout: {
          useContentContainer: true,
          footer: {
            showFooter: true,
            showDivider: true,
            showLogo: false,
            useWordMarkLogo: true,
            logoColorMode: 'original',
            showCopyright: true,
            showLanguagePicker: true,
            linksLayout: 'grid' as 'inline',
            linkGroups: []
          }
        }
      })
    ).toThrow();

    expect(() =>
      validateSiteConfig({
        ...createValidSiteConfig(),
        layout: {
          useContentContainer: true,
          footer: {
            showFooter: true,
            showDivider: true,
            showLogo: false,
            useWordMarkLogo: true,
            logoColorMode: 'original',
            showCopyright: true,
            showLanguagePicker: true,
            linkGroups: [
              {
                links: [{ labelKey: 'nav.bad', path: 'javascript:alert(1)' }]
              }
            ]
          }
        }
      })
    ).toThrow(/path/);
  });

  it('validates optional cookieConsent.repromptDeclinedAfterDays as a positive integer or null', () => {
    const withDays = validateSiteConfig({
      ...createValidSiteConfig(),
      cookieConsent: {
        enabled: true,
        showDecline: false,
        repromptDeclinedAfterDays: 30,
        position: 'right',
        useInverseColorMode: true
      }
    });
    expect(withDays.cookieConsent?.repromptDeclinedAfterDays).toBe(30);

    const withNull = validateSiteConfig({
      ...createValidSiteConfig(),
      cookieConsent: {
        enabled: true,
        showDecline: false,
        repromptDeclinedAfterDays: null,
        position: 'right',
        useInverseColorMode: true
      }
    });
    expect(withNull.cookieConsent?.repromptDeclinedAfterDays).toBeNull();

    expect(() =>
      validateSiteConfig({
        ...createValidSiteConfig(),
        cookieConsent: {
          enabled: true,
          showDecline: false,
          repromptDeclinedAfterDays: 0,
          position: 'right',
          useInverseColorMode: true
        }
      })
    ).toThrow();

    expect(() =>
      validateSiteConfig({
        ...createValidSiteConfig(),
        cookieConsent: {
          enabled: true,
          showDecline: false,
          repromptDeclinedAfterDays: 14.5,
          position: 'right',
          useInverseColorMode: true
        }
      })
    ).toThrow();
  });
});
