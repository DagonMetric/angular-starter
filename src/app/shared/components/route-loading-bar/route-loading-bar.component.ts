import { isPlatformBrowser } from '@angular/common';
import { Component, PLATFORM_ID, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { LanguageService } from '@core/services/language/language.service';

/**
 * Perceptual delay before displaying the top navigation progress bar so immediate
 * cached route transitions complete without visual flicker (matches angular.dev).
 */
export const ROUTE_LOADING_BAR_DELAY_MS = 30;

@Component({
  selector: 'app-route-loading-bar',
  template: `
    @if (isLoading()) {
      <div
        class="route-loading-bar no-print"
        role="progressbar"
        [attr.aria-label]="languageService.translate('common.loadingPage')"
      >
        <div class="route-loading-bar__indicator"></div>
      </div>
    }
  `,
  styles: `
    .route-loading-bar {
      position: fixed;
      inset-block-start: 0;
      inset-inline: 0;
      z-index: calc(var(--app-z-header) + 1);
      height: 3px;
      overflow: hidden;
      pointer-events: none;
      background-color: color-mix(in srgb, var(--mat-sys-primary) 20%, transparent);
    }

    .route-loading-bar__indicator {
      width: 40%;
      height: 100%;
      border-radius: var(--app-radius-pill);
      background-color: var(--mat-sys-primary);
      will-change: transform;
      animation: app-route-loading-slide 1.1s cubic-bezier(0.4, 0, 0.2, 1) infinite;
    }

    @keyframes app-route-loading-slide {
      0% {
        transform: translateX(-100%);
      }

      100% {
        transform: translateX(350%);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .route-loading-bar__indicator {
        width: 100%;
        animation: none;
      }
    }

    @media (forced-colors: active) {
      .route-loading-bar {
        background-color: Canvas;
        border-bottom: 1px solid CanvasText;
      }

      .route-loading-bar__indicator {
        forced-color-adjust: none;
        background-color: Highlight;
      }
    }
  `
})
export class RouteLoadingBarComponent {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly router = inject(Router);

  protected readonly languageService = inject(LanguageService);

  private readonly isLoadingSignal = signal(false);

  readonly isLoading = this.isLoadingSignal.asReadonly();

  constructor() {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    effect((onCleanup) => {
      if (!this.router.currentNavigation()) {
        this.isLoadingSignal.set(false);
        return;
      }

      const timeoutId = setTimeout(() => {
        this.isLoadingSignal.set(true);
      }, ROUTE_LOADING_BAR_DELAY_MS);

      onCleanup(() => {
        clearTimeout(timeoutId);
        this.isLoadingSignal.set(false);
      });
    });
  }
}
