import { DOCUMENT, NgOptimizedImage, NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  PLATFORM_ID,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild
} from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import type { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatToolbar } from '@angular/material/toolbar';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  ActivatedRoute,
  type ActivatedRouteSnapshot,
  NavigationEnd,
  ResolveEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet
} from '@angular/router';
import { filter } from 'rxjs';

import { CookieConsentService } from '@core/services/cookie-consent/cookie-consent.service';
import { LanguageService } from '@core/services/language/language.service';
import { ScrollSpyService } from '@core/services/scroll-spy/scroll-spy.service';
import { WINDOW } from '@core/tokens/browser-tokens';
import {
  APP_CORE_CONFIG,
  DEFAULT_FOOTER_CONFIG,
  DEFAULT_SECONDARY_TOOLBAR_CONFIG,
  DEFAULT_TOP_NAVIGATION_CONFIG,
  DEFAULT_TOP_TOOLBAR_CONFIG,
  type FooterDividerColorMode,
  type FooterDividerLayout,
  type FooterLinksLayout,
  type FooterLogoColorMode,
  type FooterTextColorMode,
  type LogoColorMode,
  type SecondaryToolbarConfig,
  type SecondaryToolbarNavPosition,
  type SiteFooterConfig,
  type SiteFooterDivider,
  type SiteFooterLink,
  type SiteFooterLinkGroup,
  type SiteLogo,
  type SiteNavItem,
  type ToolbarStickyMode,
  type TopNavLocation,
  type TopNavMobileBreakpoint,
  type TopNavMobileMode,
  type TopNavigationConfig,
  type TopNavigationTextColorMode,
  type TopToolbarBrandPosition,
  type TopToolbarCompactLogoBreakpoint,
  type TopToolbarConfig,
  type TopToolbarLogoSheenCount,
  type TopToolbarNavPosition,
  type TopToolbarTitleMobileMode
} from '@core/tokens/app-core-config.token';
import { ColorModeSwitcherComponent } from '@shared/components/color-mode-switcher/color-mode-switcher.component';
import { CookieConsentComponent } from '@shared/components/cookie-consent/cookie-consent.component';
import { LanguageSwitcherComponent } from '@shared/components/language-switcher/language-switcher.component';
import { RouteLoadingBarComponent } from '@shared/components/route-loading-bar/route-loading-bar.component';
import type { SettingsDialogComponent } from '@shared/components/settings-dialog/settings-dialog.component';
import {
  SETTINGS_DIALOG_QUERY_PARAM,
  SETTINGS_DIALOG_QUERY_VALUE,
  SETTINGS_DIALOG_SECTION_QUERY_PARAM,
  type SettingsDialogSection,
  isSettingsDialogSection
} from '@shared/components/settings-dialog/settings-dialog.models';

import { StarterLayoutConfigService } from './starter-layout-config.service';

const MARQUEE_EDGE_BUFFER_PX = 4;
const NAV_SCROLL_EDGE_EPSILON_PX = 2;
const DEFAULT_TOPBAR_HEIGHT_PX = 64;
const DEFAULT_SECONDARY_TOOLBAR_HEIGHT_PX = 44;
const LOGO_SHEEN_INITIAL_DELAY_MS = 350;
const LOGO_SHEEN_CYCLE_MS = 1050;
const LOGO_SHEEN_EXIT_OFFSET_MS = 740;
const DEFAULT_CONTENT_MAX_WIDTH_PX = 1200;
const BESIDE_BRAND_DESKTOP_GRID_MIN_WIDTH_PX = 1440;
const WIDE_BESIDE_BRAND_DESKTOP_GRID_MIN_WIDTH_PX = 1536;
const BESIDE_BRAND_GUTTER_BUFFER_PX = 24;
const BESIDE_BRAND_COMPACT_GUTTER_PX =
  (BESIDE_BRAND_DESKTOP_GRID_MIN_WIDTH_PX - DEFAULT_CONTENT_MAX_WIDTH_PX) / 2 - BESIDE_BRAND_GUTTER_BUFFER_PX;
const BRAND_GAP_PX = 12;
const LOGO_MIME_TYPES: Readonly<Record<string, string>> = {
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp'
};

export interface StarterLayoutRouteData {
  /**
   * Removes `StarterLayoutComponent`'s `<main>` max-width and horizontal padding constraints for this route
   * (and its descendant routes unless overridden with `false`) while keeping topbar, secondary toolbar,
   * and footer aligned to `useContentContainer`. Pair with `@include m.beside-content-grid` for sticky TOCs
   * or sidebars beside `--app-content-max-width`, or for full-bleed hero bands.
   */
  readonly fullBleedMain?: boolean;
  /**
   * Overrides `topNavigation.showNavIn` for this route (and its descendant routes unless overridden),
   * e.g. `'none'` to hide primary navigation on error/404 or focused checkout routes.
   */
  readonly showNavIn?: TopNavLocation;
  /**
   * Shorthand route data flag that hides the secondary toolbar navigation (`showNavIn: 'none'`)
   * for this route (and its descendant routes unless overridden with `false`).
   */
  readonly hideSecondaryToolbar?: boolean;
}

interface SettingsDialogDeps {
  readonly MatDialog: typeof MatDialog;
  readonly SettingsDialogComponent: typeof SettingsDialogComponent;
}

interface ResolvedNavItem {
  readonly id: string;
  readonly label: string;
  readonly icon?: string;
  readonly external: boolean;
  readonly href: string;
  readonly rel: string;
  readonly localizedPath: string;
  readonly exact: boolean;
}

interface ResolvedFooterLink {
  readonly trackKey: string;
  readonly label: string;
  readonly path: string;
  readonly kind: 'external' | 'dialog' | 'query' | 'internal';
  readonly showExternalIcon: boolean;
  readonly href: string;
  readonly localizedPath: string;
  readonly queryParams: Partial<Record<string, string>>;
  readonly exact: boolean;
}

interface ResolvedFooterLinkGroup {
  readonly trackKey: string;
  readonly titleId: string | null;
  readonly title: string | null;
  readonly links: readonly ResolvedFooterLink[];
}

@Component({
  selector: 'app-starter-layout',
  imports: [
    NgOptimizedImage,
    NgTemplateOutlet,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    MatButton,
    MatIconButton,
    MatIcon,
    MatMenu,
    MatMenuItem,
    MatMenuTrigger,
    MatToolbar,
    LanguageSwitcherComponent,
    ColorModeSwitcherComponent,
    RouteLoadingBarComponent,
    CookieConsentComponent
  ],
  templateUrl: './starter-layout.component.html',
  styleUrl: './starter-layout.component.scss',
  host: {
    '[style.--_divider-img]': 'footerDividerCssUrl()',
    '[style.--_divider-w.px]': 'activeFooterDivider()?.width ?? null',
    '[style.--_divider-h.px]': 'activeFooterDivider()?.height ?? null',
    '[style.--_logo-mask]': 'logoMaskCssUrl()',
    '[style.--_logo-compact-mask]': 'logoCompactMaskCssUrl()',
    '[style.--_footer-logo-mask]': 'footerLogoMaskCssUrl()',
    '[style.--_logo-sheen-count]': 'logoSheenCountCss()',
    '[style.--_nav-sheen-delay]': 'navLinksSheenDelayCss()'
  }
})
export class StarterLayoutComponent {
  private readonly injector = inject(Injector);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);
  private readonly win = inject(WINDOW);
  private readonly router = inject(Router);
  private readonly activatedRoute = inject(ActivatedRoute, { optional: true });
  private readonly destroyRef = inject(DestroyRef);

  protected readonly appCoreConfig = inject(APP_CORE_CONFIG);
  protected readonly languageService = inject(LanguageService);
  protected readonly cookieConsentService = inject(CookieConsentService);
  private readonly scrollSpyService = inject(ScrollSpyService);
  private readonly layoutConfigService = inject(StarterLayoutConfigService);

  private readonly defaultUseContentContainer = this.appCoreConfig.layout?.useContentContainer ?? true;
  private readonly defaultLogo = this.appCoreConfig.layout?.logo;
  private readonly defaultWordMarkLogo = this.appCoreConfig.layout?.wordMarkLogo;
  private readonly topNavigationConfig: Required<TopNavigationConfig> = {
    ...DEFAULT_TOP_NAVIGATION_CONFIG,
    ...this.appCoreConfig.layout?.topNavigation
  };
  private readonly topToolbarConfig: TopToolbarConfig = {
    ...DEFAULT_TOP_TOOLBAR_CONFIG,
    ...this.appCoreConfig.layout?.topToolbar
  };
  private readonly secondaryToolbarConfig: SecondaryToolbarConfig = {
    ...DEFAULT_SECONDARY_TOOLBAR_CONFIG,
    ...this.appCoreConfig.layout?.secondaryToolbar
  };
  private readonly footerConfig: SiteFooterConfig = {
    ...DEFAULT_FOOTER_CONFIG,
    ...this.appCoreConfig.layout?.footer
  };

  protected readonly isBrowser = isPlatformBrowser(this.platformId);
  protected readonly currentYear = new Date().getUTCFullYear();

  readonly useContentContainer = input<boolean, boolean | undefined>(this.defaultUseContentContainer, {
    transform: (v) => v ?? this.defaultUseContentContainer
  });
  readonly fullBleedMain = input<boolean, boolean | undefined>(false, {
    transform: (v) => v ?? false
  });
  readonly showNavIn = input<TopNavLocation, TopNavLocation | undefined>(this.topNavigationConfig.showNavIn, {
    transform: (v) => v ?? this.topNavigationConfig.showNavIn
  });
  readonly navLinks = input<readonly SiteNavItem[], readonly SiteNavItem[] | undefined>(
    this.topNavigationConfig.navLinks,
    { transform: (v) => v ?? this.topNavigationConfig.navLinks }
  );
  readonly showNavIcons = input<boolean, boolean | undefined>(this.topNavigationConfig.showNavIcons, {
    transform: (v) => v ?? this.topNavigationConfig.showNavIcons
  });
  readonly textColorMode = input<TopNavigationTextColorMode, TopNavigationTextColorMode | undefined>(
    this.topNavigationConfig.textColorMode,
    { transform: (v) => v ?? this.topNavigationConfig.textColorMode }
  );
  readonly mobileNavMode = input<TopNavMobileMode, TopNavMobileMode | undefined>(
    this.topNavigationConfig.mobileNavMode,
    { transform: (v) => v ?? this.topNavigationConfig.mobileNavMode }
  );
  readonly mobileNavBreakpoint = input<TopNavMobileBreakpoint, TopNavMobileBreakpoint | undefined>(
    this.topNavigationConfig.mobileNavBreakpoint,
    { transform: (v) => v ?? this.topNavigationConfig.mobileNavBreakpoint }
  );
  readonly logo = input<SiteLogo | undefined, SiteLogo | undefined>(this.defaultLogo, {
    transform: (v) => v ?? this.defaultLogo
  });
  readonly wordMarkLogo = input<SiteLogo | undefined, SiteLogo | undefined>(this.defaultWordMarkLogo, {
    transform: (v) => v ?? this.defaultWordMarkLogo
  });
  readonly brandPosition = input<TopToolbarBrandPosition, TopToolbarBrandPosition | undefined>(
    this.topToolbarConfig.brandPosition,
    { transform: (v) => v ?? this.topToolbarConfig.brandPosition }
  );
  readonly topToolbarNavPosition = input<TopToolbarNavPosition, TopToolbarNavPosition | undefined>(
    this.topToolbarConfig.navPosition,
    { transform: (v) => v ?? this.topToolbarConfig.navPosition }
  );
  readonly topToolbarSticky = input<ToolbarStickyMode, ToolbarStickyMode | undefined>(this.topToolbarConfig.sticky, {
    transform: (v) => v ?? this.topToolbarConfig.sticky
  });
  readonly topToolbarStickyOnMobile = input<ToolbarStickyMode | undefined, ToolbarStickyMode | undefined>(
    this.topToolbarConfig.stickyOnMobile,
    {
      transform: (v) => v ?? this.topToolbarConfig.stickyOnMobile
    }
  );
  readonly useWordMarkLogo = input<boolean, boolean | undefined>(this.topToolbarConfig.useWordMarkLogo, {
    transform: (v) => v ?? this.topToolbarConfig.useWordMarkLogo
  });
  readonly useCompactLogoOnMobile = input<TopToolbarCompactLogoBreakpoint, TopToolbarCompactLogoBreakpoint | undefined>(
    this.topToolbarConfig.useCompactLogoOnMobile,
    { transform: (v) => v ?? this.topToolbarConfig.useCompactLogoOnMobile }
  );
  readonly logoColorMode = input<LogoColorMode, LogoColorMode | undefined>(this.topToolbarConfig.logoColorMode, {
    transform: (v) => v ?? this.topToolbarConfig.logoColorMode
  });
  readonly logoSheenOnLoad = input<TopToolbarLogoSheenCount, TopToolbarLogoSheenCount | undefined>(
    this.topToolbarConfig.logoSheenOnLoad ?? DEFAULT_TOP_TOOLBAR_CONFIG.logoSheenOnLoad,
    { transform: (v) => v ?? this.topToolbarConfig.logoSheenOnLoad ?? DEFAULT_TOP_TOOLBAR_CONFIG.logoSheenOnLoad }
  );
  readonly navLinksSheenOnLoad = input<boolean, boolean | undefined>(
    this.topToolbarConfig.navLinksSheenOnLoad ?? DEFAULT_TOP_TOOLBAR_CONFIG.navLinksSheenOnLoad,
    {
      transform: (v) => v ?? this.topToolbarConfig.navLinksSheenOnLoad ?? DEFAULT_TOP_TOOLBAR_CONFIG.navLinksSheenOnLoad
    }
  );
  readonly showTitle = input<boolean, boolean | undefined>(this.topToolbarConfig.showTitle, {
    transform: (v) => v ?? this.topToolbarConfig.showTitle
  });
  readonly titleMobileMode = input<TopToolbarTitleMobileMode, TopToolbarTitleMobileMode | undefined>(
    this.topToolbarConfig.titleMobileMode,
    { transform: (v) => v ?? this.topToolbarConfig.titleMobileMode }
  );
  readonly showLanguagePicker = input<boolean, boolean | undefined>(this.topToolbarConfig.showLanguagePicker, {
    transform: (v) => v ?? this.topToolbarConfig.showLanguagePicker
  });
  readonly collapseLanguagePickerOnMobile = input<boolean, boolean | undefined>(
    this.topToolbarConfig.collapseLanguagePickerOnMobile ?? DEFAULT_TOP_TOOLBAR_CONFIG.collapseLanguagePickerOnMobile,
    {
      transform: (v) =>
        v ??
        this.topToolbarConfig.collapseLanguagePickerOnMobile ??
        DEFAULT_TOP_TOOLBAR_CONFIG.collapseLanguagePickerOnMobile
    }
  );
  readonly showColorModePicker = input<boolean, boolean | undefined>(this.topToolbarConfig.showColorModePicker, {
    transform: (v) => v ?? this.topToolbarConfig.showColorModePicker
  });
  readonly collapseColorModePickerOnMobile = input<boolean, boolean | undefined>(
    this.topToolbarConfig.collapseColorModePickerOnMobile ?? DEFAULT_TOP_TOOLBAR_CONFIG.collapseColorModePickerOnMobile,
    {
      transform: (v) =>
        v ??
        this.topToolbarConfig.collapseColorModePickerOnMobile ??
        DEFAULT_TOP_TOOLBAR_CONFIG.collapseColorModePickerOnMobile
    }
  );
  readonly showMoreMenu = input<boolean, boolean | undefined>(this.topToolbarConfig.showMoreMenu, {
    transform: (v) => v ?? this.topToolbarConfig.showMoreMenu
  });
  readonly secondaryToolbarNavPosition = input<SecondaryToolbarNavPosition, SecondaryToolbarNavPosition | undefined>(
    this.secondaryToolbarConfig.navPosition,
    { transform: (v) => v ?? this.secondaryToolbarConfig.navPosition }
  );
  readonly secondaryToolbarSticky = input<ToolbarStickyMode, ToolbarStickyMode | undefined>(
    this.secondaryToolbarConfig.sticky,
    {
      transform: (v) => v ?? this.secondaryToolbarConfig.sticky
    }
  );
  readonly secondaryToolbarStickyOnMobile = input<ToolbarStickyMode | undefined, ToolbarStickyMode | undefined>(
    this.secondaryToolbarConfig.stickyOnMobile,
    {
      transform: (v) => v ?? this.secondaryToolbarConfig.stickyOnMobile
    }
  );
  readonly showFooter = input<boolean, boolean | undefined>(this.footerConfig.showFooter, {
    transform: (v) => v ?? this.footerConfig.showFooter
  });
  readonly showFooterDivider = input<boolean, boolean | undefined>(this.footerConfig.showDivider, {
    transform: (v) => v ?? this.footerConfig.showDivider
  });
  readonly footerDivider = input<SiteFooterDivider | undefined, SiteFooterDivider | undefined>(
    this.footerConfig.divider,
    { transform: (v) => v ?? this.footerConfig.divider }
  );
  readonly showFooterLogo = input<boolean, boolean | undefined>(this.footerConfig.showLogo, {
    transform: (v) => v ?? this.footerConfig.showLogo
  });
  readonly footerUseWordMarkLogo = input<boolean, boolean | undefined>(this.footerConfig.useWordMarkLogo, {
    transform: (v) => v ?? this.footerConfig.useWordMarkLogo
  });
  readonly footerLogoColorMode = input<FooterLogoColorMode, FooterLogoColorMode | undefined>(
    this.footerConfig.logoColorMode,
    { transform: (v) => v ?? this.footerConfig.logoColorMode }
  );
  readonly footerTextColorMode = input<FooterTextColorMode, FooterTextColorMode | undefined>(
    this.footerConfig.textColorMode ?? 'default',
    { transform: (v) => v ?? this.footerConfig.textColorMode ?? 'default' }
  );
  readonly showCopyright = input<boolean, boolean | undefined>(this.footerConfig.showCopyright, {
    transform: (v) => v ?? this.footerConfig.showCopyright
  });
  readonly showFooterLanguagePicker = input<boolean, boolean | undefined>(this.footerConfig.showLanguagePicker, {
    transform: (v) => v ?? this.footerConfig.showLanguagePicker
  });
  readonly footerLinksLayout = input<FooterLinksLayout, FooterLinksLayout | undefined>(
    this.footerConfig.linksLayout ?? 'inline',
    { transform: (v) => v ?? this.footerConfig.linksLayout ?? 'inline' }
  );
  readonly footerLinks = input<readonly SiteFooterLink[], readonly SiteFooterLink[] | undefined>(
    this.footerConfig.links ?? [],
    { transform: (v) => v ?? this.footerConfig.links ?? [] }
  );
  readonly footerLinkGroups = input<readonly SiteFooterLinkGroup[], readonly SiteFooterLinkGroup[] | undefined>(
    this.footerConfig.linkGroups ?? [],
    { transform: (v) => v ?? this.footerConfig.linkGroups ?? [] }
  );

  private readonly headerRef = viewChild<ElementRef<HTMLElement>>('layoutHeader');
  private readonly topbarRef = viewChild('topbar', { read: ElementRef });
  private readonly secondaryToolbarRef = viewChild('secondaryToolbar', { read: ElementRef });
  private readonly moreMenuTriggerRef = viewChild('moreMenuTrigger', { read: ElementRef });
  private readonly mainContentRef = viewChild<ElementRef<HTMLElement>>('mainContent');
  private readonly brandTitleWrap = viewChild<ElementRef<HTMLElement>>('brandTitleWrap');
  private readonly brandTitleText = viewChild<ElementRef<HTMLElement>>('brandTitleText');
  private readonly topNavRef = viewChild<ElementRef<HTMLElement>>('topNav');
  private readonly secondaryNavRef = viewChild<ElementRef<HTMLElement>>('secondaryNav');

  private readonly besideBrandFits = signal(true);
  private readonly isPageLoadReady = signal(false);
  private readonly navLinksSheenCompleted = signal(false);
  private readonly routeFullBleedMain = signal(this.resolveRouteFullBleedMain());
  private readonly routeShowNavIn = signal<TopNavLocation | undefined>(this.resolveRouteShowNavIn());
  protected readonly topNavCanScrollStart = signal(false);
  protected readonly topNavCanScrollEnd = signal(false);
  protected readonly secondaryNavCanScrollStart = signal(false);
  protected readonly secondaryNavCanScrollEnd = signal(false);
  private cachedContentMaxWidth: number | null = null;
  private lastMeasuredTitleWidth = 0;
  private lastMeasuredTitleLang = '';
  private lastMarqueeOverflow = 0;
  private lastMarqueeDir = '';
  private settingsDialogDepsPromise: Promise<SettingsDialogDeps> | null = null;

  protected readonly effectiveUseContentContainer = computed(
    () => this.layoutConfigService.overrides().useContentContainer ?? this.useContentContainer()
  );
  protected readonly effectiveFullBleedMain = computed(() => this.fullBleedMain() || this.routeFullBleedMain());
  protected readonly isMainContained = computed(
    () => this.effectiveUseContentContainer() && !this.effectiveFullBleedMain()
  );
  protected readonly configuredBrandPosition = computed<TopToolbarBrandPosition>(() => {
    if (!this.effectiveUseContentContainer()) {
      return 'toolbar-left';
    }
    return this.layoutConfigService.overrides().brandPosition ?? this.brandPosition();
  });
  protected readonly isBesideBrandFallback = computed(() => {
    const configured = this.configuredBrandPosition();
    return (
      (configured === 'beside-content-container' || configured === 'cross-content-container') && !this.besideBrandFits()
    );
  });
  protected readonly effectiveBrandPosition = computed<TopToolbarBrandPosition>(() => {
    if (this.isBesideBrandFallback()) {
      return 'toolbar-left';
    }
    return this.configuredBrandPosition();
  });
  protected readonly effectiveUseWordMarkLogo = computed(
    () => this.layoutConfigService.overrides().useWordMarkLogo ?? this.useWordMarkLogo()
  );
  protected readonly effectiveUseCompactLogoOnMobile = computed(
    () => this.layoutConfigService.overrides().useCompactLogoOnMobile ?? this.useCompactLogoOnMobile()
  );
  protected readonly effectiveLogoColorMode = computed(
    () => this.layoutConfigService.overrides().logoColorMode ?? this.logoColorMode()
  );
  protected readonly effectiveLogoSheenOnLoad = computed<TopToolbarLogoSheenCount>(
    () => this.layoutConfigService.overrides().logoSheenOnLoad ?? this.logoSheenOnLoad()
  );
  protected readonly effectiveNavLinksSheenOnLoad = computed(
    () => this.layoutConfigService.overrides().navLinksSheenOnLoad ?? this.navLinksSheenOnLoad()
  );
  protected readonly effectiveTextColorMode = computed(
    () => this.layoutConfigService.overrides().textColorMode ?? this.textColorMode()
  );
  protected readonly effectiveMobileNavMode = computed(
    () => this.layoutConfigService.overrides().mobileNavMode ?? this.mobileNavMode()
  );
  protected readonly effectiveMobileNavBreakpoint = computed(
    () => this.layoutConfigService.overrides().mobileNavBreakpoint ?? this.mobileNavBreakpoint()
  );
  protected readonly configuredShowTitle = computed(
    () => this.layoutConfigService.overrides().showTitle ?? this.showTitle()
  );
  protected readonly effectiveTitleMobileMode = computed(
    () => this.layoutConfigService.overrides().titleMobileMode ?? this.titleMobileMode()
  );
  protected readonly effectiveShowNavIn = computed(
    () => this.layoutConfigService.overrides().showNavIn ?? this.routeShowNavIn() ?? this.showNavIn()
  );
  protected readonly effectiveTopNavPosition = computed<TopToolbarNavPosition>(() => {
    if (!this.effectiveUseContentContainer() || this.isBesideBrandFallback()) {
      return 'content-container-left';
    }
    return this.layoutConfigService.overrides().topToolbarNavPosition ?? this.topToolbarNavPosition();
  });
  protected readonly effectiveTopToolbarSticky = computed<ToolbarStickyMode>(
    () => this.layoutConfigService.overrides().topToolbarSticky ?? this.topToolbarSticky()
  );
  protected readonly effectiveTopToolbarStickyMobile = computed<ToolbarStickyMode>(() => {
    const override = this.layoutConfigService.overrides().topToolbarStickyOnMobile;
    if (override === null) {
      return this.effectiveTopToolbarSticky();
    }
    return override ?? this.topToolbarStickyOnMobile() ?? this.effectiveTopToolbarSticky();
  });
  protected readonly isTopToolbarSticky = computed(() => this.effectiveTopToolbarSticky() !== false);
  protected readonly isTopToolbarScrollUp = computed(() => this.effectiveTopToolbarSticky() === 'scroll-up');
  protected readonly isTopToolbarStickyMobile = computed(() => this.effectiveTopToolbarStickyMobile() !== false);
  protected readonly isTopToolbarScrollUpMobile = computed(
    () => this.effectiveTopToolbarStickyMobile() === 'scroll-up'
  );
  protected readonly effectiveShowNavIcons = computed(
    () => this.layoutConfigService.overrides().showNavIcons ?? this.showNavIcons()
  );
  protected readonly effectiveShowLanguagePicker = computed(
    () => this.layoutConfigService.overrides().showLanguagePicker ?? this.showLanguagePicker()
  );
  protected readonly effectiveShowColorModePicker = computed(
    () => this.layoutConfigService.overrides().showColorModePicker ?? this.showColorModePicker()
  );
  protected readonly effectiveShowMoreMenu = computed(
    () => this.layoutConfigService.overrides().showMoreMenu ?? this.showMoreMenu()
  );
  protected readonly effectiveCollapseLanguagePickerOnMobile = computed(
    () =>
      (this.layoutConfigService.overrides().collapseLanguagePickerOnMobile ?? this.collapseLanguagePickerOnMobile()) &&
      (this.effectiveShowMoreMenu() || (this.effectiveShowFooter() && this.hasFooterLanguagePicker()))
  );
  protected readonly effectiveCollapseColorModePickerOnMobile = computed(
    () =>
      (this.layoutConfigService.overrides().collapseColorModePickerOnMobile ??
        this.collapseColorModePickerOnMobile()) &&
      this.effectiveShowMoreMenu()
  );
  protected readonly effectiveSecondaryToolbarSticky = computed<ToolbarStickyMode>(
    () => this.layoutConfigService.overrides().secondaryToolbarSticky ?? this.secondaryToolbarSticky()
  );
  protected readonly effectiveSecondaryToolbarStickyMobile = computed<ToolbarStickyMode>(() => {
    const override = this.layoutConfigService.overrides().secondaryToolbarStickyOnMobile;
    if (override === null) {
      return this.effectiveSecondaryToolbarSticky();
    }
    return override ?? this.secondaryToolbarStickyOnMobile() ?? this.effectiveSecondaryToolbarSticky();
  });
  protected readonly isSecondaryToolbarSticky = computed(() => this.effectiveSecondaryToolbarSticky() !== false);
  protected readonly isSecondaryToolbarScrollUp = computed(
    () => this.effectiveSecondaryToolbarSticky() === 'scroll-up'
  );
  protected readonly isSecondaryToolbarStickyMobile = computed(
    () => this.effectiveSecondaryToolbarStickyMobile() !== false
  );
  protected readonly isSecondaryToolbarScrollUpMobile = computed(
    () => this.effectiveSecondaryToolbarStickyMobile() === 'scroll-up'
  );
  protected readonly hasCustomMobileSticky = computed(
    () =>
      this.effectiveTopToolbarStickyMobile() !== this.effectiveTopToolbarSticky() ||
      this.effectiveSecondaryToolbarStickyMobile() !== this.effectiveSecondaryToolbarSticky()
  );
  protected readonly effectiveSecondaryNavPosition = computed<SecondaryToolbarNavPosition>(() => {
    if (!this.effectiveUseContentContainer()) {
      return 'toolbar-left';
    }
    return this.layoutConfigService.overrides().secondaryToolbarNavPosition ?? this.secondaryToolbarNavPosition();
  });
  protected readonly hasTopToolbarNav = computed(
    () => this.effectiveShowNavIn() === 'topToolbar' && this.navLinks().length > 0
  );
  protected readonly hasMobileNavMenu = computed(
    () => this.hasTopToolbarNav() && this.effectiveMobileNavMode() === 'menu'
  );
  protected readonly hasMobileSecondaryToolbar = computed(
    () => this.hasTopToolbarNav() && this.effectiveMobileNavMode() === 'secondaryToolbar'
  );
  protected readonly hasSecondaryToolbar = computed(
    () => this.effectiveShowNavIn() === 'secondaryToolbar' && this.navLinks().length > 0
  );
  protected readonly hasRenderedSecondaryToolbar = computed(
    () => this.hasSecondaryToolbar() || this.hasMobileSecondaryToolbar()
  );
  protected readonly hasStickySecondaryToolbar = computed(
    () => this.hasSecondaryToolbar() && this.isSecondaryToolbarSticky()
  );
  protected readonly hasStickyMobileSecondaryToolbar = computed(
    () => this.hasMobileSecondaryToolbar() && this.isSecondaryToolbarStickyMobile()
  );
  protected readonly hasStickyRenderedSecondaryMobile = computed(
    () => this.hasRenderedSecondaryToolbar() && this.isSecondaryToolbarStickyMobile()
  );
  protected readonly isSecondaryToolbarInsideHeader = computed(() => {
    if (!this.hasRenderedSecondaryToolbar()) {
      return false;
    }
    const mobileUnified = this.isUnifiedStickyPair(
      this.effectiveTopToolbarStickyMobile(),
      this.effectiveSecondaryToolbarStickyMobile()
    );
    if (this.hasMobileSecondaryToolbar()) {
      return mobileUnified;
    }
    const desktopUnified = this.isUnifiedStickyPair(
      this.effectiveTopToolbarSticky(),
      this.effectiveSecondaryToolbarSticky()
    );
    return desktopUnified && mobileUnified;
  });
  protected readonly isSecondaryToolbarStickySolo = computed(
    () => !this.isTopToolbarSticky() && this.isSecondaryToolbarSticky()
  );
  protected readonly isSecondaryToolbarStickyBelowTopbar = computed(
    () => this.isTopToolbarSticky() && this.isSecondaryToolbarSticky() && !this.isSecondaryToolbarInsideHeader()
  );
  protected readonly isSecondaryToolbarStickySoloMobile = computed(
    () => !this.isTopToolbarStickyMobile() && this.isSecondaryToolbarStickyMobile()
  );
  protected readonly isSecondaryToolbarStickyBelowTopbarMobile = computed(
    () =>
      this.isTopToolbarStickyMobile() && this.isSecondaryToolbarStickyMobile() && !this.isSecondaryToolbarInsideHeader()
  );
  protected readonly isHeaderScrollUpTopbarOnly = computed(
    () =>
      this.isTopToolbarScrollUp() &&
      this.hasRenderedSecondaryToolbar() &&
      this.effectiveSecondaryToolbarSticky() === true
  );
  protected readonly isHeaderScrollUpTopbarOnlyMobile = computed(
    () =>
      this.isTopToolbarScrollUpMobile() &&
      this.hasRenderedSecondaryToolbar() &&
      this.isSecondaryToolbarInsideHeader() &&
      this.effectiveSecondaryToolbarStickyMobile() === true
  );
  protected readonly isHeaderScrollUpHidden = computed(() =>
    this.computeHeaderScrollUpHidden(
      this.effectiveTopToolbarSticky(),
      this.effectiveSecondaryToolbarSticky(),
      this.hasSecondaryToolbar()
    )
  );
  protected readonly isHeaderScrollUpHiddenMobile = computed(() =>
    this.computeHeaderScrollUpHidden(
      this.effectiveTopToolbarStickyMobile(),
      this.effectiveSecondaryToolbarStickyMobile(),
      this.hasRenderedSecondaryToolbar()
    )
  );
  protected readonly isSecondaryToolbarScrollUpHidden = computed(() =>
    this.computeSecondaryScrollUpHidden(this.effectiveSecondaryToolbarSticky())
  );
  protected readonly isSecondaryToolbarScrollUpHiddenMobile = computed(() =>
    this.computeSecondaryScrollUpHidden(this.effectiveSecondaryToolbarStickyMobile())
  );
  protected readonly isSecondaryToolbarShiftedUpMobile = computed(
    () =>
      this.isSecondaryToolbarStickyBelowTopbarMobile() &&
      this.isHeaderScrollUpHiddenMobile() &&
      !this.isSecondaryToolbarScrollUpHiddenMobile() &&
      this.effectiveSecondaryToolbarStickyMobile() === true
  );
  protected readonly isHeaderDeferringShadow = computed(
    () =>
      this.hasSecondaryToolbar() &&
      this.isSecondaryToolbarStickyBelowTopbar() &&
      !this.isSecondaryToolbarScrollUpHidden() &&
      !this.isHeaderScrollUpHidden()
  );
  protected readonly isHeaderDeferringMobileShadow = computed(
    () =>
      this.hasRenderedSecondaryToolbar() &&
      this.isSecondaryToolbarStickyBelowTopbarMobile() &&
      !this.isSecondaryToolbarScrollUpHiddenMobile() &&
      !this.isHeaderScrollUpHiddenMobile()
  );
  protected readonly secondaryToolbarUseContainer = computed(
    () => this.effectiveUseContentContainer() && this.effectiveSecondaryNavPosition() === 'content-container-left'
  );
  protected readonly effectiveShowFooter = computed(
    () => this.layoutConfigService.overrides().showFooter ?? this.showFooter()
  );
  protected readonly effectiveShowFooterDivider = computed(
    () => this.layoutConfigService.overrides().showFooterDivider ?? this.showFooterDivider()
  );
  protected readonly effectiveFooterLinksLayout = computed<FooterLinksLayout>(
    () => this.layoutConfigService.overrides().footerLinksLayout ?? this.footerLinksLayout()
  );
  protected readonly effectiveShowFooterLogo = computed(
    () => this.layoutConfigService.overrides().showFooterLogo ?? this.showFooterLogo()
  );
  protected readonly effectiveFooterUseWordMarkLogo = computed(
    () => this.layoutConfigService.overrides().footerUseWordMarkLogo ?? this.footerUseWordMarkLogo()
  );
  protected readonly effectiveFooterLogoColorMode = computed(
    () => this.layoutConfigService.overrides().footerLogoColorMode ?? this.footerLogoColorMode()
  );
  protected readonly effectiveFooterTextColorMode = computed<FooterTextColorMode>(
    () => this.layoutConfigService.overrides().footerTextColorMode ?? this.footerTextColorMode()
  );
  protected readonly effectiveShowCopyright = computed(
    () => this.layoutConfigService.overrides().showCopyright ?? this.showCopyright()
  );
  protected readonly effectiveShowFooterLanguagePicker = computed(
    () => this.layoutConfigService.overrides().showFooterLanguagePicker ?? this.showFooterLanguagePicker()
  );

  protected readonly activeTopToolbarLogo = computed(() =>
    this.effectiveUseWordMarkLogo() ? (this.wordMarkLogo() ?? this.logo()) : this.logo()
  );
  protected readonly isTopToolbarWordMarkLogo = computed(
    () => this.effectiveUseWordMarkLogo() && Boolean(this.wordMarkLogo())
  );
  protected readonly showCompactMobileLogo = computed(
    () =>
      this.effectiveUseWordMarkLogo() &&
      this.effectiveUseCompactLogoOnMobile() !== 'none' &&
      Boolean(this.wordMarkLogo()) &&
      Boolean(this.logo())
  );
  protected readonly compactLogoMediaQuery = computed<string>(() =>
    this.effectiveUseCompactLogoOnMobile() === 'desktop' ? '(max-width: 959.98px)' : '(max-width: 599.98px)'
  );
  protected readonly activeFooterLogo = computed(() =>
    this.effectiveFooterUseWordMarkLogo() ? (this.wordMarkLogo() ?? this.logo()) : this.logo()
  );
  protected readonly activeFooterDivider = computed(() => this.footerDivider());
  protected readonly footerDividerLayout = computed<FooterDividerLayout>(
    () => this.activeFooterDivider()?.layout ?? 'center-ornament'
  );
  protected readonly footerDividerColorMode = computed<FooterDividerColorMode>(
    () => this.activeFooterDivider()?.colorMode ?? 'theme'
  );
  protected readonly footerDividerCssUrl = computed<string | null>(() =>
    this.toSafeCssUrl(this.activeFooterDivider()?.path)
  );
  protected readonly isTopToolbarLogoMonochrome = computed(
    () => this.effectiveLogoColorMode() === 'monochrome' && this.hasVisibleLogo()
  );
  protected readonly isFooterLogoMonochrome = computed(
    () =>
      this.effectiveShowFooter() &&
      this.effectiveShowFooterLogo() &&
      this.effectiveFooterLogoColorMode() === 'monochrome' &&
      Boolean(this.activeFooterLogo())
  );
  protected readonly isLogoSheenActive = computed(
    () => this.effectiveLogoSheenOnLoad() > 0 && this.isPageLoadReady() && this.hasVisibleLogo()
  );
  protected readonly isNavLinksSheenActive = computed(
    () =>
      this.effectiveNavLinksSheenOnLoad() &&
      this.isPageLoadReady() &&
      !this.navLinksSheenCompleted() &&
      this.hasTopToolbarNav()
  );
  protected readonly needsTopToolbarLogoMask = computed(
    () => this.isTopToolbarLogoMonochrome() || this.effectiveLogoSheenOnLoad() > 0
  );
  protected readonly logoMaskCssUrl = computed<string | null>(() =>
    this.needsTopToolbarLogoMask() ? this.toSafeCssUrl(this.activeTopToolbarLogo()?.path) : null
  );
  protected readonly logoCompactMaskCssUrl = computed<string | null>(() =>
    this.needsTopToolbarLogoMask() && this.showCompactMobileLogo() ? this.toSafeCssUrl(this.logo()?.path) : null
  );
  protected readonly footerLogoMaskCssUrl = computed<string | null>(() =>
    this.isFooterLogoMonochrome() ? this.toSafeCssUrl(this.activeFooterLogo()?.path) : null
  );
  protected readonly logoSheenCountCss = computed<string | null>(() => {
    const count = this.effectiveLogoSheenOnLoad();
    return count > 0 ? String(count) : null;
  });
  protected readonly navLinksSheenDelayCss = computed<string | null>(() => {
    if (!this.effectiveNavLinksSheenOnLoad()) {
      return null;
    }
    const logoCount = this.hasVisibleLogo() ? this.effectiveLogoSheenOnLoad() : 0;
    const delayMs =
      logoCount > 0
        ? LOGO_SHEEN_INITIAL_DELAY_MS + (logoCount - 1) * LOGO_SHEEN_CYCLE_MS + LOGO_SHEEN_EXIT_OFFSET_MS
        : LOGO_SHEEN_INITIAL_DELAY_MS;
    return `${String(delayMs)}ms`;
  });
  protected readonly hasFooterMeta = computed(
    () => (this.effectiveShowFooterLogo() && Boolean(this.activeFooterLogo())) || this.effectiveShowCopyright()
  );
  protected readonly currentPathname = signal(
    this.extractPathname(this.router.currentNavigation()?.finalUrl?.toString() ?? this.router.url)
  );

  protected readonly visibleFooterLinks = computed(() =>
    this.footerLinks().filter((item) => this.isFooterLinkVisible(item))
  );

  protected readonly visibleFooterLinkGroups = computed(() =>
    this.footerLinkGroups()
      .map((group) => ({
        ...group,
        links: group.links.filter((item) => this.isFooterLinkVisible(item))
      }))
      .filter((group) => group.links.length > 0)
  );

  protected readonly hasFooterLinkGroups = computed(() => this.visibleFooterLinkGroups().length > 0);
  protected readonly isFooterColumnsLayout = computed(
    () => this.hasFooterLinkGroups() && this.effectiveFooterLinksLayout() === 'columns'
  );
  protected readonly hasFooterNav = computed(() => this.hasFooterLinkGroups() || this.visibleFooterLinks().length > 0);
  protected readonly hasFooterLanguagePicker = computed(
    () => this.effectiveShowFooterLanguagePicker() && this.languageService.isMultiLanguage
  );
  protected readonly hasFooterContent = computed(
    () => this.hasFooterMeta() || this.hasFooterNav() || this.hasFooterLanguagePicker()
  );

  protected readonly hasVisibleLogo = computed(() => Boolean(this.activeTopToolbarLogo()));
  protected readonly effectiveShowTitle = computed(() => this.configuredShowTitle() || !this.hasVisibleLogo());
  protected readonly showLogoInToolbarLeft = computed(
    () => this.hasVisibleLogo() && this.effectiveBrandPosition() === 'toolbar-left'
  );
  protected readonly showTitleInToolbarLeft = computed(
    () => this.effectiveShowTitle() && this.effectiveBrandPosition() === 'toolbar-left'
  );
  protected readonly hasToolbarLeftBrand = computed(
    () => this.showLogoInToolbarLeft() || this.showTitleInToolbarLeft()
  );
  protected readonly showLogoInBesideContent = computed(
    () =>
      this.hasVisibleLogo() &&
      (this.effectiveBrandPosition() === 'beside-content-container' ||
        this.effectiveBrandPosition() === 'cross-content-container')
  );
  protected readonly showTitleInBesideContent = computed(
    () => this.effectiveShowTitle() && this.effectiveBrandPosition() === 'beside-content-container'
  );
  protected readonly hasBesideContentBrand = computed(
    () => this.showLogoInBesideContent() || this.showTitleInBesideContent()
  );
  protected readonly configuredHasWideBesideBrand = computed(() => {
    const configured = this.configuredBrandPosition();
    if (
      !this.effectiveUseContentContainer() ||
      (configured !== 'beside-content-container' && configured !== 'cross-content-container')
    ) {
      return false;
    }
    const logoWidth = this.hasVisibleLogo() ? (this.activeTopToolbarLogo()?.width ?? 0) : 0;
    return logoWidth > BESIDE_BRAND_COMPACT_GUTTER_PX;
  });
  protected readonly hasWideBesideBrand = computed(
    () => this.hasBesideContentBrand() && this.configuredHasWideBesideBrand()
  );
  protected readonly needsBesideBrandMeasure = computed(() => {
    if (!this.effectiveUseContentContainer()) {
      return false;
    }
    const configured = this.configuredBrandPosition();
    return configured === 'beside-content-container' || configured === 'cross-content-container';
  });
  protected readonly needsTitleMarqueeMeasure = computed(
    () => this.effectiveShowTitle() && this.effectiveTitleMobileMode() === 'marquee'
  );
  protected readonly needsNavScrollMeasure = computed(
    () => this.hasTopToolbarNav() || this.hasRenderedSecondaryToolbar()
  );
  protected readonly needsLayoutMeasure = computed(
    () => this.needsBesideBrandMeasure() || this.needsTitleMarqueeMeasure() || this.needsNavScrollMeasure()
  );
  protected readonly showLogoInContentContainerLeft = computed(
    () => this.hasVisibleLogo() && this.effectiveBrandPosition() === 'content-container-left'
  );
  protected readonly showTitleInContentContainerLeft = computed(
    () =>
      this.effectiveShowTitle() &&
      (this.effectiveBrandPosition() === 'content-container-left' ||
        this.effectiveBrandPosition() === 'cross-content-container')
  );
  protected readonly hasContentContainerLeftBrand = computed(
    () => this.showLogoInContentContainerLeft() || this.showTitleInContentContainerLeft()
  );
  protected readonly isBesideBrandDecorative = computed(
    () =>
      this.effectiveBrandPosition() === 'cross-content-container' &&
      this.showLogoInBesideContent() &&
      this.showTitleInContentContainerLeft()
  );

  protected readonly brandTitleOverflowPx = signal(0);
  protected readonly isBrandTitleMarqueeActive = computed(
    () => this.effectiveTitleMobileMode() === 'marquee' && this.brandTitleOverflowPx() > 0
  );

  protected readonly useContainedGrid = computed(() => {
    if (!this.effectiveUseContentContainer() || this.isBesideBrandFallback()) {
      return false;
    }

    return this.hasBesideContentBrand() || this.hasContentContainerLeftBrand() || this.hasTopToolbarNav();
  });

  protected readonly homeRoute = computed(() => this.languageService.localizePath('/'));
  protected readonly siteTitle = computed(() => this.languageService.translate(this.appCoreConfig.titleKey));
  protected readonly skipToContentLabel = computed(() => this.languageService.translate('common.skipToContent'));
  protected readonly moreOptionsLabel = computed(() => this.languageService.translate('common.moreOptions'));
  protected readonly opensInNewTabLabel = computed(() => this.languageService.translate('common.opensInNewTab'));
  protected readonly primaryNavLabel = computed(() => this.languageService.translate('nav.primary'));
  protected readonly navMenuLabel = computed(() => this.languageService.translate('nav.menu'));
  protected readonly footerNavLabel = computed(() => this.languageService.translate('nav.footer'));
  protected readonly compactLogoMimeType = computed<string | null>(() => {
    const path = this.logo()?.path;
    if (!path) {
      return null;
    }
    const cleanPath = path.split(/[?#]/, 1)[0].toLowerCase();
    const dotIndex = cleanPath.lastIndexOf('.');
    return dotIndex >= 0 ? (LOGO_MIME_TYPES[cleanPath.slice(dotIndex)] ?? null) : null;
  });
  protected readonly topToolbarLogoAlt = computed(() => {
    const logo = this.activeTopToolbarLogo();
    if (!logo) {
      return '';
    }
    return this.languageService.translate(logo.altKey, undefined, '').trim() || this.siteTitle();
  });
  protected readonly footerLogoAlt = computed(() => {
    const logo = this.activeFooterLogo();
    if (!logo) {
      return '';
    }
    return this.languageService.translate(logo.altKey, undefined, '').trim() || this.siteTitle();
  });
  protected readonly settingsMenuLabel = computed(() => {
    const key =
      this.languageService.siteTerm() === 'website' && this.languageService.hasTranslation('settings.siteTitle')
        ? 'settings.siteTitle'
        : 'settings.title';
    return this.languageService.translate(key);
  });
  protected readonly formattedCurrentYear = computed(() =>
    this.languageService.formatNumber(this.currentYear, { useGrouping: false })
  );
  protected readonly footerTranslationParams = computed(() => ({
    organization: this.languageService.translate(this.appCoreConfig.organizationNameKey)
  }));
  protected readonly copyrightText = computed(() =>
    this.languageService.translate('common.copyright', {
      year: this.formattedCurrentYear(),
      organization: this.footerTranslationParams().organization
    })
  );
  protected readonly resolvedNavLinks = computed<readonly ResolvedNavItem[]>(() => {
    const lang = this.languageService.language();
    return this.navLinks().map((item) => {
      const external = Boolean(item.external);
      return {
        id: item.id,
        label: this.languageService.translate(item.labelKey),
        icon: item.icon,
        external,
        href: external ? this.resolveExternalUrl(item.path, lang) : '',
        rel: external ? this.getExternalNavRel(item.rel) : '',
        localizedPath: external ? '' : this.languageService.localizePath(item.path, lang),
        exact: item.exact ?? false
      };
    });
  });
  protected readonly resolvedFooterLinks = computed<readonly ResolvedFooterLink[]>(() => {
    const lang = this.languageService.language();
    const params = this.footerTranslationParams();
    return this.visibleFooterLinks().map((item) => this.resolveFooterLink(item, lang, params));
  });

  protected readonly resolvedFooterLinkGroups = computed<readonly ResolvedFooterLinkGroup[]>(() => {
    const lang = this.languageService.language();
    const params = this.footerTranslationParams();
    return this.visibleFooterLinkGroups().map((group, index) => {
      const title = group.titleKey ? this.languageService.translate(group.titleKey, params).trim() || null : null;
      const trackKey = group.id?.trim() || group.titleKey?.trim() || `group-${String(index)}`;
      const titleId = title ? `starter-footer-group-${String(index)}` : null;
      return {
        trackKey,
        titleId,
        title,
        links: group.links.map((item) => this.resolveFooterLink(item, lang, params))
      };
    });
  });

  private isUnifiedStickyPair(top: ToolbarStickyMode, sec: ToolbarStickyMode): boolean {
    return top !== false && sec !== false && !(top === true && sec === 'scroll-up');
  }

  private computeHeaderScrollUpHidden(
    topMode: ToolbarStickyMode,
    secMode: ToolbarStickyMode,
    hasVisibleSecondary: boolean
  ): boolean {
    if (topMode !== 'scroll-up' || this.scrollSpyService.direction() !== 'down') {
      return false;
    }
    const scrollY = this.scrollSpyService.scrollY();
    if (this.isSecondaryToolbarInsideHeader() && secMode === 'scroll-up') {
      const headerEl = this.headerRef()?.nativeElement;
      const fallbackHeight = hasVisibleSecondary
        ? DEFAULT_TOPBAR_HEIGHT_PX + DEFAULT_SECONDARY_TOOLBAR_HEIGHT_PX
        : DEFAULT_TOPBAR_HEIGHT_PX;
      return scrollY > (headerEl?.offsetHeight || fallbackHeight);
    }
    const topbarEl = this.topbarRef()?.nativeElement as HTMLElement | undefined;
    return scrollY > (topbarEl?.offsetHeight || DEFAULT_TOPBAR_HEIGHT_PX);
  }

  private computeSecondaryScrollUpHidden(secMode: ToolbarStickyMode): boolean {
    if (
      secMode !== 'scroll-up' ||
      this.isSecondaryToolbarInsideHeader() ||
      this.scrollSpyService.direction() !== 'down'
    ) {
      return false;
    }
    const topbarEl = this.topbarRef()?.nativeElement as HTMLElement | undefined;
    const secondaryEl = this.secondaryToolbarRef()?.nativeElement as HTMLElement | undefined;
    const hideThreshold =
      (topbarEl?.offsetHeight || DEFAULT_TOPBAR_HEIGHT_PX) +
      (secondaryEl?.offsetHeight || DEFAULT_SECONDARY_TOOLBAR_HEIGHT_PX);
    return this.scrollSpyService.scrollY() > hideThreshold;
  }

  private isFooterLinkVisible(item: SiteFooterLink): boolean {
    const queryParams = this.extractQueryParams(item.path);
    if (queryParams?.[SETTINGS_DIALOG_QUERY_PARAM]?.toLowerCase() === SETTINGS_DIALOG_QUERY_VALUE) {
      const section = queryParams[SETTINGS_DIALOG_SECTION_QUERY_PARAM]?.toLowerCase();
      if (section === 'cookies') {
        return this.cookieConsentService.enabled;
      }
      if (section === 'language') {
        return this.languageService.isMultiLanguage;
      }
    }
    return true;
  }

  private resolveFooterLink(
    item: SiteFooterLink,
    lang: string,
    params: { readonly organization: string }
  ): ResolvedFooterLink {
    const label = this.languageService.translate(item.labelKey, params);
    const trackKey = `${item.labelKey}:${item.path}`;
    if (item.external) {
      return {
        trackKey,
        label,
        path: item.path,
        kind: 'external',
        showExternalIcon: item.showExternalIcon ?? true,
        href: this.resolveExternalUrl(item.path, lang),
        localizedPath: '',
        queryParams: {},
        exact: false
      };
    }
    if (this.isQueryOnlyPath(item.path)) {
      const queryParams = this.extractQueryParams(item.path) ?? {};
      const isSettingsDialog =
        queryParams[SETTINGS_DIALOG_QUERY_PARAM]?.trim().toLowerCase() === SETTINGS_DIALOG_QUERY_VALUE;
      return {
        trackKey,
        label,
        path: item.path,
        kind: isSettingsDialog ? 'dialog' : 'query',
        showExternalIcon: false,
        href: isSettingsDialog ? `${this.currentPathname()}${item.path}` : '',
        localizedPath: '',
        queryParams,
        exact: false
      };
    }
    return {
      trackKey,
      label,
      path: item.path,
      kind: 'internal',
      showExternalIcon: false,
      href: '',
      localizedPath: this.languageService.localizePath(item.path, lang),
      queryParams: {},
      exact: item.path === '/'
    };
  }

  constructor() {
    this.router.events
      .pipe(
        filter(
          (event): event is ResolveEnd | NavigationEnd => event instanceof ResolveEnd || event instanceof NavigationEnd
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((event) => {
        if (event instanceof ResolveEnd) {
          this.routeFullBleedMain.set(this.resolveRouteFullBleedMain(event.state.root));
          this.routeShowNavIn.set(this.resolveRouteShowNavIn(event.state.root));
          return;
        }
        this.routeFullBleedMain.set(this.resolveRouteFullBleedMain());
        this.routeShowNavIn.set(this.resolveRouteShowNavIn());
        this.currentPathname.set(this.extractPathname(event.urlAfterRedirects));
        if (this.isBrowser) {
          this.handleSettingsDialogUrl(event.urlAfterRedirects);
          this.scheduleActiveNavScroll();
        }
      });

    if (!this.isBrowser) {
      return;
    }

    let isInitialized = false;
    let resizeObserver: ResizeObserver | null = null;
    let hasResizeListener = false;
    let hasNavResizeListener = false;
    let observedTopbar: HTMLElement | null = null;
    let observedWrap: HTMLElement | null = null;
    let observedText: HTMLElement | null = null;
    let observedTopNav: HTMLElement | null = null;
    let observedSecondaryNav: HTMLElement | null = null;
    let lastObservedTopbarWidth = -1;
    let lastObservedWrapWidth = -1;
    let lastObservedTextWidth = -1;
    let rafId: number | null = null;
    let loadListenerAttached = false;

    const markPageLoadReady = (): void => {
      if (!this.destroyRef.destroyed) {
        this.isPageLoadReady.set(true);
      }
    };

    const handleTopNavScroll = (): void => {
      this.measureNavScrollOverflow('top');
    };

    const handleSecondaryNavScroll = (): void => {
      this.measureNavScrollOverflow('secondary');
    };

    const handleNavResize = (): void => {
      this.measureAllNavScrollOverflow();
    };

    const runMeasure = (): void => {
      if (rafId !== null && this.win && typeof this.win.cancelAnimationFrame === 'function') {
        this.win.cancelAnimationFrame(rafId);
        rafId = null;
      }

      this.measureBesideBrandFit();
      this.measureBrandTitleOverflow();
      this.measureAllNavScrollOverflow();
    };

    const scheduleRafMeasure = (): void => {
      if (!this.needsLayoutMeasure()) {
        return;
      }

      if (this.win && typeof this.win.requestAnimationFrame === 'function') {
        if (rafId !== null) {
          this.win.cancelAnimationFrame(rafId);
        }
        rafId = this.win.requestAnimationFrame(() => {
          rafId = null;
          this.measureBesideBrandFit();
          this.measureBrandTitleOverflow();
          this.measureAllNavScrollOverflow();
        });
      } else {
        this.measureBesideBrandFit();
        this.measureBrandTitleOverflow();
        this.measureAllNavScrollOverflow();
      }
    };

    const readEntryWidth = (entry: ResizeObserverEntry): number => {
      const firstBox = entry.borderBoxSize.at(0);
      return firstBox ? firstBox.inlineSize : entry.contentRect.width;
    };

    const syncNavScrollListeners = (nextTopNav: HTMLElement | null, nextSecondaryNav: HTMLElement | null): void => {
      if (observedTopNav !== nextTopNav) {
        observedTopNav?.removeEventListener('scroll', handleTopNavScroll);
        observedTopNav = nextTopNav;
        observedTopNav?.addEventListener('scroll', handleTopNavScroll, { passive: true });
      }
      if (observedSecondaryNav !== nextSecondaryNav) {
        observedSecondaryNav?.removeEventListener('scroll', handleSecondaryNavScroll);
        observedSecondaryNav = nextSecondaryNav;
        observedSecondaryNav?.addEventListener('scroll', handleSecondaryNavScroll, { passive: true });
      }

      const hasNavTargets = Boolean(observedTopNav || observedSecondaryNav);
      if (hasNavTargets && !hasNavResizeListener) {
        this.win?.addEventListener('resize', handleNavResize, { passive: true });
        hasNavResizeListener = true;
      } else if (!hasNavTargets && hasNavResizeListener) {
        this.win?.removeEventListener('resize', handleNavResize);
        hasNavResizeListener = false;
      }
    };

    const syncObservers = (): void => {
      const nextTopbar = this.needsBesideBrandMeasure()
        ? ((this.topbarRef()?.nativeElement as HTMLElement | undefined) ?? null)
        : null;
      const nextWrap = this.needsTitleMarqueeMeasure() ? (this.brandTitleWrap()?.nativeElement ?? null) : null;
      const nextText = this.needsTitleMarqueeMeasure() ? (this.brandTitleText()?.nativeElement ?? null) : null;
      const nextTopNav = this.hasTopToolbarNav() ? (this.topNavRef()?.nativeElement ?? null) : null;
      const nextSecondaryNav = this.hasRenderedSecondaryToolbar()
        ? (this.secondaryNavRef()?.nativeElement ?? null)
        : null;
      const hasTargets = Boolean(nextTopbar || nextWrap || nextText);

      syncNavScrollListeners(nextTopNav, nextSecondaryNav);

      if (typeof ResizeObserver !== 'undefined') {
        if (!hasTargets) {
          resizeObserver?.disconnect();
          observedTopbar = null;
          observedWrap = null;
          observedText = null;
          lastObservedTopbarWidth = -1;
          lastObservedWrapWidth = -1;
          lastObservedTextWidth = -1;
          return;
        }

        resizeObserver ??= new ResizeObserver((entries) => {
          let widthChanged = false;
          for (const entry of entries) {
            const width = readEntryWidth(entry);
            if (entry.target === observedTopbar) {
              if (lastObservedTopbarWidth !== -1 && Math.abs(width - lastObservedTopbarWidth) >= 0.5) {
                widthChanged = true;
              }
              lastObservedTopbarWidth = width;
            } else if (entry.target === observedWrap) {
              if (lastObservedWrapWidth !== -1 && Math.abs(width - lastObservedWrapWidth) >= 0.5) {
                widthChanged = true;
              }
              lastObservedWrapWidth = width;
            } else if (entry.target === observedText) {
              if (lastObservedTextWidth !== -1 && Math.abs(width - lastObservedTextWidth) >= 0.5) {
                widthChanged = true;
              }
              lastObservedTextWidth = width;
            }
          }

          if (widthChanged) {
            // Run before paint in the same frame so CSS @media transitions never flash an intermediate frame
            runMeasure();
          }
        });

        if (observedTopbar !== nextTopbar) {
          if (observedTopbar) {
            resizeObserver.unobserve(observedTopbar);
          }
          observedTopbar = nextTopbar;
          lastObservedTopbarWidth = -1;
          if (observedTopbar) {
            resizeObserver.observe(observedTopbar);
          }
        }

        if (observedWrap !== nextWrap) {
          if (observedWrap) {
            resizeObserver.unobserve(observedWrap);
          }
          observedWrap = nextWrap;
          lastObservedWrapWidth = -1;
          if (observedWrap) {
            resizeObserver.observe(observedWrap);
          }
        }

        if (observedText !== nextText) {
          if (observedText) {
            resizeObserver.unobserve(observedText);
          }
          observedText = nextText;
          lastObservedTextWidth = -1;
          if (observedText) {
            resizeObserver.observe(observedText);
          }
        }
      } else if (hasTargets && !hasResizeListener) {
        this.win?.addEventListener('resize', runMeasure, { passive: true });
        hasResizeListener = true;
      } else if (!hasTargets && hasResizeListener) {
        this.win?.removeEventListener('resize', runMeasure);
        hasResizeListener = false;
      }
    };

    afterNextRender(() => {
      isInitialized = true;
      syncObservers();
      runMeasure();
      this.scrollActiveNavLinksIntoView();

      if (this.document.readyState === 'complete') {
        markPageLoadReady();
      } else if (this.win) {
        this.win.addEventListener('load', markPageLoadReady, { once: true });
        loadListenerAttached = true;
      }

      this.handleSettingsDialogUrl(this.router.url);

      if ('fonts' in this.document && this.document.fonts.status !== 'loaded') {
        void this.document.fonts.ready.then(() => {
          if (!this.destroyRef.destroyed && this.needsLayoutMeasure()) {
            scheduleRafMeasure();
          }
        });
      }

      this.destroyRef.onDestroy(() => {
        resizeObserver?.disconnect();
        resizeObserver = null;
        observedTopNav?.removeEventListener('scroll', handleTopNavScroll);
        observedSecondaryNav?.removeEventListener('scroll', handleSecondaryNavScroll);
        observedTopNav = null;
        observedSecondaryNav = null;
        if (loadListenerAttached) {
          this.win?.removeEventListener('load', markPageLoadReady);
          loadListenerAttached = false;
        }
        if (hasNavResizeListener) {
          this.win?.removeEventListener('resize', handleNavResize);
          hasNavResizeListener = false;
        }
        if (hasResizeListener) {
          this.win?.removeEventListener('resize', runMeasure);
          hasResizeListener = false;
        }
        if (rafId !== null) {
          this.win?.cancelAnimationFrame(rafId);
          rafId = null;
        }
      });
    });

    effect(() => {
      // Re-sync observers and re-measure when layout inputs, language, or title elements change
      this.languageService.language();
      this.activeTopToolbarLogo();
      this.configuredBrandPosition();
      this.effectiveShowTitle();
      this.effectiveTitleMobileMode();
      this.effectiveUseContentContainer();
      this.effectiveShowNavIn();
      this.effectiveMobileNavMode();
      this.effectiveMobileNavBreakpoint();
      this.navLinks();
      this.effectiveTopNavPosition();
      this.effectiveShowLanguagePicker();
      this.effectiveCollapseLanguagePickerOnMobile();
      this.effectiveShowColorModePicker();
      this.effectiveCollapseColorModePickerOnMobile();
      this.effectiveShowMoreMenu();
      this.needsBesideBrandMeasure();
      this.needsTitleMarqueeMeasure();
      this.needsNavScrollMeasure();
      this.brandTitleWrap();
      this.brandTitleText();
      this.topNavRef();
      this.secondaryNavRef();

      if (!isInitialized) {
        return;
      }

      syncObservers();
      runMeasure();
    });

    effect(() => {
      // Reset nav sheen completion when sheen toggles change (e.g. live playground testing)
      this.effectiveNavLinksSheenOnLoad();
      this.effectiveLogoSheenOnLoad();
      this.navLinksSheenCompleted.set(false);
    });
  }

  protected onNavLinkSheenEnd(isLast: boolean): void {
    if (isLast) {
      this.navLinksSheenCompleted.set(true);
    }
  }

  protected onBesideBrandMouseDown(event: MouseEvent): void {
    if (this.isBesideBrandDecorative()) {
      event.preventDefault();
    }
  }

  protected skipToMainContent(event: Event): void {
    const mainEl = this.mainContentRef()?.nativeElement;
    if (!mainEl) {
      return;
    }

    event.preventDefault();
    mainEl.focus({ preventScroll: true });
    if (typeof mainEl.scrollIntoView === 'function') {
      mainEl.scrollIntoView({ block: 'start' });
    }
  }

  private resolveExternalUrl(url: string, lang: string): string {
    if (!url.includes('{lang}')) {
      return url;
    }
    return url.replaceAll('{lang}', encodeURIComponent(lang));
  }

  private getExternalNavRel(rel?: string): string {
    const tokens = new Set(['noopener', 'noreferrer']);
    if (rel) {
      for (const token of rel.trim().split(/\s+/)) {
        if (token) {
          tokens.add(token);
        }
      }
    }
    return Array.from(tokens).join(' ');
  }

  private isQueryOnlyPath(path: string): boolean {
    return path.trim().startsWith('?');
  }

  private toSafeCssUrl(rawPath: string | undefined): string | null {
    const path = rawPath?.trim();
    if (!path) {
      return null;
    }
    return `url("${path.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}")`;
  }

  protected prefetchSettingsDialog(): void {
    if (!this.isBrowser) {
      return;
    }
    void this.loadSettingsDialogDeps().catch(() => undefined);
  }

  protected prefetchQueryLinkDialog(path: string): void {
    const queryParams = this.extractQueryParams(path);
    if (queryParams?.[SETTINGS_DIALOG_QUERY_PARAM]?.trim().toLowerCase() === SETTINGS_DIALOG_QUERY_VALUE) {
      this.prefetchSettingsDialog();
    }
  }

  protected onFooterQueryLinkClick(event: MouseEvent, path: string): void {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const queryParams = this.extractQueryParams(path);
    if (queryParams?.[SETTINGS_DIALOG_QUERY_PARAM]?.trim().toLowerCase() !== SETTINGS_DIALOG_QUERY_VALUE) {
      return;
    }

    event.preventDefault();
    const rawSection = queryParams[SETTINGS_DIALOG_SECTION_QUERY_PARAM]?.trim().toLowerCase();
    const section = isSettingsDialogSection(rawSection) ? rawSection : undefined;
    void this.openSettingsDialog(section);
  }

  async openSettingsDialog(section?: SettingsDialogSection): Promise<void> {
    if (!this.isBrowser) {
      return;
    }

    const activeElement = this.document.activeElement;
    const openedFromMoreMenu = Boolean(activeElement?.closest('.mat-mdc-menu-panel'));
    const fallbackFocusTarget = openedFromMoreMenu
      ? ((this.moreMenuTriggerRef()?.nativeElement as HTMLButtonElement | undefined) ?? null)
      : null;

    const { MatDialog, SettingsDialogComponent } = await this.loadSettingsDialogDeps();
    if (this.destroyRef.destroyed) {
      return;
    }

    const dialog = this.injector.get(MatDialog);
    const existingRef = Array.isArray(dialog.openDialogs)
      ? dialog.openDialogs.find((ref) => ref.componentInstance instanceof SettingsDialogComponent)
      : undefined;

    if (existingRef) {
      if (section) {
        (existingRef.componentInstance as SettingsDialogComponent).focusSection(section);
      }
      return;
    }

    const dialogRef = dialog.open(SettingsDialogComponent, {
      width: 'min(480px, 92vw)',
      maxWidth: '92vw',
      maxHeight: '90dvh',
      ariaModal: true,
      panelClass: 'no-print',
      autoFocus: section ? false : 'dialog',
      ...(section ? { data: { section } } : {})
    }) as MatDialogRef<SettingsDialogComponent> | undefined;

    if (fallbackFocusTarget && dialogRef) {
      dialogRef
        .afterClosed()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => {
          if (fallbackFocusTarget.isConnected && this.document.activeElement !== fallbackFocusTarget) {
            fallbackFocusTarget.focus();
          }
        });
    }
  }

  private loadSettingsDialogDeps(): Promise<SettingsDialogDeps> {
    this.settingsDialogDepsPromise ??= Promise.all([
      import('@angular/material/dialog'),
      import('@shared/components/settings-dialog/settings-dialog.component')
    ])
      .then(([dialogModule, settingsModule]) => ({
        MatDialog: dialogModule.MatDialog,
        SettingsDialogComponent: settingsModule.SettingsDialogComponent
      }))
      .catch((error: unknown) => {
        this.settingsDialogDepsPromise = null;
        throw error;
      });
    return this.settingsDialogDepsPromise;
  }

  private handleSettingsDialogUrl(url: string): void {
    const urlTree = this.router.parseUrl(url);
    const rawOpenDialog: unknown = urlTree.queryParams[SETTINGS_DIALOG_QUERY_PARAM];
    const openDialogParam = typeof rawOpenDialog === 'string' ? rawOpenDialog : null;
    if (openDialogParam?.trim().toLowerCase() !== SETTINGS_DIALOG_QUERY_VALUE) {
      return;
    }

    const rawSectionParam: unknown = urlTree.queryParams[SETTINGS_DIALOG_SECTION_QUERY_PARAM];
    const rawSection = typeof rawSectionParam === 'string' ? rawSectionParam.trim().toLowerCase() : undefined;
    const section = isSettingsDialogSection(rawSection) ? rawSection : undefined;

    urlTree.queryParams = Object.fromEntries(
      Object.entries(urlTree.queryParams).filter(
        ([key]) => key !== SETTINGS_DIALOG_QUERY_PARAM && key !== SETTINGS_DIALOG_SECTION_QUERY_PARAM
      )
    );

    const cleanupUrl = (): void => {
      if (!this.destroyRef.destroyed) {
        void this.router.navigateByUrl(urlTree, { replaceUrl: true, scroll: 'manual', focusReset: 'manual' });
      }
    };

    const activeTransition = (
      this.document as Document & { activeViewTransition?: { readonly finished?: Promise<unknown> } | null }
    ).activeViewTransition;

    if (activeTransition?.finished) {
      void activeTransition.finished.catch(() => undefined).finally(cleanupUrl);
    } else {
      cleanupUrl();
    }

    void this.openSettingsDialog(section);
  }

  private resolveRouteFullBleedMain(root?: ActivatedRouteSnapshot | null): boolean {
    let current = root ?? this.activatedRoute?.snapshot ?? null;
    let fullBleed = false;
    while (current) {
      if (typeof current.data['fullBleedMain'] === 'boolean') {
        fullBleed = current.data['fullBleedMain'];
      }
      current = current.firstChild;
    }
    return fullBleed;
  }

  private resolveRouteShowNavIn(root?: ActivatedRouteSnapshot | null): TopNavLocation | undefined {
    let current = root ?? this.activatedRoute?.snapshot ?? null;
    let resolved: TopNavLocation | undefined;
    while (current) {
      const rawShowNavIn: unknown = current.data['showNavIn'];
      if (rawShowNavIn === 'topToolbar' || rawShowNavIn === 'secondaryToolbar' || rawShowNavIn === 'none') {
        resolved = rawShowNavIn;
      } else if (typeof current.data['hideSecondaryToolbar'] === 'boolean') {
        resolved = current.data['hideSecondaryToolbar'] ? 'none' : undefined;
      }
      current = current.firstChild;
    }
    return resolved;
  }

  private extractPathname(url: string): string {
    const trimmed = url.trim();
    const splitIndex = trimmed.search(/[?#]/);
    const pathname = splitIndex === -1 ? trimmed : trimmed.slice(0, splitIndex);
    return pathname || '/';
  }

  private extractQueryParams(path: string): Partial<Record<string, string>> | null {
    const queryIndex = path.indexOf('?');
    if (queryIndex === -1) {
      return null;
    }
    const afterQuestion = path.slice(queryIndex + 1);
    const hashIndex = afterQuestion.indexOf('#');
    const rawQuery = hashIndex === -1 ? afterQuestion : afterQuestion.slice(0, hashIndex);
    if (!rawQuery) {
      return null;
    }

    const params: Record<string, string> = {};
    for (const [key, value] of new URLSearchParams(rawQuery)) {
      params[key] = value;
    }
    return params;
  }

  private measureBesideBrandFit(): void {
    if (!this.needsBesideBrandMeasure()) {
      this.besideBrandFits.set(true);
      return;
    }

    const configured = this.configuredBrandPosition();
    const topbarEl = this.topbarRef()?.nativeElement as HTMLElement | undefined;
    const topbarWidth = topbarEl ? Math.floor(topbarEl.getBoundingClientRect().width || topbarEl.clientWidth) : 0;
    if (topbarWidth <= 0) {
      this.besideBrandFits.set(true);
      return;
    }

    const contentMaxWidth = this.getContentMaxWidth();
    const desktopGridMinWidth = this.configuredHasWideBesideBrand()
      ? WIDE_BESIDE_BRAND_DESKTOP_GRID_MIN_WIDTH_PX
      : BESIDE_BRAND_DESKTOP_GRID_MIN_WIDTH_PX;
    // Compare against viewport width (including vertical scrollbar, matching CSS @media queries) so
    // the 15px scrollbar band right above 1440px/1536px never desyncs CSS grid from JS measurement.
    const viewportWidth = Math.max(topbarWidth, this.win?.innerWidth ?? 0);
    if (viewportWidth < Math.max(contentMaxWidth, desktopGridMinWidth)) {
      return;
    }

    const availableGutter = (topbarWidth - contentMaxWidth) / 2 - BESIDE_BRAND_GUTTER_BUFFER_PX;

    const logoWidth = this.hasVisibleLogo() ? (this.activeTopToolbarLogo()?.width ?? 0) : 0;
    let requiredWidth = logoWidth;

    if (configured === 'beside-content-container' && this.effectiveShowTitle()) {
      const currentLang = this.languageService.language();
      if (this.lastMeasuredTitleLang !== currentLang) {
        this.lastMeasuredTitleLang = currentLang;
        this.lastMeasuredTitleWidth = 0;
      }

      const textEl = this.brandTitleText()?.nativeElement;
      const measuredTitleWidth = Math.ceil(
        Math.max(textEl?.scrollWidth ?? 0, textEl?.getBoundingClientRect().width ?? 0)
      );
      if (measuredTitleWidth > 0) {
        this.lastMeasuredTitleWidth = measuredTitleWidth;
      }
      const titleWidth = measuredTitleWidth || this.lastMeasuredTitleWidth;
      const gap = logoWidth > 0 && titleWidth > 0 ? BRAND_GAP_PX : 0;
      requiredWidth = logoWidth + gap + titleWidth;
    }

    this.besideBrandFits.set(requiredWidth === 0 || availableGutter >= requiredWidth);
  }

  private getContentMaxWidth(): number {
    if (this.cachedContentMaxWidth !== null) {
      return this.cachedContentMaxWidth;
    }

    const rootStyle = this.win?.getComputedStyle(this.document.documentElement);
    const parsedMaxWidth = rootStyle ? Number.parseFloat(rootStyle.getPropertyValue('--app-content-max-width')) : NaN;
    this.cachedContentMaxWidth =
      Number.isFinite(parsedMaxWidth) && parsedMaxWidth > 0 ? parsedMaxWidth : DEFAULT_CONTENT_MAX_WIDTH_PX;
    return this.cachedContentMaxWidth;
  }

  private measureBrandTitleOverflow(): void {
    const wrapEl = this.brandTitleWrap()?.nativeElement;
    const textEl = this.brandTitleText()?.nativeElement;

    if (!this.needsTitleMarqueeMeasure() || !wrapEl || !textEl) {
      if (this.lastMarqueeOverflow !== 0) {
        this.lastMarqueeOverflow = 0;
        this.lastMarqueeDir = '';
        this.brandTitleOverflowPx.set(0);
        wrapEl?.style.removeProperty('--app-brand-marquee-offset');
        wrapEl?.style.removeProperty('--app-brand-marquee-duration');
      }
      return;
    }

    const wrapRectWidth = wrapEl.getBoundingClientRect().width;
    const availableWidth = Math.floor(wrapRectWidth > 0 ? wrapRectWidth : wrapEl.clientWidth);
    const contentWidth = Math.ceil(
      Math.max(wrapEl.scrollWidth, textEl.scrollWidth, textEl.getBoundingClientRect().width)
    );
    const rawOverflow = availableWidth > 0 ? contentWidth - availableWidth : 0;
    const overflow = rawOverflow > 1 ? rawOverflow + MARQUEE_EDGE_BUFFER_PX : 0;
    const dir = this.languageService.direction();

    if (overflow === this.lastMarqueeOverflow && dir === this.lastMarqueeDir) {
      return;
    }

    this.lastMarqueeOverflow = overflow;
    this.lastMarqueeDir = dir;
    this.brandTitleOverflowPx.set(overflow);

    if (overflow > 0) {
      const durationSeconds = Math.max(4, Math.min(12, Math.round(overflow / 18) + 3));
      const directionSign = dir === 'rtl' ? '' : '-';
      wrapEl.style.setProperty('--app-brand-marquee-offset', `${directionSign}${String(overflow)}px`);
      wrapEl.style.setProperty('--app-brand-marquee-duration', `${String(durationSeconds)}s`);
    } else {
      wrapEl.style.removeProperty('--app-brand-marquee-offset');
      wrapEl.style.removeProperty('--app-brand-marquee-duration');
    }
  }

  private measureAllNavScrollOverflow(): void {
    this.measureNavScrollOverflow('top');
    this.measureNavScrollOverflow('secondary');
  }

  private measureNavScrollOverflow(target: 'top' | 'secondary'): void {
    const el =
      target === 'top'
        ? this.hasTopToolbarNav()
          ? (this.topNavRef()?.nativeElement ?? null)
          : null
        : this.hasRenderedSecondaryToolbar()
          ? (this.secondaryNavRef()?.nativeElement ?? null)
          : null;
    const startSignal = target === 'top' ? this.topNavCanScrollStart : this.secondaryNavCanScrollStart;
    const endSignal = target === 'top' ? this.topNavCanScrollEnd : this.secondaryNavCanScrollEnd;

    if (!el || el.clientWidth <= 0) {
      startSignal.set(false);
      endSignal.set(false);
      return;
    }

    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= NAV_SCROLL_EDGE_EPSILON_PX) {
      startSignal.set(false);
      endSignal.set(false);
      return;
    }

    const scrolled = Math.abs(el.scrollLeft);
    startSignal.set(scrolled > NAV_SCROLL_EDGE_EPSILON_PX);
    endSignal.set(scrolled < maxScroll - NAV_SCROLL_EDGE_EPSILON_PX);
  }

  private scheduleActiveNavScroll(): void {
    if (!this.isBrowser || !this.needsNavScrollMeasure()) {
      return;
    }

    if (this.win && typeof this.win.requestAnimationFrame === 'function') {
      this.win.requestAnimationFrame(() => {
        if (!this.destroyRef.destroyed) {
          this.scrollActiveNavLinksIntoView();
          this.measureAllNavScrollOverflow();
        }
      });
    } else {
      this.scrollActiveNavLinksIntoView();
      this.measureAllNavScrollOverflow();
    }
  }

  private scrollActiveNavLinksIntoView(): void {
    this.scrollActiveItemInNav(this.topNavRef()?.nativeElement ?? null, '.topbar__nav-link--active');
    this.scrollActiveItemInNav(this.secondaryNavRef()?.nativeElement ?? null, '.secondary-toolbar__tab--active');
  }

  private scrollActiveItemInNav(navEl: HTMLElement | null, activeSelector: string): void {
    if (!navEl || navEl.clientWidth <= 0 || navEl.scrollWidth <= navEl.clientWidth + NAV_SCROLL_EDGE_EPSILON_PX) {
      return;
    }

    const activeEl = navEl.querySelector<HTMLElement>(activeSelector);
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ behavior: 'auto', inline: 'nearest', block: 'nearest' });
    }
  }
}
