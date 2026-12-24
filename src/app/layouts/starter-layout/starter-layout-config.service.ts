import { Service, computed, inject, signal } from '@angular/core';

import {
  DEFAULT_FOOTER_CONFIG,
  DEFAULT_LAYOUT_NAV_CONFIG,
  DEFAULT_SECONDARY_TOOLBAR_CONFIG,
  DEFAULT_TOP_TOOLBAR_CONFIG,
  type FooterLinksPosition,
  type FooterLogoColorMode,
  type LogoColorMode,
  type MainNavLocation,
  type MainNavPosition,
  SITE_CONFIG,
  type TopToolbarBrandPosition,
  type TopToolbarTextColorMode,
  type TopToolbarTitleMobileMode
} from '@core/tokens/site-config.token';

export interface StarterLayoutOverrides {
  readonly useContentContainer?: boolean;
  readonly showMainNavIn?: MainNavLocation;
  readonly mainNavPosition?: MainNavPosition;
  readonly showMainNavIcons?: boolean;
  readonly brandPosition?: TopToolbarBrandPosition;
  readonly showLogo?: boolean;
  readonly useWordMarkLogo?: boolean;
  readonly useCompactLogoOnMobile?: boolean;
  readonly logoColorMode?: LogoColorMode;
  readonly textColorMode?: TopToolbarTextColorMode;
  readonly showTitle?: boolean;
  readonly titleMobileMode?: TopToolbarTitleMobileMode;
  readonly showLanguagePicker?: boolean;
  readonly showColorModePicker?: boolean;
  readonly showTextSizePicker?: boolean;
  readonly showMoreMenu?: boolean;
  readonly secondaryToolbarSticky?: boolean;
  readonly showFooter?: boolean;
  readonly showFooterLogo?: boolean;
  readonly footerUseWordMarkLogo?: boolean;
  readonly footerLogoColorMode?: FooterLogoColorMode;
  readonly showCopyright?: boolean;
  readonly showFooterLanguagePicker?: boolean;
  readonly footerLinksPosition?: FooterLinksPosition;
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
    showMainNavIn: this.siteConfig.layout?.showMainNavIn ?? DEFAULT_LAYOUT_NAV_CONFIG.showMainNavIn,
    mainNavPosition: this.siteConfig.layout?.mainNavPosition ?? DEFAULT_LAYOUT_NAV_CONFIG.mainNavPosition,
    showMainNavIcons: this.siteConfig.layout?.showMainNavIcons ?? DEFAULT_LAYOUT_NAV_CONFIG.showMainNavIcons,
    brandPosition: this.siteConfig.layout?.topToolbar?.brandPosition ?? DEFAULT_TOP_TOOLBAR_CONFIG.brandPosition,
    showLogo: this.siteConfig.layout?.topToolbar?.showLogo ?? DEFAULT_TOP_TOOLBAR_CONFIG.showLogo,
    useWordMarkLogo: this.siteConfig.layout?.topToolbar?.useWordMarkLogo ?? DEFAULT_TOP_TOOLBAR_CONFIG.useWordMarkLogo,
    useCompactLogoOnMobile:
      this.siteConfig.layout?.topToolbar?.useCompactLogoOnMobile ?? DEFAULT_TOP_TOOLBAR_CONFIG.useCompactLogoOnMobile,
    logoColorMode: this.siteConfig.layout?.topToolbar?.logoColorMode ?? DEFAULT_TOP_TOOLBAR_CONFIG.logoColorMode,
    textColorMode: this.siteConfig.layout?.topToolbar?.textColorMode ?? DEFAULT_TOP_TOOLBAR_CONFIG.textColorMode,
    showTitle: this.siteConfig.layout?.topToolbar?.showTitle ?? DEFAULT_TOP_TOOLBAR_CONFIG.showTitle,
    titleMobileMode: this.siteConfig.layout?.topToolbar?.titleMobileMode ?? DEFAULT_TOP_TOOLBAR_CONFIG.titleMobileMode,
    showLanguagePicker:
      this.siteConfig.layout?.topToolbar?.showLanguagePicker ?? DEFAULT_TOP_TOOLBAR_CONFIG.showLanguagePicker,
    showColorModePicker:
      this.siteConfig.layout?.topToolbar?.showColorModePicker ?? DEFAULT_TOP_TOOLBAR_CONFIG.showColorModePicker,
    showTextSizePicker:
      this.siteConfig.layout?.topToolbar?.showTextSizePicker ?? DEFAULT_TOP_TOOLBAR_CONFIG.showTextSizePicker,
    showMoreMenu: this.siteConfig.layout?.topToolbar?.showMoreMenu ?? DEFAULT_TOP_TOOLBAR_CONFIG.showMoreMenu,
    secondaryToolbarSticky: this.siteConfig.layout?.secondaryToolbar?.sticky ?? DEFAULT_SECONDARY_TOOLBAR_CONFIG.sticky,
    showFooter: this.siteConfig.layout?.footer?.showFooter ?? DEFAULT_FOOTER_CONFIG.showFooter,
    showFooterLogo: this.siteConfig.layout?.footer?.showLogo ?? DEFAULT_FOOTER_CONFIG.showLogo,
    footerUseWordMarkLogo: this.siteConfig.layout?.footer?.useWordMarkLogo ?? DEFAULT_FOOTER_CONFIG.useWordMarkLogo,
    footerLogoColorMode: this.siteConfig.layout?.footer?.logoColorMode ?? DEFAULT_FOOTER_CONFIG.logoColorMode,
    showCopyright: this.siteConfig.layout?.footer?.showCopyright ?? DEFAULT_FOOTER_CONFIG.showCopyright,
    showFooterLanguagePicker:
      this.siteConfig.layout?.footer?.showLanguagePicker ?? DEFAULT_FOOTER_CONFIG.showLanguagePicker,
    footerLinksPosition: this.siteConfig.layout?.footer?.linksPosition ?? DEFAULT_FOOTER_CONFIG.linksPosition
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
