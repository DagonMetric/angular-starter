import { isPlatformBrowser } from '@angular/common';
import { DOCUMENT, DestroyRef, PLATFORM_ID, Service, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

import { WINDOW } from '@core/tokens/browser-tokens';

import {
  DEFAULT_SCROLL_SPY_CLASS,
  DEFAULT_SCROLL_SPY_CONTAINER_ATTR,
  DEFAULT_SCROLL_SPY_DIRECTION_THRESHOLD,
  DEFAULT_SCROLL_SPY_RESET_THRESHOLD,
  DEFAULT_SCROLL_SPY_THRESHOLD,
  SCROLL_SPY_CONFIG,
  type ScrollDirection,
  type ScrollSpyClassTarget,
  isScrollSpyClassTarget
} from './scroll-spy.models';

const AUTO_DETECT_SELECTORS = ['mat-sidenav-content', 'main'] as const;

@Service()
export class ScrollSpyService {
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly windowRef = inject(WINDOW);
  private readonly config = inject(SCROLL_SPY_CONFIG, { optional: true });
  private readonly router = inject(Router, { optional: true });

  readonly scrolledClass = this.config?.scrolledClass?.trim() || DEFAULT_SCROLL_SPY_CLASS;
  readonly scrollingDownClass = this.config?.scrollingDownClass?.trim() || null;
  readonly scrollingUpClass = this.config?.scrollingUpClass?.trim() || null;
  readonly atBottomClass = this.config?.atBottomClass?.trim() || null;
  readonly classTarget: ScrollSpyClassTarget = isScrollSpyClassTarget(this.config?.classTarget)
    ? this.config.classTarget
    : 'documentElement';
  readonly threshold = this.normalizeNonNegative(this.config?.threshold, DEFAULT_SCROLL_SPY_THRESHOLD);
  readonly resetThreshold = Math.min(
    this.normalizeNonNegative(this.config?.resetThreshold, DEFAULT_SCROLL_SPY_RESET_THRESHOLD),
    this.threshold
  );
  readonly directionThreshold = this.normalizeNonNegative(
    this.config?.directionThreshold,
    DEFAULT_SCROLL_SPY_DIRECTION_THRESHOLD
  );

  private readonly isScrolledSignal = signal(false);
  private readonly isAtBottomSignal = signal(false);
  private readonly scrollYSignal = signal(0);
  private readonly directionSignal = signal<ScrollDirection>('none');
  private readonly enabledSignal = signal(this.config?.enabled !== false);

  readonly isScrolled = this.isScrolledSignal.asReadonly();
  readonly isAtBottom = this.isAtBottomSignal.asReadonly();
  readonly scrollY = this.scrollYSignal.asReadonly();
  readonly direction = this.directionSignal.asReadonly();
  readonly enabled = this.enabledSignal.asReadonly();

  private customContainer: HTMLElement | Window | null = null;
  private activeContainer: HTMLElement | Window | null = null;
  private rafId: number | null = null;
  private navRafId: number | null = null;
  private lastDirectionAnchorY = 0;

  private readonly onScroll = (): void => {
    this.scheduleUpdate();
  };

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      if (this.enabledSignal()) {
        this.bindToResolvedContainer();
        this.syncScrollState();
      }
      this.syncWithRouter();
      this.destroyRef.onDestroy(() => {
        this.detachListener();
        this.cancelScheduledFrames();
        this.clearDocumentClasses();
      });
    }
  }

  setContainer(container: HTMLElement | Window | null): void {
    this.customContainer = container;
    if (!isPlatformBrowser(this.platformId) || !this.enabledSignal()) {
      return;
    }

    this.bindToResolvedContainer();
    this.syncScrollState();
  }

  refresh(): void {
    if (!isPlatformBrowser(this.platformId) || !this.enabledSignal()) {
      return;
    }

    this.bindToResolvedContainer();
    this.syncScrollState();
  }

  setEnabled(enabled: boolean): void {
    if (this.enabledSignal() === enabled) {
      return;
    }

    this.enabledSignal.set(enabled);

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    if (enabled) {
      this.bindToResolvedContainer();
      this.syncScrollState();
    } else {
      this.detachListener();
      this.cancelScheduledFrames();
      this.lastDirectionAnchorY = 0;
      this.scrollYSignal.set(0);
      this.isScrolledSignal.set(false);
      this.isAtBottomSignal.set(false);
      this.directionSignal.set('none');
      this.clearDocumentClasses();
    }
  }

  private bindToResolvedContainer(): void {
    const target = this.resolveContainer();
    if (target === this.activeContainer) {
      return;
    }

    this.detachListener();
    this.activeContainer = target;

    if (target) {
      target.addEventListener('scroll', this.onScroll, { passive: true });
    }
  }

  private detachListener(): void {
    if (this.activeContainer) {
      this.activeContainer.removeEventListener('scroll', this.onScroll);
      this.activeContainer = null;
    }
  }

  private resolveContainer(): HTMLElement | Window | null {
    if (this.customContainer) {
      return this.customContainer;
    }

    const option = this.config?.container ?? 'auto';

    if (option === 'window') {
      return this.windowRef;
    }

    if (typeof option === 'function') {
      return option() ?? this.windowRef;
    }

    if (typeof option === 'string' && option !== 'auto') {
      return this.document.querySelector<HTMLElement>(option) ?? this.windowRef;
    }

    return this.autoDetectContainer();
  }

  private autoDetectContainer(): HTMLElement | Window | null {
    const marked = this.document.querySelector<HTMLElement>(`[${DEFAULT_SCROLL_SPY_CONTAINER_ATTR}]`);
    if (marked) {
      return marked;
    }

    if (this.windowRef && typeof this.windowRef.getComputedStyle === 'function') {
      for (const selector of AUTO_DETECT_SELECTORS) {
        const candidate = this.document.querySelector<HTMLElement>(selector);
        if (candidate && this.isScrollableContainer(candidate)) {
          return candidate;
        }
      }
    }

    return this.windowRef;
  }

  private isScrollableContainer(element: HTMLElement): boolean {
    if (!this.windowRef) {
      return false;
    }

    const style = this.windowRef.getComputedStyle(element);
    const overflowY = style.overflowY;
    if (overflowY !== 'auto' && overflowY !== 'scroll') {
      return false;
    }

    return (
      element.scrollHeight > element.clientHeight ||
      (element.clientHeight > 0 && element.clientHeight < this.windowRef.innerHeight)
    );
  }

  private scheduleUpdate(): void {
    if (!this.windowRef || typeof this.windowRef.requestAnimationFrame !== 'function') {
      this.syncScrollState();
      return;
    }

    if (this.rafId !== null) {
      return;
    }

    const frame = { done: false };
    const id = this.windowRef.requestAnimationFrame(() => {
      frame.done = true;
      this.rafId = null;
      this.syncScrollState();
    });

    if (!frame.done) {
      this.rafId = id;
    }
  }

  private syncScrollState(): void {
    const rawScrollY = this.readRawScrollY(this.activeContainer);
    const { scrollHeight, viewportHeight } = this.readScrollMetrics(this.activeContainer);

    // Ignore rubber-band overscroll bounce frames (e.g. macOS/iOS Safari)
    if (rawScrollY < 0 || (scrollHeight > viewportHeight && rawScrollY + viewportHeight > scrollHeight + 1)) {
      return;
    }

    const nextScrollY = Math.max(0, Math.round(rawScrollY));
    this.scrollYSignal.set(nextScrollY);

    const nextAtBottom = scrollHeight > viewportHeight && nextScrollY + viewportHeight >= scrollHeight - 1;
    if (nextAtBottom !== this.isAtBottomSignal()) {
      this.isAtBottomSignal.set(nextAtBottom);
    }

    const currentlyScrolled = this.isScrolledSignal();
    let nextScrolled = currentlyScrolled;

    if (!currentlyScrolled && nextScrollY > this.threshold) {
      nextScrolled = true;
    } else if (currentlyScrolled && nextScrollY <= this.resetThreshold) {
      nextScrolled = false;
    }

    if (nextScrolled !== currentlyScrolled) {
      this.isScrolledSignal.set(nextScrolled);
    }

    if (!nextScrolled) {
      this.lastDirectionAnchorY = nextScrollY;
      if (this.directionSignal() !== 'none') {
        this.directionSignal.set('none');
      }
    } else {
      const delta = nextScrollY - this.lastDirectionAnchorY;
      if (Math.abs(delta) >= this.directionThreshold) {
        this.directionSignal.set(delta > 0 ? 'down' : 'up');
        this.lastDirectionAnchorY = nextScrollY;
      }
    }

    this.applyDocumentClasses(nextScrolled, this.directionSignal(), nextAtBottom);
  }

  private readRawScrollY(container: HTMLElement | Window | null): number {
    if (!container) {
      return 0;
    }

    if (container === this.windowRef) {
      return typeof this.windowRef.scrollY === 'number'
        ? this.windowRef.scrollY
        : (this.document.scrollingElement?.scrollTop ?? this.document.documentElement.scrollTop);
    }

    return (container as HTMLElement).scrollTop;
  }

  private readScrollMetrics(container: HTMLElement | Window | null): { scrollHeight: number; viewportHeight: number } {
    if (!container) {
      return { scrollHeight: 0, viewportHeight: 0 };
    }

    if (container === this.windowRef) {
      const scrollHeight = Math.max(
        this.document.documentElement.scrollHeight || 0,
        this.document.body.scrollHeight || 0
      );
      const viewportHeight = this.windowRef.innerHeight || this.document.documentElement.clientHeight || 0;
      return { scrollHeight, viewportHeight };
    }

    const element = container as HTMLElement;
    return {
      scrollHeight: element.scrollHeight || 0,
      viewportHeight: element.clientHeight || 0
    };
  }

  private applyDocumentClasses(scrolled: boolean, direction: ScrollDirection, atBottom: boolean): void {
    const target = this.getClassTargetElement();

    target.classList.toggle(this.scrolledClass, scrolled);

    if (this.scrollingDownClass) {
      target.classList.toggle(this.scrollingDownClass, scrolled && direction === 'down');
    }

    if (this.scrollingUpClass) {
      target.classList.toggle(this.scrollingUpClass, scrolled && direction === 'up');
    }

    if (this.atBottomClass) {
      target.classList.toggle(this.atBottomClass, atBottom);
    }
  }

  private clearDocumentClasses(): void {
    const target = this.getClassTargetElement();

    target.classList.remove(this.scrolledClass);

    if (this.scrollingDownClass) {
      target.classList.remove(this.scrollingDownClass);
    }

    if (this.scrollingUpClass) {
      target.classList.remove(this.scrollingUpClass);
    }

    if (this.atBottomClass) {
      target.classList.remove(this.atBottomClass);
    }
  }

  private getClassTargetElement(): HTMLElement {
    if (this.classTarget === 'body') {
      return this.document.body;
    }

    return this.document.documentElement;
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
      .subscribe(() => {
        if (!this.enabledSignal()) {
          return;
        }

        if (this.windowRef && typeof this.windowRef.requestAnimationFrame === 'function') {
          if (this.navRafId !== null) {
            this.windowRef.cancelAnimationFrame(this.navRafId);
          }
          const frame = { done: false };
          const id = this.windowRef.requestAnimationFrame(() => {
            frame.done = true;
            this.navRafId = null;
            this.refresh();
          });

          if (!frame.done) {
            this.navRafId = id;
          }
        } else {
          this.refresh();
        }
      });
  }

  private cancelScheduledFrames(): void {
    if (!this.windowRef || typeof this.windowRef.cancelAnimationFrame !== 'function') {
      this.rafId = null;
      this.navRafId = null;
      return;
    }

    if (this.rafId !== null) {
      this.windowRef.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    if (this.navRafId !== null) {
      this.windowRef.cancelAnimationFrame(this.navRafId);
      this.navRafId = null;
    }
  }

  private normalizeNonNegative(value: number | undefined, fallback: number): number {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      return fallback;
    }
    return value;
  }
}
