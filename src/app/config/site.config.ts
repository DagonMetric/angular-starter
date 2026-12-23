import type { SiteConfig } from '@core/tokens/site-config.token';

import { environment } from '../../environments/environment';

export const SITE_CONFIG_VALUE: SiteConfig = {
  appId: 'angular-starter.dagonmetric.dev',
  siteUrl: environment.siteUrl,
  storagePrefix: 'app:',
  titleKey: 'site.title',
  titleSeparator: '|',
  descriptionKey: 'site.description',
  organizationNameKey: 'site.organizationName',
  organizationType: 'Organization',
  organizationLogoPath: '/images/logo-512.png',
  useDefaultOpenGraphFallback: true,
  ogImagePath: '/images/og-image-wide.jpg',
  ogImageWidth: 1200,
  ogImageHeight: 630,
  allowSearchIndexing: environment.allowSearchIndexing,
  pwa: false,
  themeColors: {
    light: '#005cbb',
    dark: '#101418',
    background: '#ffffff'
  },
  layout: {
    useContentContainer: true,
    showMainNavIn: 'topToolbar',
    mainNavPosition: 'content-container-left',
    showMainNavIcons: false,
    logo: {
      path: '/images/logo-32h.svg',
      altKey: 'site.logoAlt',
      width: 26,
      height: 32
    },
    wordMarkLogo: {
      path: '/images/wordmark-logo-22h.svg',
      altKey: 'site.logoAlt',
      width: 128,
      height: 22
    },
    topToolbar: {
      brandPosition: 'cross-content-container',
      showLogo: true,
      useWordMarkLogo: true,
      useCompactLogoOnMobile: false,
      showTitle: true,
      titleMobileMode: 'marquee',
      showLanguagePicker: false,
      showColorModePicker: false,
      showTextSizePicker: false,
      showMoreMenu: true
    },
    secondaryToolbar: {
      sticky: true
    },
    footer: {
      showFooter: true,
      showLogo: true,
      useWordMarkLogo: true,
      logoColorMode: 'monochrome',
      showCopyright: true,
      showCookieSettingsLink: false,
      showAppVersion: false,
      linksPosition: 'right',
      links: [
        {
          labelKey: 'nav.home',
          path: '/'
        },
        {
          labelKey: 'nav.about',
          path: '/about'
        },
        {
          labelKey: 'nav.privacy',
          path: '/privacy'
        },
        {
          labelKey: 'nav.terms',
          path: '/terms'
        }
      ]
    }
  },
  cookieConsent: {
    enabled: true,
    showDecline: true,
    learnMorePath: '/privacy',
    position: 'right',
    useInverseColorMode: true
  },
  defaultLanguage: 'en',
  supportedLanguages: [
    {
      code: 'en',
      nativeLabel: 'English',
      englishLabel: 'English',
      dir: 'ltr',
      intlLocale: 'en-US'
    },
    {
      code: 'my',
      nativeLabel: 'မြန်မာ',
      englishLabel: 'Myanmar',
      dir: 'ltr',
      intlLocale: 'my-MM'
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
    },
    {
      id: 'about',
      labelKey: 'nav.about',
      path: '/about',
      icon: 'info'
    }
  ]
};
