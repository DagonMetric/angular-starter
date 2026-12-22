import { TestBed } from '@angular/core/testing';

import { SITE_CONFIG, type SiteConfig, provideSiteConfig, validateSiteConfig } from './site-config.token';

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
    topToolbar: {
      useWordMarkLogo: false,
      logoPosition: 'beside-content-container',
      titlePosition: 'beside-content-container',
      titleMobileMode: 'marquee',
      showMainNav: true,
      mainNavPosition: 'content-container-left',
      showMainNavIcons: false,
      showLanguagePicker: false,
      showColorModePicker: false,
      showTextSizePicker: false,
      showMoreMenu: true
    },
    footer: {
      showFooter: true,
      showLogo: false,
      useWordMarkLogo: false,
      logoColorMode: 'original',
      showCopyright: true,
      showCookieSettingsLink: false,
      showAppVersion: false,
      linksPosition: 'right',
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
  defaultTextSize: 'default',
  mainNavLinks: [
    {
      id: 'home',
      labelKey: 'nav.home',
      path: '/',
      icon: 'home',
      exact: true
    }
  ]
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

  it('validates optional allowSearchIndexing boolean flag', () => {
    const blockedConfig = validateSiteConfig({
      ...createValidSiteConfig(),
      allowSearchIndexing: false
    });

    expect(blockedConfig.allowSearchIndexing).toBe(false);
  });
});
