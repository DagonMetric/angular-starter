import { BreakpointObserver } from '@angular/cdk/layout';
import { NgOptimizedImage } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatListItem, MatListItemIcon, MatListItemTitle, MatNavList } from '@angular/material/list';
import { MatSidenav, MatSidenavContainer, MatSidenavContent } from '@angular/material/sidenav';
import { MatToolbar } from '@angular/material/toolbar';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

import { LanguageService } from '@core/services/language/language.service';
import { LocalizedRoutePipe } from '@core/services/language/localized-route.pipe';
import { SITE_CONFIG } from '@core/tokens/site-config.token';
import { AppearanceSettingsDrawerComponent } from '@shared/components/appearance-settings-drawer/appearance-settings-drawer.component';
import { ColorModeSwitcherComponent } from '@shared/components/color-mode-switcher/color-mode-switcher.component';
import { LanguageSwitcherComponent } from '@shared/components/language-switcher/language-switcher.component';
import { SiteFooterComponent } from '@shared/components/site-footer/site-footer.component';
import { TextSizeSwitcherComponent } from '@shared/components/text-size-switcher/text-size-switcher.component';

const DESKTOP_BREAKPOINT = '(min-width: 1024px)';

@Component({
  selector: 'app-topbar-drawer-layout',
  imports: [
    NgOptimizedImage,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    MatButton,
    MatIconButton,
    MatIcon,
    MatListItem,
    MatListItemIcon,
    MatListItemTitle,
    MatNavList,
    MatSidenav,
    MatSidenavContainer,
    MatSidenavContent,
    MatToolbar,
    LocalizedRoutePipe,
    AppearanceSettingsDrawerComponent,
    LanguageSwitcherComponent,
    ColorModeSwitcherComponent,
    TextSizeSwitcherComponent,
    SiteFooterComponent
  ],
  templateUrl: './topbar-drawer-layout.component.html',
  styleUrl: './topbar-drawer-layout.component.scss'
})
export class TopbarDrawerLayoutComponent {
  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly siteConfig = inject(SITE_CONFIG);
  protected readonly languageService = inject(LanguageService);

  protected readonly isDesktop = signal(false);
  protected readonly drawerOpen = signal(false);
  protected readonly settingsDrawerOpen = signal(false);
  protected readonly secondaryHeaderKey = signal<string | null>(this.readSecondaryHeaderKey());

  protected readonly drawerMode = computed(() => (this.isDesktop() ? 'side' : 'over'));

  constructor() {
    this.breakpointObserver
      .observe(DESKTOP_BREAKPOINT)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((state) => {
        this.isDesktop.set(state.matches);
        if (!state.matches) {
          this.drawerOpen.set(false);
        }
      });

    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => {
        this.secondaryHeaderKey.set(this.readSecondaryHeaderKey());
        if (!this.isDesktop()) {
          this.drawerOpen.set(false);
        }
      });
  }

  protected toggleDrawer(): void {
    this.drawerOpen.update((open) => !open);
  }

  protected toggleSettingsDrawer(): void {
    this.settingsDrawerOpen.update((open) => !open);
  }

  protected closeSettingsDrawer(): void {
    this.settingsDrawerOpen.set(false);
  }

  protected closeDrawerOnMobile(): void {
    if (!this.isDesktop()) {
      this.drawerOpen.set(false);
    }
  }

  private readSecondaryHeaderKey(): string | null {
    let current: ActivatedRoute | null = this.route;
    while (current.firstChild) {
      current = current.firstChild;
    }

    const key: unknown = current.snapshot.data['secondaryHeaderKey'];
    return typeof key === 'string' && key.length > 0 ? key : null;
  }
}
