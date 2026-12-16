import { isPlatformBrowser } from '@angular/common';
import {
  DOCUMENT,
  DestroyRef,
  PLATFORM_ID,
  Service,
  type Type,
  inject,
  reflectComponentType,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { type ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

import type { LogEventParams, PageViewEventParams } from '@core/services/logger/logger.models';
import { LoggerService } from '@core/services/logger/logger.service';
import { WINDOW } from '@core/tokens/browser-tokens';
import { SITE_CONFIG } from '@core/tokens/site-config.token';

import { SCREEN_TRACKING_CONFIG } from './screen-tracking.models';

@Service()
export class ScreenTrackingService {
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly title = inject(Title);
  private readonly windowRef = inject(WINDOW);
  private readonly siteConfig = inject(SITE_CONFIG);
  private readonly logger = inject(LoggerService);
  private readonly config = inject(SCREEN_TRACKING_CONFIG, { optional: true });
  private readonly router = inject(Router, { optional: true });

  private readonly deduplicateConsecutivePaths = this.config?.deduplicateConsecutivePaths !== false;
  private readonly enabledSignal = signal<boolean>(this.config?.enabled !== false);
  private readonly lastTrackedPageViewSignal = signal<PageViewEventParams | null>(null);

  private destroyed = false;
  private pendingTrackTimer: ReturnType<typeof setTimeout> | null = null;

  readonly enabled = this.enabledSignal.asReadonly();
  readonly lastTrackedPageView = this.lastTrackedPageViewSignal.asReadonly();

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.syncWithRouter();
      this.destroyRef.onDestroy(() => {
        this.destroyed = true;
        if (this.pendingTrackTimer !== null) {
          clearTimeout(this.pendingTrackTimer);
          this.pendingTrackTimer = null;
        }
        void this.logger.flush();
      });
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabledSignal.set(enabled);
  }

  trackEvent(name: string, params?: LogEventParams): void {
    if (!this.enabledSignal()) {
      return;
    }

    this.logger.trackEvent({ name, params });
  }

  trackCurrentPage(path?: string): PageViewEventParams | null {
    if (!this.enabledSignal() || !isPlatformBrowser(this.platformId)) {
      return null;
    }

    const pagePath = path ?? this.router?.url ?? this.windowRef?.location.pathname ?? '/';
    if (this.deduplicateConsecutivePaths && this.lastTrackedPageViewSignal()?.page_path === pagePath) {
      return null;
    }

    const deepestSnapshot = this.getDeepestRouteSnapshot();
    const screenClass = this.resolveScreenClass(deepestSnapshot?.component ?? null);
    const dataScreenName: unknown = deepestSnapshot?.data['screenName'];
    const screenName =
      typeof dataScreenName === 'string' && dataScreenName.trim().length > 0
        ? dataScreenName.trim()
        : pagePath.split(/[?#]/)[0] || '/';

    const origin = this.siteConfig.siteUrl.replace(/\/+$/, '');
    const pageLocation =
      this.windowRef?.location.href || `${origin}${pagePath.startsWith('/') ? pagePath : `/${pagePath}`}`;
    const pageTitle = this.title.getTitle() || this.document.title;
    const language = this.document.documentElement.lang || this.siteConfig.defaultLanguage;

    const params: PageViewEventParams = {
      page_path: pagePath,
      page_title: pageTitle,
      page_location: pageLocation,
      screen_name: screenName,
      ...(screenClass ? { screen_class: screenClass } : {}),
      language
    };

    this.lastTrackedPageViewSignal.set(params);
    this.logger.trackPageView(params);
    return params;
  }

  private syncWithRouter(): void {
    if (!this.router) {
      return;
    }

    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((event) => {
        if (this.pendingTrackTimer !== null) {
          clearTimeout(this.pendingTrackTimer);
        }
        this.pendingTrackTimer = setTimeout(() => {
          this.pendingTrackTimer = null;
          if (!this.destroyed) {
            this.trackCurrentPage(event.urlAfterRedirects);
          }
        }, 0);
      });
  }

  private getDeepestRouteSnapshot(): ActivatedRouteSnapshot | null {
    if (!this.router) {
      return null;
    }

    let current: ActivatedRouteSnapshot = this.router.routerState.snapshot.root;
    while (current.firstChild) {
      current = current.firstChild;
    }
    return current;
  }

  private resolveScreenClass(component: Type<unknown> | null): string | undefined {
    if (!component) {
      return undefined;
    }

    const meta = reflectComponentType(component);
    const rawName = meta?.type.name ?? component.name;
    if (!rawName) {
      return undefined;
    }

    return rawName.startsWith('_') ? rawName.slice(1) : rawName;
  }
}
