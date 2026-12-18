import type { TopbarConfig } from '@core/tokens/topbar-config.token';

export const TOPBAR_CONFIG_VALUE: TopbarConfig = {
  brandPosition: 'toolbar-left',
  showSiteTitle: true,
  siteTitleMobileMode: 'marquee',
  showMainNav: true,
  mainNavItems: [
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
  mainNavPosition: 'content-container-right',
  showMainNavIcons: false,
  showLanguagePicker: false,
  showColorModePicker: false,
  showTextSizePicker: false,
  moreMenuItems: [
    {
      type: 'dialog',
      id: 'site-settings',
      icon: 'settings',
      dialog: 'settings'
    }
  ]
};
