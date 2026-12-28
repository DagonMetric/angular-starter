import { type AriaLivePoliteness, LiveAnnouncer } from '@angular/cdk/a11y';
import { isPlatformBrowser } from '@angular/common';
import { DOCUMENT, DestroyRef, PLATFORM_ID, Service, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

import { ROUTE_ANNOUNCER_CONFIG } from './route-announcer.models';

function extractPathname(url: string): string {
  const splitIndex = url.search(/[?#]/);
  return (splitIndex === -1 ? url : url.slice(0, splitIndex)) || '/';
}

@Service()
export class RouteAnnouncerService {
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly title = inject(Title);
  private readonly liveAnnouncer = inject(LiveAnnouncer);
  private readonly config = inject(ROUTE_ANNOUNCER_CONFIG, { optional: true });
  private readonly router = inject(Router, { optional: true });

  private readonly politeness: AriaLivePoliteness = this.config?.politeness ?? 'polite';
  private readonly skipInitialNavigation = this.config?.skipInitialNavigation !== false;
  private readonly announceQueryChanges = this.config?.announceQueryChanges === true;
  private readonly formatMessage = this.config?.formatMessage;

  private readonly enabledSignal = signal<boolean>(this.config?.enabled !== false);
  private readonly lastAnnouncementSignal = signal<string | null>(null);

  private destroyed = false;
  private hasObservedInitialNavigation = false;
  private lastPathname: string | null = null;
  private pendingTimer: ReturnType<typeof setTimeout> | null = null;

  readonly enabled = this.enabledSignal.asReadonly();
  readonly lastAnnouncement = this.lastAnnouncementSignal.asReadonly();

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      if (this.router?.url) {
        this.lastPathname = extractPathname(this.router.url);
      }

      this.syncWithRouter();

      this.destroyRef.onDestroy(() => {
        this.destroyed = true;
        if (this.pendingTimer !== null) {
          clearTimeout(this.pendingTimer);
          this.pendingTimer = null;
        }
      });
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabledSignal.set(enabled);
  }

  announce(message: string, politeness: AriaLivePoliteness = this.politeness): void {
    if (!this.enabledSignal() || !isPlatformBrowser(this.platformId)) {
      return;
    }

    const trimmed = message.trim();
    if (!trimmed) {
      return;
    }

    this.lastAnnouncementSignal.set(trimmed);
    void this.liveAnnouncer.announce(trimmed, politeness);
  }

  announceCurrentRoute(path?: string): string | null {
    if (!this.enabledSignal() || !isPlatformBrowser(this.platformId)) {
      return null;
    }

    const resolvedPath = path ?? this.router?.url ?? '/';
    const pageTitle = (this.title.getTitle() || this.document.title).trim();
    if (!pageTitle) {
      return null;
    }

    const message = (this.formatMessage ? this.formatMessage(pageTitle, resolvedPath) : pageTitle).trim();
    if (!message) {
      return null;
    }

    this.announce(message, this.politeness);
    return message;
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
        const nextPathname = extractPathname(event.urlAfterRedirects);

        if (!this.hasObservedInitialNavigation) {
          this.hasObservedInitialNavigation = true;
          this.lastPathname = nextPathname;
          if (this.skipInitialNavigation) {
            return;
          }
        } else if (!this.announceQueryChanges && this.lastPathname === nextPathname) {
          return;
        }

        this.lastPathname = nextPathname;

        if (this.pendingTimer !== null) {
          clearTimeout(this.pendingTimer);
        }

        // Delay slightly so zoneless route effect() title updates settle before announcing
        this.pendingTimer = setTimeout(() => {
          this.pendingTimer = null;
          if (!this.destroyed) {
            this.announceCurrentRoute(event.urlAfterRedirects);
          }
        }, 50);
      });
  }
}
