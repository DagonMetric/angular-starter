import { type EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';

export type ScrollSpyClassTarget = 'documentElement' | 'body';

export type ScrollDirection = 'up' | 'down' | 'none';

export type ScrollSpyContainerOption = 'auto' | 'window' | (string & {}) | (() => HTMLElement | Window | null);

export const DEFAULT_SCROLL_SPY_CLASS = 'app-scrolled';

export const DEFAULT_SCROLL_SPY_THRESHOLD = 16;

export const DEFAULT_SCROLL_SPY_RESET_THRESHOLD = 0;

export const DEFAULT_SCROLL_SPY_DIRECTION_THRESHOLD = 4;

export const DEFAULT_SCROLL_SPY_CONTAINER_ATTR = 'data-scroll-spy-container';

export interface ScrollSpyConfig {
  /**
   * Main scroll container to observe.
   * - `'auto'` (default): detects `[data-scroll-spy-container]`, then scrollable `mat-sidenav-content`/`main`, else `window`.
   * - `'window'`: always observes `window`.
   * - `string`: CSS selector resolved via `document.querySelector(...)`, falling back to `window`.
   * - `() => HTMLElement | Window | null`: custom resolver function, falling back to `window`.
   */
  readonly container?: ScrollSpyContainerOption;
  /** Document element receiving scroll CSS classes. Defaults to `'documentElement'` (`<html>`). */
  readonly classTarget?: ScrollSpyClassTarget;
  /** CSS class added when scrolled past `threshold`. Defaults to `'app-scrolled'`. */
  readonly scrolledClass?: string;
  /** Optional CSS class added while scrolling downward in the scrolled state. */
  readonly scrollingDownClass?: string;
  /** Optional CSS class added while scrolling upward in the scrolled state. */
  readonly scrollingUpClass?: string;
  /** Optional CSS class added when scrolled to the bottom of the scroll container. */
  readonly atBottomClass?: string;
  /** Scroll offset (px) required to enter the scrolled state. Defaults to `16`. */
  readonly threshold?: number;
  /** Scroll offset (px) at or below which the scrolled state resets (hysteresis). Defaults to `0`. */
  readonly resetThreshold?: number;
  /** Minimum scroll delta (px) required before updating scroll direction. Defaults to `4`. */
  readonly directionThreshold?: number;
  /** Whether scroll spying starts enabled. Defaults to `true`. */
  readonly enabled?: boolean;
}

export const SCROLL_SPY_CONFIG = new InjectionToken<ScrollSpyConfig>('SCROLL_SPY_CONFIG');

export function provideScrollSpyConfig(config: ScrollSpyConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: SCROLL_SPY_CONFIG,
      useValue: config
    }
  ]);
}

export function isScrollSpyClassTarget(value: unknown): value is ScrollSpyClassTarget {
  return value === 'documentElement' || value === 'body';
}
