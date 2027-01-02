import type { AppCoreConfig } from '@core/tokens/app-core-config.token';

import { environment } from '../../environments/environment';

export const APP_CORE_CONFIG_VALUE: AppCoreConfig = {
  appId: 'angular-starter.dagonmetric.dev',
  siteUrl: environment.siteUrl,
  siteTerm: 'website',
  siteTermLabel: {
    websiteNameKey: 'site.term.website',
    appNameKey: 'site.term.app'
  },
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
  layout: {
    useContentContainer: true,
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
    topNavigation: {
      showNavIn: 'secondaryToolbar',
      showNavIcons: false,
      textColorMode: 'muted',
      navLinks: [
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
    },
    topToolbar: {
      brandPosition: 'cross-content-container',
      navPosition: 'content-container-left',
      sticky: 'scroll-up',
      stickyOnMobile: 'scroll-up',
      useWordMarkLogo: true,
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
      showLogo: true,
      useWordMarkLogo: true,
      logoColorMode: 'monochrome',
      textColorMode: 'muted',
      showCopyright: false,
      showLanguagePicker: true,
      links: [
        {
          labelKey: 'nav.footerAbout',
          path: 'https://www.dagonmetric.com/about',
          external: true
        },
        {
          labelKey: 'nav.footerPrivacy',
          path: 'https://legal.dagonmetric.com/privacy',
          external: true
        },
        {
          labelKey: 'nav.footerTerms',
          path: 'https://legal.dagonmetric.com/terms',
          external: true
        },
        {
          labelKey: 'nav.footerCookiePreferences',
          path: '?open-dialog=settings&dialog-section=cookies'
        }
      ]
    }
  },
  cookieConsent: {
    enabled: true,
    showDecline: false,
    learnMorePath: 'https://legal.dagonmetric.com/privacy',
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
      intlLocale: 'my-MM-u-nu-mymr'
    }
  ],
  defaultColorMode: 'system',
  defaultTextSize: 'default'
};
