import { DOCUMENT, NgOptimizedImage, isPlatformBrowser } from '@angular/common';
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
import { MatIcon } from '@angular/material/icon';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatToolbar } from '@angular/material/toolbar';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { ColorModeService } from '@core/services/color-mode/color-mode.service';
import { CookieConsentService } from '@core/services/cookie-consent/cookie-consent.service';
import { LanguageService } from '@core/services/language/language.service';
import { LocalizedRoutePipe } from '@core/services/language/localized-route.pipe';
import { WINDOW } from '@core/tokens/browser-tokens';
import {
  DEFAULT_FOOTER_CONFIG,
  DEFAULT_TOP_TOOLBAR_CONFIG,
  type FooterLinksPosition,
  type FooterLogoColorMode,
  SITE_CONFIG,
  type SiteFooterConfig,
  type SiteFooterLink,
  type SiteLogo,
  type SiteNavItem,
  type TopToolbarConfig,
  type TopToolbarItemPosition,
  type TopToolbarNavPosition,
  type TopToolbarTitleMobileMode,
  type TopToolbarTitlePosition
} from '@core/tokens/site-config.token';
import { ColorModeSwitcherComponent } from '@shared/components/color-mode-switcher/color-mode-switcher.component';
import { CookieConsentComponent } from '@shared/components/cookie-consent/cookie-consent.component';
import { LanguageSwitcherComponent } from '@shared/components/language-switcher/language-switcher.component';
import { RouteLoadingBarComponent } from '@shared/components/route-loading-bar/route-loading-bar.component';
import { TextSizeSwitcherComponent } from '@shared/components/text-size-switcher/text-size-switcher.component';

import { environment } from '../../../environments/environment';
import { MasterLayoutConfigService } from './master-layout-config.service';

const MARQUEE_EDGE_BUFFER_PX = 4;

@Component({
  selector: 'app-master-layout',
  imports: [
    NgOptimizedImage,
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
    LocalizedRoutePipe,
    LanguageSwitcherComponent,
    ColorModeSwitcherComponent,
    TextSizeSwitcherComponent,
    RouteLoadingBarComponent,
    CookieConsentComponent
  ],
  templateUrl: './master-layout.component.html',
  styleUrl: './master-layout.component.scss'
})
export class MasterLayoutComponent {
  private readonly dialog = inject(MatDialog);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);
  private readonly win = inject(WINDOW);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly siteConfig = inject(SITE_CONFIG);
  protected readonly languageService = inject(LanguageService);
  protected readonly colorModeService = inject(ColorModeService);
  protected readonly cookieConsentService = inject(CookieConsentService);
  private readonly layoutConfigService = inject(MasterLayoutConfigService);

  private readonly defaultUseContentContainer = this.siteConfig.layout?.useContentContainer ?? true;
  private readonly defaultLogo = this.siteConfig.layout?.logo;
  private readonly defaultWordMarkLogo = this.siteConfig.layout?.wordMarkLogo;
  private readonly topToolbarConfig: TopToolbarConfig = {
    ...DEFAULT_TOP_TOOLBAR_CONFIG,
    ...this.siteConfig.layout?.topToolbar
  };
  private readonly footerConfig: SiteFooterConfig = {
    ...DEFAULT_FOOTER_CONFIG,
    ...this.siteConfig.layout?.footer
  };

  protected readonly isBrowser = isPlatformBrowser(this.platformId);
  protected readonly currentYear = new Date().getUTCFullYear();
  protected readonly appVersion = environment.appVersion;

  readonly useContentContainer = input<boolean, boolean | undefined>(this.defaultUseContentContainer, {
    transform: (v) => v ?? this.defaultUseContentContainer
  });
  readonly logo = input<SiteLogo | undefined, SiteLogo | undefined>(this.defaultLogo, {
    transform: (v) => v ?? this.defaultLogo
  });
  readonly wordMarkLogo = input<SiteLogo | undefined, SiteLogo | undefined>(this.defaultWordMarkLogo, {
    transform: (v) => v ?? this.defaultWordMarkLogo
  });
  readonly useWordMarkLogo = input<boolean, boolean | undefined>(this.topToolbarConfig.useWordMarkLogo, {
    transform: (v) => v ?? this.topToolbarConfig.useWordMarkLogo
  });
  readonly logoPosition = input<TopToolbarItemPosition, TopToolbarItemPosition | undefined>(
    this.topToolbarConfig.logoPosition,
    { transform: (v) => v ?? this.topToolbarConfig.logoPosition }
  );
  readonly titlePosition = input<TopToolbarTitlePosition, TopToolbarTitlePosition | undefined>(
    this.topToolbarConfig.titlePosition,
    { transform: (v) => v ?? this.topToolbarConfig.titlePosition }
  );
  readonly titleMobileMode = input<TopToolbarTitleMobileMode, TopToolbarTitleMobileMode | undefined>(
    this.topToolbarConfig.titleMobileMode,
    { transform: (v) => v ?? this.topToolbarConfig.titleMobileMode }
  );
  readonly showMainNav = input<boolean, boolean | undefined>(this.topToolbarConfig.showMainNav, {
    transform: (v) => v ?? this.topToolbarConfig.showMainNav
  });
  readonly mainNavItems = input<readonly SiteNavItem[], readonly SiteNavItem[] | undefined>(
    this.topToolbarConfig.mainNavItems ?? this.siteConfig.mainNavLinks,
    { transform: (v) => v ?? this.topToolbarConfig.mainNavItems ?? this.siteConfig.mainNavLinks }
  );
  readonly mainNavPosition = input<TopToolbarNavPosition, TopToolbarNavPosition | undefined>(
    this.topToolbarConfig.mainNavPosition,
    { transform: (v) => v ?? this.topToolbarConfig.mainNavPosition }
  );
  readonly showMainNavIcons = input<boolean, boolean | undefined>(this.topToolbarConfig.showMainNavIcons, {
    transform: (v) => v ?? this.topToolbarConfig.showMainNavIcons
  });
  readonly showLanguagePicker = input<boolean, boolean | undefined>(this.topToolbarConfig.showLanguagePicker, {
    transform: (v) => v ?? this.topToolbarConfig.showLanguagePicker
  });
  readonly showColorModePicker = input<boolean, boolean | undefined>(this.topToolbarConfig.showColorModePicker, {
    transform: (v) => v ?? this.topToolbarConfig.showColorModePicker
  });
  readonly showTextSizePicker = input<boolean, boolean | undefined>(this.topToolbarConfig.showTextSizePicker, {
    transform: (v) => v ?? this.topToolbarConfig.showTextSizePicker
  });
  readonly showMoreMenu = input<boolean, boolean | undefined>(this.topToolbarConfig.showMoreMenu, {
    transform: (v) => v ?? this.topToolbarConfig.showMoreMenu
  });
  readonly showFooter = input<boolean, boolean | undefined>(this.footerConfig.showFooter, {
    transform: (v) => v ?? this.footerConfig.showFooter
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
  readonly showCookieSettingsLink = input<boolean, boolean | undefined>(this.footerConfig.showCookieSettingsLink, {
    transform: (v) => v ?? this.footerConfig.showCookieSettingsLink
  });
  readonly showAppVersion = input<boolean, boolean | undefined>(this.footerConfig.showAppVersion, {
    transform: (v) => v ?? this.footerConfig.showAppVersion
  });
  readonly footerLinksPosition = input<FooterLinksPosition, FooterLinksPosition | undefined>(
    this.footerConfig.linksPosition,
    { transform: (v) => v ?? this.footerConfig.linksPosition }
  );
  readonly footerLinks = input<readonly SiteFooterLink[], readonly SiteFooterLink[] | undefined>(
    this.footerConfig.links,
    { transform: (v) => v ?? this.footerConfig.links }
  );

  private readonly topbarRef = viewChild('topbar', { read: ElementRef });
  private readonly mainContentRef = viewChild<ElementRef<HTMLElement>>('mainContent');
  private readonly brandTitleWrap = viewChild<ElementRef<HTMLElement>>('brandTitleWrap');
  private readonly brandTitleText = viewChild<ElementRef<HTMLElement>>('brandTitleText');

  protected readonly effectiveUseContentContainer = computed(
    () => this.layoutConfigService.overrides().useContentContainer ?? this.useContentContainer()
  );
  protected readonly effectiveUseWordMarkLogo = computed(
    () => this.layoutConfigService.overrides().useWordMarkLogo ?? this.useWordMarkLogo()
  );
  protected readonly effectiveLogoPosition = computed<TopToolbarItemPosition>(() => {
    const pos = this.layoutConfigService.overrides().logoPosition ?? this.logoPosition();
    if (!this.effectiveUseContentContainer()) {
      return pos === 'none' ? 'none' : 'toolbar-left';
    }
    return pos;
  });
  protected readonly effectiveTitlePosition = computed<TopToolbarTitlePosition>(() => {
    const pos = this.layoutConfigService.overrides().titlePosition ?? this.titlePosition();
    if (!this.effectiveUseContentContainer()) {
      return pos === 'none' ? 'none' : 'toolbar-left';
    }
    return pos;
  });
  protected readonly effectiveTitleMobileMode = computed(
    () => this.layoutConfigService.overrides().titleMobileMode ?? this.titleMobileMode()
  );
  protected readonly effectiveShowMainNav = computed(
    () => this.layoutConfigService.overrides().showMainNav ?? this.showMainNav()
  );
  protected readonly effectiveMainNavPosition = computed<TopToolbarNavPosition>(() => {
    if (!this.effectiveUseContentContainer()) {
      return 'toolbar-left';
    }
    return this.layoutConfigService.overrides().mainNavPosition ?? this.mainNavPosition();
  });
  protected readonly effectiveShowMainNavIcons = computed(
    () => this.layoutConfigService.overrides().showMainNavIcons ?? this.showMainNavIcons()
  );
  protected readonly effectiveShowLanguagePicker = computed(
    () => this.layoutConfigService.overrides().showLanguagePicker ?? this.showLanguagePicker()
  );
  protected readonly effectiveShowColorModePicker = computed(
    () => this.layoutConfigService.overrides().showColorModePicker ?? this.showColorModePicker()
  );
  protected readonly effectiveShowTextSizePicker = computed(
    () => this.layoutConfigService.overrides().showTextSizePicker ?? this.showTextSizePicker()
  );
  protected readonly effectiveShowMoreMenu = computed(
    () => this.layoutConfigService.overrides().showMoreMenu ?? this.showMoreMenu()
  );
  protected readonly effectiveShowFooter = computed(
    () => this.layoutConfigService.overrides().showFooter ?? this.showFooter()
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
  protected readonly effectiveShowCookieSettingsLink = computed(
    () => this.layoutConfigService.overrides().showCookieSettingsLink ?? this.showCookieSettingsLink()
  );
  protected readonly effectiveShowAppVersion = computed(
    () => this.layoutConfigService.overrides().showAppVersion ?? this.showAppVersion()
  );
  protected readonly effectiveFooterLinksPosition = computed(
    () => this.layoutConfigService.overrides().footerLinksPosition ?? this.footerLinksPosition()
  );

  protected readonly activeTopToolbarLogo = computed(() =>
    this.effectiveUseWordMarkLogo() ? (this.wordMarkLogo() ?? this.logo()) : this.logo()
  );
  protected readonly activeFooterLogo = computed(() =>
    this.effectiveFooterUseWordMarkLogo() ? (this.wordMarkLogo() ?? this.logo()) : this.logo()
  );

  protected readonly showLogo = computed(
    () => Boolean(this.activeTopToolbarLogo()) && this.effectiveLogoPosition() !== 'none'
  );
  protected readonly showTitle = computed(() => this.effectiveTitlePosition() !== 'none');
  protected readonly hasToolbarLeftBrand = computed(
    () =>
      (this.showLogo() && this.effectiveLogoPosition() === 'toolbar-left') ||
      (this.showTitle() && this.effectiveTitlePosition() === 'toolbar-left')
  );
  protected readonly hasBesideContentBrand = computed(
    () =>
      (this.showLogo() && this.effectiveLogoPosition() === 'beside-content-container') ||
      (this.showTitle() && this.effectiveTitlePosition() === 'beside-content-container')
  );

  protected readonly brandTitleOverflowPx = signal(0);
  protected readonly isBrandTitleMarqueeActive = computed(
    () => this.showTitle() && this.effectiveTitleMobileMode() === 'marquee' && this.brandTitleOverflowPx() > 0
  );

  protected readonly useContainedGrid = computed(() => {
    if (!this.effectiveUseContentContainer()) {
      return false;
    }

    if (this.effectiveTitlePosition() === 'content-container-left') {
      return true;
    }

    const pos = this.effectiveMainNavPosition();
    return pos === 'content-container-left' || pos === 'center' || pos === 'content-container-right';
  });

  protected readonly settingsMenuLabel = computed(() => this.languageService.translate('settings.title'));

  constructor() {
    let resizeObserver: ResizeObserver | null = null;
    let rafId: number | null = null;

    const scheduleMeasure = (): void => {
      if (!isPlatformBrowser(this.platformId)) {
        return;
      }

      this.measureBrandTitleOverflow();

      if (this.win && typeof this.win.requestAnimationFrame === 'function') {
        if (rafId !== null) {
          this.win.cancelAnimationFrame(rafId);
        }
        rafId = this.win.requestAnimationFrame(() => {
          rafId = null;
          this.measureBrandTitleOverflow();
        });
      }
    };

    afterNextRender(() => {
      if (!isPlatformBrowser(this.platformId)) {
        return;
      }

      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => {
          this.measureBrandTitleOverflow();
        });
        this.observeBrandTitle(resizeObserver);
      }

      const onWindowResize = (): void => {
        scheduleMeasure();
      };

      this.win?.addEventListener('resize', onWindowResize, { passive: true });
      scheduleMeasure();

      if ('fonts' in this.document) {
        void this.document.fonts.ready.then(() => {
          scheduleMeasure();
        });
      }

      this.destroyRef.onDestroy(() => {
        resizeObserver?.disconnect();
        resizeObserver = null;
        this.win?.removeEventListener('resize', onWindowResize);
        if (rafId !== null) {
          this.win?.cancelAnimationFrame(rafId);
          rafId = null;
        }
      });
    });

    effect(() => {
      // Re-measure whenever language, layout inputs, or title elements change
      this.languageService.language();
      this.activeTopToolbarLogo();
      this.effectiveLogoPosition();
      this.effectiveTitlePosition();
      this.effectiveTitleMobileMode();
      this.effectiveUseContentContainer();
      this.effectiveShowMainNav();
      this.mainNavItems();
      this.effectiveMainNavPosition();
      this.effectiveShowLanguagePicker();
      this.effectiveShowColorModePicker();
      this.effectiveShowTextSizePicker();
      this.effectiveShowMoreMenu();
      const wrap = this.brandTitleWrap();
      const text = this.brandTitleText();

      if (resizeObserver && wrap && text) {
        resizeObserver.disconnect();
        this.observeBrandTitle(resizeObserver);
      }

      scheduleMeasure();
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

  protected async openSettingsDialog(): Promise<void> {
    const { SettingsDialogComponent } = await import('@shared/components/settings-dialog/settings-dialog.component');
    this.dialog.open(SettingsDialogComponent, {
      width: 'min(480px, 92vw)',
      autoFocus: 'first-tabbable'
    });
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

  private measureBrandTitleOverflow(): void {
    const wrapEl = this.brandTitleWrap()?.nativeElement;
    const textEl = this.brandTitleText()?.nativeElement;

    if (!this.showTitle() || this.effectiveTitleMobileMode() !== 'marquee' || !wrapEl || !textEl) {
      this.brandTitleOverflowPx.set(0);
      wrapEl?.style.removeProperty('--app-brand-marquee-offset');
      wrapEl?.style.removeProperty('--app-brand-marquee-duration');
      return;
    }

    const wrapRectWidth = wrapEl.getBoundingClientRect().width;
    const availableWidth = Math.floor(wrapRectWidth > 0 ? wrapRectWidth : wrapEl.clientWidth);
    const contentWidth = Math.ceil(
      Math.max(wrapEl.scrollWidth, textEl.scrollWidth, textEl.getBoundingClientRect().width)
    );
    const rawOverflow = availableWidth > 0 ? contentWidth - availableWidth : 0;
    const overflow = rawOverflow > 1 ? rawOverflow + MARQUEE_EDGE_BUFFER_PX : 0;

    this.brandTitleOverflowPx.set(overflow);

    if (overflow > 0) {
      const durationSeconds = Math.max(4, Math.min(12, Math.round(overflow / 18) + 3));
      wrapEl.style.setProperty('--app-brand-marquee-offset', `-${String(overflow)}px`);
      wrapEl.style.setProperty('--app-brand-marquee-duration', `${String(durationSeconds)}s`);
    } else {
      wrapEl.style.removeProperty('--app-brand-marquee-offset');
      wrapEl.style.removeProperty('--app-brand-marquee-duration');
    }
  }
}
