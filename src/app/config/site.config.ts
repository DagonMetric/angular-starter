import type { SiteConfig } from '@core/tokens/site-config.token';

export const SITE_CONFIG_VALUE: SiteConfig = {
  siteUrl: 'https://angular-starter.dagonmetric.dev',
  storagePrefix: 'app:',
  layout: 'topbar-1',
  brand: {
    nameKey: 'brand.name',
    organizationName: 'DagonMetric',
    logoPath: '/icons/favicon.svg',
    logoAltKey: 'brand.logoAlt',
    logoWidth: 32,
    logoHeight: 32
  },
  seo: {
    titleKey: 'seo.defaultTitle',
    descriptionKey: 'seo.defaultDescription'
  },
  labels: {
    surfaceKey: 'labels.site',
    surfaceLongKey: 'labels.website',
    settingsTitleKey: 'labels.siteSettings'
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
  navigation: [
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
  ],
  footerLinks: [
    {
      labelKey: 'nav.home',
      path: '/'
    },
    {
      labelKey: 'nav.about',
      path: '/about'
    }
  ]
};
