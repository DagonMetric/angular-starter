import { Service, computed, inject, signal } from '@angular/core';

import {
  APP_CORE_CONFIG,
  DEFAULT_FOOTER_CONFIG,
  DEFAULT_SECONDARY_TOOLBAR_CONFIG,
  DEFAULT_TOP_NAVIGATION_CONFIG,
  DEFAULT_TOP_TOOLBAR_CONFIG,
  type FooterLinksLayout,
  type FooterLogoColorMode,
  type FooterTextColorMode,
  type LogoColorMode,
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
} from '@core/tokens/app-core-config.token';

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
  private readonly appCoreConfig = inject(APP_CORE_CONFIG);
  private readonly overridesSignal = signal<StarterLayoutOverrides>({});

  readonly overrides = this.overridesSignal.asReadonly();
  readonly hasOverrides = computed(() => Object.keys(this.overridesSignal()).length > 0);

  readonly defaults: ResolvedStarterLayoutSettings = {
    useContentContainer: this.appCoreConfig.layout?.useContentContainer ?? true,
    showNavIn: this.appCoreConfig.layout?.topNavigation?.showNavIn ?? DEFAULT_TOP_NAVIGATION_CONFIG.showNavIn,
    showNavIcons: this.appCoreConfig.layout?.topNavigation?.showNavIcons ?? DEFAULT_TOP_NAVIGATION_CONFIG.showNavIcons,
    textColorMode:
      this.appCoreConfig.layout?.topNavigation?.textColorMode ?? DEFAULT_TOP_NAVIGATION_CONFIG.textColorMode,
    mobileNavMode:
      this.appCoreConfig.layout?.topNavigation?.mobileNavMode ?? DEFAULT_TOP_NAVIGATION_CONFIG.mobileNavMode,
    mobileNavBreakpoint:
      this.appCoreConfig.layout?.topNavigation?.mobileNavBreakpoint ??
      DEFAULT_TOP_NAVIGATION_CONFIG.mobileNavBreakpoint,
    brandPosition: this.appCoreConfig.layout?.topToolbar?.brandPosition ?? DEFAULT_TOP_TOOLBAR_CONFIG.brandPosition,
    topToolbarNavPosition: this.appCoreConfig.layout?.topToolbar?.navPosition ?? DEFAULT_TOP_TOOLBAR_CONFIG.navPosition,
    topToolbarSticky: this.appCoreConfig.layout?.topToolbar?.sticky ?? DEFAULT_TOP_TOOLBAR_CONFIG.sticky,
    topToolbarStickyOnMobile: this.appCoreConfig.layout?.topToolbar?.stickyOnMobile ?? null,
    useWordMarkLogo:
      this.appCoreConfig.layout?.topToolbar?.useWordMarkLogo ?? DEFAULT_TOP_TOOLBAR_CONFIG.useWordMarkLogo,
    useCompactLogoOnMobile:
      this.appCoreConfig.layout?.topToolbar?.useCompactLogoOnMobile ??
      DEFAULT_TOP_TOOLBAR_CONFIG.useCompactLogoOnMobile,
    logoColorMode: this.appCoreConfig.layout?.topToolbar?.logoColorMode ?? DEFAULT_TOP_TOOLBAR_CONFIG.logoColorMode,
    logoSheenOnLoad:
      this.appCoreConfig.layout?.topToolbar?.logoSheenOnLoad ?? DEFAULT_TOP_TOOLBAR_CONFIG.logoSheenOnLoad,
    navLinksSheenOnLoad:
      this.appCoreConfig.layout?.topToolbar?.navLinksSheenOnLoad ?? DEFAULT_TOP_TOOLBAR_CONFIG.navLinksSheenOnLoad,
    showTitle: this.appCoreConfig.layout?.topToolbar?.showTitle ?? DEFAULT_TOP_TOOLBAR_CONFIG.showTitle,
    titleMobileMode:
      this.appCoreConfig.layout?.topToolbar?.titleMobileMode ?? DEFAULT_TOP_TOOLBAR_CONFIG.titleMobileMode,
    showLanguagePicker:
      this.appCoreConfig.layout?.topToolbar?.showLanguagePicker ?? DEFAULT_TOP_TOOLBAR_CONFIG.showLanguagePicker,
    collapseLanguagePickerOnMobile:
      this.appCoreConfig.layout?.topToolbar?.collapseLanguagePickerOnMobile ??
      DEFAULT_TOP_TOOLBAR_CONFIG.collapseLanguagePickerOnMobile,
    showColorModePicker:
      this.appCoreConfig.layout?.topToolbar?.showColorModePicker ?? DEFAULT_TOP_TOOLBAR_CONFIG.showColorModePicker,
    collapseColorModePickerOnMobile:
      this.appCoreConfig.layout?.topToolbar?.collapseColorModePickerOnMobile ??
      DEFAULT_TOP_TOOLBAR_CONFIG.collapseColorModePickerOnMobile,
    showMoreMenu: this.appCoreConfig.layout?.topToolbar?.showMoreMenu ?? DEFAULT_TOP_TOOLBAR_CONFIG.showMoreMenu,
    secondaryToolbarNavPosition:
      this.appCoreConfig.layout?.secondaryToolbar?.navPosition ?? DEFAULT_SECONDARY_TOOLBAR_CONFIG.navPosition,
    secondaryToolbarSticky:
      this.appCoreConfig.layout?.secondaryToolbar?.sticky ?? DEFAULT_SECONDARY_TOOLBAR_CONFIG.sticky,
    secondaryToolbarStickyOnMobile: this.appCoreConfig.layout?.secondaryToolbar?.stickyOnMobile ?? null,
    showFooter: this.appCoreConfig.layout?.footer?.showFooter ?? DEFAULT_FOOTER_CONFIG.showFooter,
    showFooterDivider: this.appCoreConfig.layout?.footer?.showDivider ?? DEFAULT_FOOTER_CONFIG.showDivider,
    showFooterLogo: this.appCoreConfig.layout?.footer?.showLogo ?? DEFAULT_FOOTER_CONFIG.showLogo,
    footerUseWordMarkLogo: this.appCoreConfig.layout?.footer?.useWordMarkLogo ?? DEFAULT_FOOTER_CONFIG.useWordMarkLogo,
    footerLogoColorMode: this.appCoreConfig.layout?.footer?.logoColorMode ?? DEFAULT_FOOTER_CONFIG.logoColorMode,
    footerTextColorMode:
      this.appCoreConfig.layout?.footer?.textColorMode ?? DEFAULT_FOOTER_CONFIG.textColorMode ?? 'default',
    showCopyright: this.appCoreConfig.layout?.footer?.showCopyright ?? DEFAULT_FOOTER_CONFIG.showCopyright,
    showFooterLanguagePicker:
      this.appCoreConfig.layout?.footer?.showLanguagePicker ?? DEFAULT_FOOTER_CONFIG.showLanguagePicker,
    footerLinksLayout: this.appCoreConfig.layout?.footer?.linksLayout ?? DEFAULT_FOOTER_CONFIG.linksLayout ?? 'inline'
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
