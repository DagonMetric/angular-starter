import { BreakpointObserver } from '@angular/cdk/layout';
import { NgOptimizedImage } from '@angular/common';
import { Component, DestroyRef, afterNextRender, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatListItem, MatListItemIcon, MatListItemTitle, MatNavList } from '@angular/material/list';
import { MatSidenav, MatSidenavContainer, MatSidenavContent } from '@angular/material/sidenav';
import { MatToolbar } from '@angular/material/toolbar';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

import { LanguageService } from '@core/services/language/language.service';
import { LocalizedRoutePipe } from '@core/services/language/localized-route.pipe';
import { SITE_CONFIG } from '@core/tokens/site-config.token';
import { AppearanceSettingsDrawerComponent } from '@shared/components/appearance-settings-drawer/appearance-settings-drawer.component';
import { ColorModeSwitcherComponent } from '@shared/components/color-mode-switcher/color-mode-switcher.component';
import { LanguageSwitcherComponent } from '@shared/components/language-switcher/language-switcher.component';
import { SiteFooterComponent } from '@shared/components/site-footer/site-footer.component';
import { TextSizeSwitcherComponent } from '@shared/components/text-size-switcher/text-size-switcher.component';

const TABLET_UP_BREAKPOINT = '(min-width: 600px)';

@Component({
  selector: 'app-nav-rail-layout',
  imports: [
    NgOptimizedImage,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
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
  templateUrl: './nav-rail-layout.component.html',
  styleUrl: './nav-rail-layout.component.scss'
})
export class NavRailLayoutComponent {
  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);

  protected readonly siteConfig = inject(SITE_CONFIG);
  protected readonly languageService = inject(LanguageService);

  protected readonly showRail = signal(false);
  protected readonly mobileDrawerOpen = signal(false);
  protected readonly settingsDrawerOpen = signal(false);

  constructor() {
    afterNextRender(() => {
      this.breakpointObserver
        .observe(TABLET_UP_BREAKPOINT)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((state) => {
          this.showRail.set(state.matches);
          if (state.matches) {
            this.mobileDrawerOpen.set(false);
          }
        });
    });

    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => {
        this.mobileDrawerOpen.set(false);
      });
  }

  protected toggleMobileDrawer(): void {
    this.mobileDrawerOpen.update((open) => !open);
  }

  protected toggleSettingsDrawer(): void {
    this.settingsDrawerOpen.update((open) => !open);
  }

  protected closeSettingsDrawer(): void {
    this.settingsDrawerOpen.set(false);
  }
}
