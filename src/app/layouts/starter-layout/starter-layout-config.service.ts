import { Service, computed, inject, signal } from '@angular/core';

import {
  DEFAULT_FOOTER_CONFIG,
  DEFAULT_SECONDARY_TOOLBAR_CONFIG,
  DEFAULT_TOP_NAVIGATION_CONFIG,
  DEFAULT_TOP_TOOLBAR_CONFIG,
  type FooterLinksLayout,
  type FooterLogoColorMode,
  type FooterTextColorMode,
  type LogoColorMode,
  SITE_CONFIG,
  type SecondaryToolbarNavPosition,
  type ToolbarStickyMode,
  type TopNavLocation,
  type TopNavMobileBreakpoint,
  type TopNavMobileMode,
  type TopNavigationTextColorMode,
  type TopToolbarBrandPosition,
  type TopToolbarCompactLogoBreakpoint,
  type TopToolbarLogoSheenCount,
  type TopToolbarNavPosition,
  type TopToolbarTitleMobileMode
} from '@core/tokens/site-config.token';

export interface StarterLayoutOverrides {
  readonly useContentContainer?: boolean;
  readonly showNavIn?: TopNavLocation;
  readonly showNavIcons?: boolean;
  readonly textColorMode?: TopNavigationTextColorMode;
  readonly mobileNavMode?: TopNavMobileMode;
  readonly mobileNavBreakpoint?: TopNavMobileBreakpoint;
  readonly brandPosition?: TopToolbarBrandPosition;
  readonly topToolbarNavPosition?: TopToolbarNavPosition;
  readonly topToolbarSticky?: ToolbarStickyMode;
  readonly topToolbarStickyOnMobile?: ToolbarStickyMode | null;
  readonly useWordMarkLogo?: boolean;
  readonly useCompactLogoOnMobile?: TopToolbarCompactLogoBreakpoint;
  readonly logoColorMode?: LogoColorMode;
  readonly logoSheenOnLoad?: TopToolbarLogoSheenCount;
  readonly navLinksSheenOnLoad?: boolean;
  readonly showTitle?: boolean;
  readonly titleMobileMode?: TopToolbarTitleMobileMode;
  readonly showLanguagePicker?: boolean;
  readonly collapseLanguagePickerOnMobile?: boolean;
  readonly showColorModePicker?: boolean;
  readonly collapseColorModePickerOnMobile?: boolean;
  readonly showMoreMenu?: boolean;
  readonly secondaryToolbarNavPosition?: SecondaryToolbarNavPosition;
  readonly secondaryToolbarSticky?: ToolbarStickyMode;
  readonly secondaryToolbarStickyOnMobile?: ToolbarStickyMode | null;
  readonly showFooter?: boolean;
  readonly showFooterDivider?: boolean;
  readonly showFooterLogo?: boolean;
  readonly footerUseWordMarkLogo?: boolean;
  readonly footerLogoColorMode?: FooterLogoColorMode;
  readonly footerTextColorMode?: FooterTextColorMode;
  readonly showCopyright?: boolean;
  readonly showFooterLanguagePicker?: boolean;
  readonly footerLinksLayout?: FooterLinksLayout;
}

export type ResolvedStarterLayoutSettings = Required<StarterLayoutOverrides>;

@Service()
export class StarterLayoutConfigService {
  private readonly siteConfig = inject(SITE_CONFIG);
  private readonly overridesSignal = signal<StarterLayoutOverrides>({});

  readonly overrides = this.overridesSignal.asReadonly();
  readonly hasOverrides = computed(() => Object.keys(this.overridesSignal()).length > 0);

  readonly defaults: ResolvedStarterLayoutSettings = {
    useContentContainer: this.siteConfig.layout?.useContentContainer ?? true,
    showNavIn: this.siteConfig.layout?.topNavigation?.showNavIn ?? DEFAULT_TOP_NAVIGATION_CONFIG.showNavIn,
    showNavIcons: this.siteConfig.layout?.topNavigation?.showNavIcons ?? DEFAULT_TOP_NAVIGATION_CONFIG.showNavIcons,
    textColorMode: this.siteConfig.layout?.topNavigation?.textColorMode ?? DEFAULT_TOP_NAVIGATION_CONFIG.textColorMode,
    mobileNavMode: this.siteConfig.layout?.topNavigation?.mobileNavMode ?? DEFAULT_TOP_NAVIGATION_CONFIG.mobileNavMode,
    mobileNavBreakpoint:
      this.siteConfig.layout?.topNavigation?.mobileNavBreakpoint ?? DEFAULT_TOP_NAVIGATION_CONFIG.mobileNavBreakpoint,
    brandPosition: this.siteConfig.layout?.topToolbar?.brandPosition ?? DEFAULT_TOP_TOOLBAR_CONFIG.brandPosition,
    topToolbarNavPosition: this.siteConfig.layout?.topToolbar?.navPosition ?? DEFAULT_TOP_TOOLBAR_CONFIG.navPosition,
    topToolbarSticky: this.siteConfig.layout?.topToolbar?.sticky ?? DEFAULT_TOP_TOOLBAR_CONFIG.sticky,
    topToolbarStickyOnMobile: this.siteConfig.layout?.topToolbar?.stickyOnMobile ?? null,
    useWordMarkLogo: this.siteConfig.layout?.topToolbar?.useWordMarkLogo ?? DEFAULT_TOP_TOOLBAR_CONFIG.useWordMarkLogo,
    useCompactLogoOnMobile:
      this.siteConfig.layout?.topToolbar?.useCompactLogoOnMobile ?? DEFAULT_TOP_TOOLBAR_CONFIG.useCompactLogoOnMobile,
    logoColorMode: this.siteConfig.layout?.topToolbar?.logoColorMode ?? DEFAULT_TOP_TOOLBAR_CONFIG.logoColorMode,
    logoSheenOnLoad: this.siteConfig.layout?.topToolbar?.logoSheenOnLoad ?? DEFAULT_TOP_TOOLBAR_CONFIG.logoSheenOnLoad,
    navLinksSheenOnLoad:
      this.siteConfig.layout?.topToolbar?.navLinksSheenOnLoad ?? DEFAULT_TOP_TOOLBAR_CONFIG.navLinksSheenOnLoad,
    showTitle: this.siteConfig.layout?.topToolbar?.showTitle ?? DEFAULT_TOP_TOOLBAR_CONFIG.showTitle,
    titleMobileMode: this.siteConfig.layout?.topToolbar?.titleMobileMode ?? DEFAULT_TOP_TOOLBAR_CONFIG.titleMobileMode,
    showLanguagePicker:
      this.siteConfig.layout?.topToolbar?.showLanguagePicker ?? DEFAULT_TOP_TOOLBAR_CONFIG.showLanguagePicker,
    collapseLanguagePickerOnMobile:
      this.siteConfig.layout?.topToolbar?.collapseLanguagePickerOnMobile ??
      DEFAULT_TOP_TOOLBAR_CONFIG.collapseLanguagePickerOnMobile,
    showColorModePicker:
      this.siteConfig.layout?.topToolbar?.showColorModePicker ?? DEFAULT_TOP_TOOLBAR_CONFIG.showColorModePicker,
    collapseColorModePickerOnMobile:
      this.siteConfig.layout?.topToolbar?.collapseColorModePickerOnMobile ??
      DEFAULT_TOP_TOOLBAR_CONFIG.collapseColorModePickerOnMobile,
    showMoreMenu: this.siteConfig.layout?.topToolbar?.showMoreMenu ?? DEFAULT_TOP_TOOLBAR_CONFIG.showMoreMenu,
    secondaryToolbarNavPosition:
      this.siteConfig.layout?.secondaryToolbar?.navPosition ?? DEFAULT_SECONDARY_TOOLBAR_CONFIG.navPosition,
    secondaryToolbarSticky: this.siteConfig.layout?.secondaryToolbar?.sticky ?? DEFAULT_SECONDARY_TOOLBAR_CONFIG.sticky,
    secondaryToolbarStickyOnMobile: this.siteConfig.layout?.secondaryToolbar?.stickyOnMobile ?? null,
    showFooter: this.siteConfig.layout?.footer?.showFooter ?? DEFAULT_FOOTER_CONFIG.showFooter,
    showFooterDivider: this.siteConfig.layout?.footer?.showDivider ?? DEFAULT_FOOTER_CONFIG.showDivider,
    showFooterLogo: this.siteConfig.layout?.footer?.showLogo ?? DEFAULT_FOOTER_CONFIG.showLogo,
    footerUseWordMarkLogo: this.siteConfig.layout?.footer?.useWordMarkLogo ?? DEFAULT_FOOTER_CONFIG.useWordMarkLogo,
    footerLogoColorMode: this.siteConfig.layout?.footer?.logoColorMode ?? DEFAULT_FOOTER_CONFIG.logoColorMode,
    footerTextColorMode:
      this.siteConfig.layout?.footer?.textColorMode ?? DEFAULT_FOOTER_CONFIG.textColorMode ?? 'default',
    showCopyright: this.siteConfig.layout?.footer?.showCopyright ?? DEFAULT_FOOTER_CONFIG.showCopyright,
    showFooterLanguagePicker:
      this.siteConfig.layout?.footer?.showLanguagePicker ?? DEFAULT_FOOTER_CONFIG.showLanguagePicker,
    footerLinksLayout: this.siteConfig.layout?.footer?.linksLayout ?? DEFAULT_FOOTER_CONFIG.linksLayout ?? 'inline'
  };

  readonly effective = computed<ResolvedStarterLayoutSettings>(() => ({
    ...this.defaults,
    ...this.overridesSignal()
  }));

  patch(partial: StarterLayoutOverrides): void {
    this.overridesSignal.update((current) => ({ ...current, ...partial }));
  }

  reset(): void {
    this.overridesSignal.set({});
  }
}
