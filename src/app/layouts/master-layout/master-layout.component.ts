import { DOCUMENT, NgComponentOutlet, NgOptimizedImage, isPlatformBrowser } from '@angular/common';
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
  output,
  signal,
  viewChild
} from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatDialog, MatDialogConfig } from '@angular/material/dialog';
import { MatDivider } from '@angular/material/divider';
import { MatIcon } from '@angular/material/icon';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import { MatToolbar } from '@angular/material/toolbar';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { LanguageService } from '@core/services/language/language.service';
import { LocalizedRoutePipe } from '@core/services/language/localized-route.pipe';
import { WINDOW } from '@core/tokens/browser-tokens';
import { SITE_CONFIG, type SiteNavItem } from '@core/tokens/site-config.token';
import {
  TOPBAR_CONFIG,
  type TopbarBrandPosition,
  type TopbarMoreMenuActionItem,
  type TopbarMoreMenuCheckboxItem,
  type TopbarMoreMenuDialogItem,
  type TopbarMoreMenuItem,
  type TopbarMoreMenuToggleItem,
  type TopbarNavPosition,
  type TopbarSiteTitleMobileMode
} from '@core/tokens/topbar-config.token';
import { ColorModeSwitcherComponent } from '@shared/components/color-mode-switcher/color-mode-switcher.component';
import { LanguageSwitcherComponent } from '@shared/components/language-switcher/language-switcher.component';
import { SettingsDialogComponent } from '@shared/components/settings-dialog/settings-dialog.component';
import { SiteFooterComponent } from '@shared/components/site-footer/site-footer.component';
import { TextSizeSwitcherComponent } from '@shared/components/text-size-switcher/text-size-switcher.component';

const MARQUEE_EDGE_BUFFER_PX = 4;

@Component({
  selector: 'app-master-layout',
  imports: [
    NgComponentOutlet,
    NgOptimizedImage,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    MatButton,
    MatCheckbox,
    MatDivider,
    MatIconButton,
    MatIcon,
    MatMenu,
    MatMenuItem,
    MatMenuTrigger,
    MatSlideToggle,
    MatToolbar,
    LocalizedRoutePipe,
    LanguageSwitcherComponent,
    ColorModeSwitcherComponent,
    TextSizeSwitcherComponent,
    SiteFooterComponent
  ],
  templateUrl: './master-layout.component.html',
  styleUrl: './master-layout.component.scss'
})
export class MasterLayoutComponent {
  private readonly dialog = inject(MatDialog);
  private readonly topbarConfig = inject(TOPBAR_CONFIG);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);
  private readonly win = inject(WINDOW);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly siteConfig = inject(SITE_CONFIG);
  protected readonly languageService = inject(LanguageService);

  readonly brandPosition = input<TopbarBrandPosition, TopbarBrandPosition | undefined>(
    this.topbarConfig.brandPosition,
    { transform: (v) => v ?? this.topbarConfig.brandPosition }
  );
  readonly showSiteTitle = input<boolean, boolean | undefined>(this.topbarConfig.showSiteTitle, {
    transform: (v) => v ?? this.topbarConfig.showSiteTitle
  });
  readonly siteTitleMobileMode = input<TopbarSiteTitleMobileMode, TopbarSiteTitleMobileMode | undefined>(
    this.topbarConfig.siteTitleMobileMode,
    { transform: (v) => v ?? this.topbarConfig.siteTitleMobileMode }
  );
  readonly showMainNav = input<boolean, boolean | undefined>(this.topbarConfig.showMainNav, {
    transform: (v) => v ?? this.topbarConfig.showMainNav
  });
  readonly mainNavItems = input<readonly SiteNavItem[], readonly SiteNavItem[] | undefined>(
    this.topbarConfig.mainNavItems ?? this.siteConfig.navigation,
    { transform: (v) => v ?? this.topbarConfig.mainNavItems ?? this.siteConfig.navigation }
  );
  readonly mainNavPosition = input<TopbarNavPosition, TopbarNavPosition | undefined>(
    this.topbarConfig.mainNavPosition,
    { transform: (v) => v ?? this.topbarConfig.mainNavPosition }
  );
  readonly showMainNavIcons = input<boolean, boolean | undefined>(this.topbarConfig.showMainNavIcons, {
    transform: (v) => v ?? this.topbarConfig.showMainNavIcons
  });
  readonly showLanguagePicker = input<boolean, boolean | undefined>(this.topbarConfig.showLanguagePicker, {
    transform: (v) => v ?? this.topbarConfig.showLanguagePicker
  });
  readonly showColorModePicker = input<boolean, boolean | undefined>(this.topbarConfig.showColorModePicker, {
    transform: (v) => v ?? this.topbarConfig.showColorModePicker
  });
  readonly showTextSizePicker = input<boolean, boolean | undefined>(this.topbarConfig.showTextSizePicker, {
    transform: (v) => v ?? this.topbarConfig.showTextSizePicker
  });
  readonly moreMenuItems = input<readonly TopbarMoreMenuItem[], readonly TopbarMoreMenuItem[] | undefined>(
    this.topbarConfig.moreMenuItems,
    { transform: (v) => v ?? this.topbarConfig.moreMenuItems }
  );

  readonly moreMenuItemSelected = output<TopbarMoreMenuItem>();

  private readonly topbarRef = viewChild('topbar', { read: ElementRef });
  private readonly brandTitleWrap = viewChild<ElementRef<HTMLElement>>('brandTitleWrap');
  private readonly brandTitleText = viewChild<ElementRef<HTMLElement>>('brandTitleText');

  protected readonly brandTitleOverflowPx = signal(0);
  protected readonly isBrandTitleMarqueeActive = computed(
    () => this.showSiteTitle() && this.siteTitleMobileMode() === 'marquee' && this.brandTitleOverflowPx() > 0
  );

  protected readonly useContainedGrid = computed(() => {
    const pos = this.mainNavPosition();
    return pos === 'content-container-left' || pos === 'center' || pos === 'content-container-right';
  });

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
      this.showSiteTitle();
      this.siteTitleMobileMode();
      this.brandPosition();
      this.showMainNav();
      this.mainNavItems();
      this.mainNavPosition();
      this.showLanguagePicker();
      this.showColorModePicker();
      this.showTextSizePicker();
      const wrap = this.brandTitleWrap();
      const text = this.brandTitleText();

      if (resizeObserver && wrap && text) {
        resizeObserver.disconnect();
        this.observeBrandTitle(resizeObserver);
      }

      scheduleMeasure();
    });
  }

  protected resolveDialogItemLabel(item: TopbarMoreMenuDialogItem): string {
    if (item.labelKey) {
      return this.languageService.translate(item.labelKey);
    }

    if (item.dialog === 'settings') {
      const settingsKey = this.siteConfig.labels?.settingsTitleKey ?? 'labels.siteSettings';
      return this.languageService.translate(settingsKey);
    }

    return item.id;
  }

  protected onLinkItemClick(item: TopbarMoreMenuItem): void {
    this.moreMenuItemSelected.emit(item);
  }

  protected onActionItemClick(item: TopbarMoreMenuActionItem): void {
    item.onClick();
    this.moreMenuItemSelected.emit(item);
  }

  protected async onDialogItemClick(item: TopbarMoreMenuDialogItem): Promise<void> {
    const config = Object.assign(
      new MatDialogConfig(),
      {
        width: 'min(480px, 92vw)',
        autoFocus: 'first-tabbable'
      },
      item.dialogConfig
    );

    if (item.dialog === 'settings') {
      this.dialog.open(SettingsDialogComponent, config);
    } else if (item.component) {
      this.dialog.open(item.component, config);
    } else if (item.loadComponent) {
      const componentType = await item.loadComponent();
      this.dialog.open(componentType, config);
    }

    this.moreMenuItemSelected.emit(item);
  }

  protected onToggleItemChange(item: TopbarMoreMenuToggleItem, checked: boolean): void {
    item.onToggle(checked);
    this.moreMenuItemSelected.emit(item);
  }

  protected onCheckboxItemChange(item: TopbarMoreMenuCheckboxItem, checked: boolean): void {
    item.onChange(checked);
    this.moreMenuItemSelected.emit(item);
  }

  protected stopMenuClose(event: Event): void {
    event.stopPropagation();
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

    if (!this.showSiteTitle() || this.siteTitleMobileMode() !== 'marquee' || !wrapEl || !textEl) {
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
