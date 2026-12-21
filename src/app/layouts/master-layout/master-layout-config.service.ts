import { Service, computed, inject, signal } from '@angular/core';

import {
  DEFAULT_FOOTER_CONFIG,
  DEFAULT_TOP_TOOLBAR_CONFIG,
  type FooterLinksPosition,
  type FooterLogoColorMode,
  SITE_CONFIG,
  type TopToolbarItemPosition,
  type TopToolbarNavPosition,
  type TopToolbarTitleMobileMode,
  type TopToolbarTitlePosition
} from '@core/tokens/site-config.token';

export interface MasterLayoutOverrides {
  readonly useContentContainer?: boolean;
  readonly useWordMarkLogo?: boolean;
  readonly logoPosition?: TopToolbarItemPosition;
  readonly titlePosition?: TopToolbarTitlePosition;
  readonly titleMobileMode?: TopToolbarTitleMobileMode;
  readonly showMainNav?: boolean;
  readonly mainNavPosition?: TopToolbarNavPosition;
  readonly showMainNavIcons?: boolean;
  readonly showLanguagePicker?: boolean;
  readonly showColorModePicker?: boolean;
  readonly showTextSizePicker?: boolean;
  readonly showMoreMenu?: boolean;
  readonly showFooter?: boolean;
  readonly showFooterLogo?: boolean;
  readonly footerUseWordMarkLogo?: boolean;
  readonly footerLogoColorMode?: FooterLogoColorMode;
  readonly showCopyright?: boolean;
  readonly showCookieSettingsLink?: boolean;
  readonly showAppVersion?: boolean;
  readonly footerLinksPosition?: FooterLinksPosition;
}

export type ResolvedMasterLayoutSettings = Required<MasterLayoutOverrides>;

@Service()
export class MasterLayoutConfigService {
  private readonly siteConfig = inject(SITE_CONFIG);
  private readonly overridesSignal = signal<MasterLayoutOverrides>({});

  readonly overrides = this.overridesSignal.asReadonly();
  readonly hasOverrides = computed(() => Object.keys(this.overridesSignal()).length > 0);

  readonly defaults: ResolvedMasterLayoutSettings = {
    useContentContainer: this.siteConfig.layout?.useContentContainer ?? true,
    useWordMarkLogo: this.siteConfig.layout?.topToolbar?.useWordMarkLogo ?? DEFAULT_TOP_TOOLBAR_CONFIG.useWordMarkLogo,
    logoPosition: this.siteConfig.layout?.topToolbar?.logoPosition ?? DEFAULT_TOP_TOOLBAR_CONFIG.logoPosition,
    titlePosition: this.siteConfig.layout?.topToolbar?.titlePosition ?? DEFAULT_TOP_TOOLBAR_CONFIG.titlePosition,
    titleMobileMode: this.siteConfig.layout?.topToolbar?.titleMobileMode ?? DEFAULT_TOP_TOOLBAR_CONFIG.titleMobileMode,
    showMainNav: this.siteConfig.layout?.topToolbar?.showMainNav ?? DEFAULT_TOP_TOOLBAR_CONFIG.showMainNav,
    mainNavPosition: this.siteConfig.layout?.topToolbar?.mainNavPosition ?? DEFAULT_TOP_TOOLBAR_CONFIG.mainNavPosition,
    showMainNavIcons:
      this.siteConfig.layout?.topToolbar?.showMainNavIcons ?? DEFAULT_TOP_TOOLBAR_CONFIG.showMainNavIcons,
    showLanguagePicker:
      this.siteConfig.layout?.topToolbar?.showLanguagePicker ?? DEFAULT_TOP_TOOLBAR_CONFIG.showLanguagePicker,
    showColorModePicker:
      this.siteConfig.layout?.topToolbar?.showColorModePicker ?? DEFAULT_TOP_TOOLBAR_CONFIG.showColorModePicker,
    showTextSizePicker:
      this.siteConfig.layout?.topToolbar?.showTextSizePicker ?? DEFAULT_TOP_TOOLBAR_CONFIG.showTextSizePicker,
    showMoreMenu: this.siteConfig.layout?.topToolbar?.showMoreMenu ?? DEFAULT_TOP_TOOLBAR_CONFIG.showMoreMenu,
    showFooter: this.siteConfig.layout?.footer?.showFooter ?? DEFAULT_FOOTER_CONFIG.showFooter,
    showFooterLogo: this.siteConfig.layout?.footer?.showLogo ?? DEFAULT_FOOTER_CONFIG.showLogo,
    footerUseWordMarkLogo: this.siteConfig.layout?.footer?.useWordMarkLogo ?? DEFAULT_FOOTER_CONFIG.useWordMarkLogo,
    footerLogoColorMode: this.siteConfig.layout?.footer?.logoColorMode ?? DEFAULT_FOOTER_CONFIG.logoColorMode,
    showCopyright: this.siteConfig.layout?.footer?.showCopyright ?? DEFAULT_FOOTER_CONFIG.showCopyright,
    showCookieSettingsLink:
      this.siteConfig.layout?.footer?.showCookieSettingsLink ?? DEFAULT_FOOTER_CONFIG.showCookieSettingsLink,
    showAppVersion: this.siteConfig.layout?.footer?.showAppVersion ?? DEFAULT_FOOTER_CONFIG.showAppVersion,
    footerLinksPosition: this.siteConfig.layout?.footer?.linksPosition ?? DEFAULT_FOOTER_CONFIG.linksPosition
  };

  readonly effective = computed<ResolvedMasterLayoutSettings>(() => ({
    ...this.defaults,
    ...this.overridesSignal()
  }));

  patch(partial: MasterLayoutOverrides): void {
    this.overridesSignal.update((current) => ({ ...current, ...partial }));
  }

  reset(): void {
    this.overridesSignal.set({});
  }
}
