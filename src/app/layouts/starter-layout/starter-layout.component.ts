import { DOCUMENT, NgOptimizedImage, NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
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
import { MatDialog } from '@angular/material/dialog';
import { MatFormField, MatPrefix } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatToolbar } from '@angular/material/toolbar';
import {
  ActivatedRoute,
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  type ParamMap,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet
} from '@angular/router';
import { type Subscription, filter, take } from 'rxjs';

import { CookieConsentService } from '@core/services/cookie-consent/cookie-consent.service';
import { LanguageService } from '@core/services/language/language.service';
import { LocalizedRoutePipe } from '@core/services/language/localized-route.pipe';
import { WINDOW } from '@core/tokens/browser-tokens';
import {
  DEFAULT_FOOTER_CONFIG,
  DEFAULT_SECONDARY_TOOLBAR_CONFIG,
  DEFAULT_TOP_NAVIGATION_CONFIG,
  DEFAULT_TOP_TOOLBAR_CONFIG,
  type FooterLogoColorMode,
  type LogoColorMode,
  SITE_CONFIG,
  type SecondaryToolbarConfig,
  type SecondaryToolbarNavPosition,
  type SiteFooterConfig,
  type SiteFooterLink,
  type SiteLogo,
  type SiteNavItem,
  type TopNavLocation,
  type TopNavigationConfig,
  type TopNavigationTextColorMode,
  type TopToolbarBrandPosition,
  type TopToolbarConfig,
  type TopToolbarNavPosition,
  type TopToolbarTitleMobileMode
} from '@core/tokens/site-config.token';
import { ColorModeSwitcherComponent } from '@shared/components/color-mode-switcher/color-mode-switcher.component';
import { CookieConsentComponent } from '@shared/components/cookie-consent/cookie-consent.component';
import { LanguageSwitcherComponent } from '@shared/components/language-switcher/language-switcher.component';
import { RouteLoadingBarComponent } from '@shared/components/route-loading-bar/route-loading-bar.component';
import {
  SETTINGS_DIALOG_QUERY_PARAM,
  SETTINGS_DIALOG_QUERY_VALUE,
  SETTINGS_DIALOG_SECTION_QUERY_PARAM,
  type SettingsDialogSection,
  isSettingsDialogSection
} from '@shared/components/settings-dialog/settings-dialog.models';

import { StarterLayoutConfigService } from './starter-layout-config.service';

const MARQUEE_EDGE_BUFFER_PX = 4;
const DEFAULT_CONTENT_MAX_WIDTH_PX = 1200;
const BESIDE_BRAND_DESKTOP_GRID_MIN_WIDTH_PX = 1440;
const BESIDE_BRAND_GUTTER_BUFFER_PX = 24;
const BRAND_GAP_PX = 8;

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
    MatFormField,
    MatPrefix,
    MatIcon,
    MatMenu,
    MatMenuItem,
    MatMenuTrigger,
    MatOption,
    MatSelect,
    MatToolbar,
    LocalizedRoutePipe,
    LanguageSwitcherComponent,
    ColorModeSwitcherComponent,
    RouteLoadingBarComponent,
    CookieConsentComponent
  ],
  templateUrl: './starter-layout.component.html',
  styleUrl: './starter-layout.component.scss'
})
export class StarterLayoutComponent {
  private readonly dialog = inject(MatDialog);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);
  private readonly win = inject(WINDOW);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly siteConfig = inject(SITE_CONFIG);
  protected readonly languageService = inject(LanguageService);
  protected readonly cookieConsentService = inject(CookieConsentService);
  private readonly layoutConfigService = inject(StarterLayoutConfigService);

  private readonly defaultUseContentContainer = this.siteConfig.layout?.useContentContainer ?? true;
  private readonly defaultLogo = this.siteConfig.layout?.logo;
  private readonly defaultWordMarkLogo = this.siteConfig.layout?.wordMarkLogo;
  private readonly topNavigationConfig: TopNavigationConfig = {
    ...DEFAULT_TOP_NAVIGATION_CONFIG,
    ...this.siteConfig.layout?.topNavigation
  };
  private readonly topToolbarConfig: TopToolbarConfig = {
    ...DEFAULT_TOP_TOOLBAR_CONFIG,
    ...this.siteConfig.layout?.topToolbar
  };
  private readonly secondaryToolbarConfig: SecondaryToolbarConfig = {
    ...DEFAULT_SECONDARY_TOOLBAR_CONFIG,
    ...this.siteConfig.layout?.secondaryToolbar
  };
  private readonly footerConfig: SiteFooterConfig = {
    ...DEFAULT_FOOTER_CONFIG,
    ...this.siteConfig.layout?.footer
  };

  protected readonly isBrowser = isPlatformBrowser(this.platformId);
  protected readonly currentYear = new Date().getUTCFullYear();

  readonly useContentContainer = input<boolean, boolean | undefined>(this.defaultUseContentContainer, {
    transform: (v) => v ?? this.defaultUseContentContainer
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
  readonly topToolbarSticky = input<boolean, boolean | undefined>(this.topToolbarConfig.sticky, {
    transform: (v) => v ?? this.topToolbarConfig.sticky
  });
  readonly useWordMarkLogo = input<boolean, boolean | undefined>(this.topToolbarConfig.useWordMarkLogo, {
    transform: (v) => v ?? this.topToolbarConfig.useWordMarkLogo
  });
  readonly useCompactLogoOnMobile = input<boolean, boolean | undefined>(this.topToolbarConfig.useCompactLogoOnMobile, {
    transform: (v) => v ?? this.topToolbarConfig.useCompactLogoOnMobile
  });
  readonly logoColorMode = input<LogoColorMode, LogoColorMode | undefined>(this.topToolbarConfig.logoColorMode, {
    transform: (v) => v ?? this.topToolbarConfig.logoColorMode
  });
  readonly titleMobileMode = input<TopToolbarTitleMobileMode, TopToolbarTitleMobileMode | undefined>(
    this.topToolbarConfig.titleMobileMode,
    { transform: (v) => v ?? this.topToolbarConfig.titleMobileMode }
  );
  readonly showLanguagePicker = input<boolean, boolean | undefined>(this.topToolbarConfig.showLanguagePicker, {
    transform: (v) => v ?? this.topToolbarConfig.showLanguagePicker
  });
  readonly showColorModePicker = input<boolean, boolean | undefined>(this.topToolbarConfig.showColorModePicker, {
    transform: (v) => v ?? this.topToolbarConfig.showColorModePicker
  });
  readonly showMoreMenu = input<boolean, boolean | undefined>(this.topToolbarConfig.showMoreMenu, {
    transform: (v) => v ?? this.topToolbarConfig.showMoreMenu
  });
  readonly secondaryToolbarNavPosition = input<SecondaryToolbarNavPosition, SecondaryToolbarNavPosition | undefined>(
    this.secondaryToolbarConfig.navPosition,
    { transform: (v) => v ?? this.secondaryToolbarConfig.navPosition }
  );
  readonly secondaryToolbarSticky = input<boolean, boolean | undefined>(this.secondaryToolbarConfig.sticky, {
    transform: (v) => v ?? this.secondaryToolbarConfig.sticky
  });
  readonly showFooter = input<boolean, boolean | undefined>(this.footerConfig.showFooter, {
    transform: (v) => v ?? this.footerConfig.showFooter
  });
  readonly showFooterDivider = input<boolean, boolean | undefined>(this.footerConfig.showDivider, {
    transform: (v) => v ?? this.footerConfig.showDivider
  });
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
  readonly showCopyright = input<boolean, boolean | undefined>(this.footerConfig.showCopyright, {
    transform: (v) => v ?? this.footerConfig.showCopyright
  });
  readonly showFooterLanguagePicker = input<boolean, boolean | undefined>(this.footerConfig.showLanguagePicker, {
    transform: (v) => v ?? this.footerConfig.showLanguagePicker
  });
  readonly footerLinks = input<readonly SiteFooterLink[], readonly SiteFooterLink[] | undefined>(
    this.footerConfig.links,
    { transform: (v) => v ?? this.footerConfig.links }
  );

  private readonly topbarRef = viewChild('topbar', { read: ElementRef });
  private readonly mainContentRef = viewChild<ElementRef<HTMLElement>>('mainContent');
  private readonly brandTitleWrap = viewChild<ElementRef<HTMLElement>>('brandTitleWrap');
  private readonly brandTitleText = viewChild<ElementRef<HTMLElement>>('brandTitleText');
  private readonly footerLanguageSelectRef = viewChild('footerLanguageSelect', { read: ElementRef });

  private readonly besideBrandFits = signal(true);
  private cachedContentMaxWidth: number | null = null;
  private lastMeasuredTitleWidth = 0;
  private lastMeasuredTitleLang = '';
  private lastMarqueeOverflow = 0;
  private lastMarqueeDir = '';
  private languageScrollRestoreSub: Subscription | null = null;
  private languageScrollRestoreTimer: ReturnType<typeof setTimeout> | null = null;
  private languageScrollRestoreRafId: number | null = null;

  protected readonly effectiveUseContentContainer = computed(
    () => this.layoutConfigService.overrides().useContentContainer ?? this.useContentContainer()
  );
  protected readonly configuredBrandPosition = computed<TopToolbarBrandPosition>(() => {
    if (!this.effectiveUseContentContainer()) {
      return 'toolbar-left';
    }
    return this.layoutConfigService.overrides().brandPosition ?? this.brandPosition();
  });
  protected readonly effectiveBrandPosition = computed<TopToolbarBrandPosition>(() => {
    const configured = this.configuredBrandPosition();
    if (
      (configured === 'beside-content-container' || configured === 'cross-content-container') &&
      !this.besideBrandFits()
    ) {
      return 'content-container-left';
    }
    return configured;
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
  protected readonly effectiveTextColorMode = computed(
    () => this.layoutConfigService.overrides().textColorMode ?? this.textColorMode()
  );
  protected readonly effectiveTitleMobileMode = computed(
    () => this.layoutConfigService.overrides().titleMobileMode ?? this.titleMobileMode()
  );
  protected readonly effectiveShowNavIn = computed(
    () => this.layoutConfigService.overrides().showNavIn ?? this.showNavIn()
  );
  protected readonly effectiveTopNavPosition = computed<TopToolbarNavPosition>(() => {
    if (!this.effectiveUseContentContainer()) {
      return 'content-container-left';
    }
    return this.layoutConfigService.overrides().topToolbarNavPosition ?? this.topToolbarNavPosition();
  });
  protected readonly effectiveTopToolbarSticky = computed(
    () => this.layoutConfigService.overrides().topToolbarSticky ?? this.topToolbarSticky()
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
  protected readonly effectiveSecondaryToolbarSticky = computed(
    () => this.layoutConfigService.overrides().secondaryToolbarSticky ?? this.secondaryToolbarSticky()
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
  protected readonly hasSecondaryToolbar = computed(
    () => this.effectiveShowNavIn() === 'secondaryToolbar' && this.navLinks().length > 0
  );
  protected readonly hasStickySecondaryToolbar = computed(
    () => this.hasSecondaryToolbar() && this.effectiveSecondaryToolbarSticky()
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
  protected readonly effectiveShowFooterLogo = computed(
    () => this.layoutConfigService.overrides().showFooterLogo ?? this.showFooterLogo()
  );
  protected readonly effectiveFooterUseWordMarkLogo = computed(
    () => this.layoutConfigService.overrides().footerUseWordMarkLogo ?? this.footerUseWordMarkLogo()
  );
  protected readonly effectiveFooterLogoColorMode = computed(
    () => this.layoutConfigService.overrides().footerLogoColorMode ?? this.footerLogoColorMode()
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
  protected readonly showCompactMobileLogo = computed(
    () =>
      this.effectiveUseWordMarkLogo() &&
      this.effectiveUseCompactLogoOnMobile() &&
      Boolean(this.wordMarkLogo()) &&
      Boolean(this.logo())
  );
  protected readonly activeFooterLogo = computed(() =>
    this.effectiveFooterUseWordMarkLogo() ? (this.wordMarkLogo() ?? this.logo()) : this.logo()
  );
  protected readonly hasFooterMeta = computed(
    () => (this.effectiveShowFooterLogo() && Boolean(this.activeFooterLogo())) || this.effectiveShowCopyright()
  );
  protected readonly currentPathname = signal(this.extractPathname(this.router.url));

  protected readonly visibleFooterLinks = computed(() =>
    this.footerLinks().filter((item) => {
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
    })
  );

  protected readonly hasFooterNav = computed(() => this.visibleFooterLinks().length > 0);
  protected readonly hasFooterLanguagePicker = computed(
    () => this.effectiveShowFooterLanguagePicker() && this.languageService.isMultiLanguage
  );
  protected readonly hasFooterContent = computed(
    () => this.hasFooterMeta() || this.hasFooterNav() || this.hasFooterLanguagePicker()
  );

  protected readonly hasVisibleLogo = computed(() => Boolean(this.activeTopToolbarLogo()));
  protected readonly showLogoInToolbarLeft = computed(
    () => this.hasVisibleLogo() && this.effectiveBrandPosition() === 'toolbar-left'
  );
  protected readonly showTitleInToolbarLeft = computed(() => this.effectiveBrandPosition() === 'toolbar-left');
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
    () => this.effectiveBrandPosition() === 'beside-content-container'
  );
  protected readonly hasBesideContentBrand = computed(
    () => this.showLogoInBesideContent() || this.showTitleInBesideContent()
  );
  protected readonly showLogoInContentContainerLeft = computed(
    () => this.hasVisibleLogo() && this.effectiveBrandPosition() === 'content-container-left'
  );
  protected readonly showTitleInContentContainerLeft = computed(
    () =>
      this.effectiveBrandPosition() === 'content-container-left' ||
      this.effectiveBrandPosition() === 'cross-content-container'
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
    if (!this.effectiveUseContentContainer()) {
      return false;
    }

    return this.hasBesideContentBrand() || this.hasContentContainerLeftBrand() || this.hasTopToolbarNav();
  });

  protected readonly homeRoute = computed(() => this.languageService.localizePath('/'));
  protected readonly siteTitle = computed(() => this.languageService.translate(this.siteConfig.titleKey));
  protected readonly opensInNewTabLabel = computed(() => this.languageService.translate('common.opensInNewTab'));
  protected readonly primaryNavLabel = computed(() => this.languageService.translate('nav.primary'));
  protected readonly footerNavLabel = computed(() => this.languageService.translate('nav.footer'));
  protected readonly settingsMenuLabel = computed(() => this.languageService.translate('settings.title'));
  protected readonly formattedCurrentYear = computed(() =>
    this.languageService.formatNumber(this.currentYear, { useGrouping: false })
  );
  protected readonly footerTranslationParams = computed(() => ({
    organization: this.languageService.translate(this.siteConfig.organizationNameKey)
  }));
  protected readonly copyrightText = computed(() =>
    this.languageService.translate('common.copyright', {
      year: this.formattedCurrentYear(),
      organization: this.footerTranslationParams().organization
    })
  );

  constructor() {
    if (!this.isBrowser) {
      return;
    }

    let resizeObserver: ResizeObserver | null = null;
    let rafId: number | null = null;

    const runMeasure = (): void => {
      if (rafId !== null && this.win && typeof this.win.cancelAnimationFrame === 'function') {
        this.win.cancelAnimationFrame(rafId);
        rafId = null;
      }

      this.measureBesideBrandFit();
      this.measureBrandTitleOverflow();
    };

    const scheduleRafMeasure = (): void => {
      if (this.win && typeof this.win.requestAnimationFrame === 'function') {
        if (rafId !== null) {
          this.win.cancelAnimationFrame(rafId);
        }
        rafId = this.win.requestAnimationFrame(() => {
          rafId = null;
          this.measureBesideBrandFit();
          this.measureBrandTitleOverflow();
        });
      } else {
        this.measureBesideBrandFit();
        this.measureBrandTitleOverflow();
      }
    };

    afterNextRender(() => {
      const hasResizeObserver = typeof ResizeObserver !== 'undefined';
      if (hasResizeObserver) {
        resizeObserver = new ResizeObserver(() => {
          scheduleRafMeasure();
        });
        this.observeBrandTitle(resizeObserver);
      } else {
        this.win?.addEventListener('resize', runMeasure, { passive: true });
      }

      runMeasure();

      const navPathSub = this.router.events
        .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
        .subscribe((event) => {
          this.currentPathname.set(this.extractPathname(event.urlAfterRedirects));
        });

      const dialogQuerySub = this.route.queryParamMap.subscribe((params) => {
        this.handleSettingsDialogQueryParams(params);
      });

      if ('fonts' in this.document) {
        void this.document.fonts.ready.then(() => {
          scheduleRafMeasure();
        });
      }

      this.destroyRef.onDestroy(() => {
        navPathSub.unsubscribe();
        dialogQuerySub.unsubscribe();
        resizeObserver?.disconnect();
        resizeObserver = null;
        if (!hasResizeObserver) {
          this.win?.removeEventListener('resize', runMeasure);
        }
        if (rafId !== null) {
          this.win?.cancelAnimationFrame(rafId);
          rafId = null;
        }
        this.clearLanguageScrollRestore();
      });
    });

    effect(() => {
      // Re-measure whenever language, layout inputs, or title elements change
      this.languageService.language();
      this.activeTopToolbarLogo();
      this.configuredBrandPosition();
      this.effectiveTitleMobileMode();
      this.effectiveUseContentContainer();
      this.effectiveShowNavIn();
      this.navLinks();
      this.effectiveTopNavPosition();
      this.effectiveShowLanguagePicker();
      this.effectiveShowColorModePicker();
      this.effectiveShowMoreMenu();
      const wrap = this.brandTitleWrap();
      const text = this.brandTitleText();

      if (resizeObserver && wrap && text) {
        resizeObserver.disconnect();
        this.observeBrandTitle(resizeObserver);
      }

      runMeasure();
    });
  }

  protected skipToMainContent(event: Event): void {
    const mainEl = this.mainContentRef()?.nativeElement;
    if (!mainEl) {
      return;
    }

    event.preventDefault();
    mainEl.focus();
    if (typeof mainEl.scrollIntoView === 'function') {
      mainEl.scrollIntoView({ block: 'start' });
    }
  }

  protected resolveExternalUrl(url: string): string {
    if (!url.includes('{lang}')) {
      return url;
    }
    return url.replaceAll('{lang}', encodeURIComponent(this.languageService.language()));
  }

  protected getExternalNavRel(rel?: string): string {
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

  protected selectLanguage(code: string): void {
    this.clearLanguageScrollRestore();

    if (code === this.languageService.language() || !isPlatformBrowser(this.platformId) || !this.win) {
      this.languageService.setLanguage(code);
      return;
    }

    const win = this.win;
    const selectEl = this.footerLanguageSelectRef()?.nativeElement as HTMLElement | undefined;
    const triggerTopBefore = selectEl?.getBoundingClientRect().top;
    const scrollXBefore = win.scrollX;
    const scrollYBefore = win.scrollY;

    const restoreScrollAndFocus = (): void => {
      if (selectEl && triggerTopBefore !== undefined && selectEl.isConnected) {
        const deltaY = selectEl.getBoundingClientRect().top - triggerTopBefore;
        if (Math.abs(deltaY) > 1 && typeof win.scrollTo === 'function') {
          win.scrollTo({ left: scrollXBefore, top: Math.max(0, win.scrollY + deltaY), behavior: 'instant' });
        }
        selectEl.focus({ preventScroll: true });
      } else if (Math.abs(win.scrollY - scrollYBefore) > 1 && typeof win.scrollTo === 'function') {
        win.scrollTo({ left: scrollXBefore, top: scrollYBefore, behavior: 'instant' });
      }
    };

    this.languageScrollRestoreSub = this.router.events
      .pipe(
        filter(
          (event) =>
            event instanceof NavigationEnd || event instanceof NavigationCancel || event instanceof NavigationError
        ),
        take(1)
      )
      .subscribe(() => {
        this.languageScrollRestoreSub = null;
        this.languageScrollRestoreTimer = setTimeout(() => {
          this.languageScrollRestoreTimer = null;
          if (typeof win.requestAnimationFrame === 'function') {
            this.languageScrollRestoreRafId = win.requestAnimationFrame(() => {
              this.languageScrollRestoreRafId = null;
              restoreScrollAndFocus();
            });
          } else {
            restoreScrollAndFocus();
          }
        }, 0);
      });

    this.languageService.setLanguage(code);

    if (!this.router.currentNavigation()) {
      this.languageScrollRestoreSub.unsubscribe();
      this.languageScrollRestoreSub = null;
    }

    if (typeof win.requestAnimationFrame === 'function') {
      this.languageScrollRestoreRafId = win.requestAnimationFrame(() => {
        restoreScrollAndFocus();
        this.languageScrollRestoreRafId = win.requestAnimationFrame(() => {
          this.languageScrollRestoreRafId = null;
          restoreScrollAndFocus();
        });
      });
    } else {
      restoreScrollAndFocus();
    }
  }

  private clearLanguageScrollRestore(): void {
    this.languageScrollRestoreSub?.unsubscribe();
    this.languageScrollRestoreSub = null;
    if (this.languageScrollRestoreTimer !== null) {
      clearTimeout(this.languageScrollRestoreTimer);
      this.languageScrollRestoreTimer = null;
    }
    if (this.languageScrollRestoreRafId !== null && this.win && typeof this.win.cancelAnimationFrame === 'function') {
      this.win.cancelAnimationFrame(this.languageScrollRestoreRafId);
      this.languageScrollRestoreRafId = null;
    }
  }

  protected isQueryOnlyPath(path: string): boolean {
    return path.trim().startsWith('?');
  }

  protected parseQueryParams(path: string): Partial<Record<string, string>> {
    return this.extractQueryParams(path) ?? {};
  }

  async openSettingsDialog(section?: SettingsDialogSection): Promise<void> {
    const { SettingsDialogComponent } = await import('@shared/components/settings-dialog/settings-dialog.component');
    if (
      Array.isArray(this.dialog.openDialogs) &&
      this.dialog.openDialogs.some((ref) => ref.componentInstance instanceof SettingsDialogComponent)
    ) {
      return;
    }
    this.dialog.open(SettingsDialogComponent, {
      width: 'min(480px, 92vw)',
      autoFocus: section ? false : 'first-tabbable',
      ...(section ? { data: { section } } : {})
    });
  }

  private handleSettingsDialogQueryParams(params: ParamMap): void {
    const openDialog = params.get(SETTINGS_DIALOG_QUERY_PARAM)?.trim().toLowerCase();
    if (openDialog !== SETTINGS_DIALOG_QUERY_VALUE) {
      return;
    }

    const rawSection = params.get(SETTINGS_DIALOG_SECTION_QUERY_PARAM)?.trim().toLowerCase();
    const section = isSettingsDialogSection(rawSection) ? rawSection : undefined;

    const urlTree = this.router.parseUrl(this.router.url);
    urlTree.queryParams = Object.fromEntries(
      Object.entries(urlTree.queryParams).filter(
        ([key]) => key !== SETTINGS_DIALOG_QUERY_PARAM && key !== SETTINGS_DIALOG_SECTION_QUERY_PARAM
      )
    );
    void this.router.navigateByUrl(urlTree, { replaceUrl: true });

    void this.openSettingsDialog(section);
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

  private observeBrandTitle(observer: ResizeObserver): void {
    const topbarEl = this.topbarRef()?.nativeElement as HTMLElement | undefined;
    const wrapEl = this.brandTitleWrap()?.nativeElement;
    const textEl = this.brandTitleText()?.nativeElement;
    if (topbarEl) {
      observer.observe(topbarEl);
    }
    if (wrapEl) {
      observer.observe(wrapEl);
    }
    if (textEl) {
      observer.observe(textEl);
    }
  }

  private measureBesideBrandFit(): void {
    const configured = this.configuredBrandPosition();
    if (
      !this.effectiveUseContentContainer() ||
      (configured !== 'beside-content-container' && configured !== 'cross-content-container')
    ) {
      this.besideBrandFits.set(true);
      return;
    }

    const topbarEl = this.topbarRef()?.nativeElement as HTMLElement | undefined;
    const topbarWidth = topbarEl ? Math.floor(topbarEl.getBoundingClientRect().width || topbarEl.clientWidth) : 0;
    if (topbarWidth <= 0) {
      this.besideBrandFits.set(true);
      return;
    }

    const contentMaxWidth = this.getContentMaxWidth();
    // Below the desktop beside-brand 3-column grid breakpoint (1440px), topbar renders as a single flex row so SSR/hydration stay identical without re-mounting brand DOM or shifting laptops.
    if (topbarWidth < Math.max(contentMaxWidth, BESIDE_BRAND_DESKTOP_GRID_MIN_WIDTH_PX)) {
      this.besideBrandFits.set(true);
      return;
    }

    const availableGutter = (topbarWidth - contentMaxWidth) / 2 - BESIDE_BRAND_GUTTER_BUFFER_PX;

    const logoWidth = this.hasVisibleLogo() ? (this.activeTopToolbarLogo()?.width ?? 0) : 0;
    let requiredWidth = logoWidth;

    if (configured === 'beside-content-container') {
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

    if (this.effectiveTitleMobileMode() !== 'marquee' || !wrapEl || !textEl) {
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
}
