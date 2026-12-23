# ScrollSpyService

Reusable, SSR-safe Angular v22+ service that tracks the active main scroll container and toggles CSS classes on the document (`<html>` or `<body>`) so sticky/fixed toolbars and layouts can style themselves declaratively via CSS without coupling scroll detection to toolbar components.

## 1. Requirements

1. **Decoupled CSS Class Toggle**: `ScrollSpyService` never mutates toolbar or header styles directly. It strictly observes the main scroll container and adds/removes CSS classes (`app-scrolled` by default, plus optional direction classes) on `document.documentElement` (default) or `document.body`.
2. **Main Scroll Container Only (No Sub-Container Leakage)**: Attaches a `{ passive: true }` `scroll` listener directly to the resolved main scroll container (`window` or an `HTMLElement`). Because DOM `scroll` events do not bubble, scrolling unrelated drawers, tables, dialogs, or inner panels never triggers document scroll classes.
3. **Configurable & Auto-Detectable Container**: Never hardcodes a layout-specific container. Supports:
   - `'auto'` (default): detects `[data-scroll-spy-container]`, then a scrollable `mat-sidenav-content` or `main` (`overflowY` is `'auto' | 'scroll'` with overflow or bounded height), falling back to `window`.
   - `'window'`: always observes `window`.
   - CSS selector `string` (e.g. `'#main-scroll'`): queries `document.querySelector(selector)`, falling back to `window`.
   - Resolver function `() => HTMLElement | Window | null`: custom dynamic lookup, falling back to `window`.
   - Runtime override via `setContainer(container)` (pass `null` to restore configured/auto-detected container).
4. **Hysteresis Anti-Flicker**: Enters scrolled state when `scrollY > threshold` (default `16px`) and only exits when `scrollY <= resetThreshold` (default `0px`, clamped to `<= threshold`). This prevents layout-feedback jitter when a sticky mobile header shrinks on scroll.
5. **rAF Coalescing & Router Sync**: Coalesces scroll reads/writes with `requestAnimationFrame` and automatically refreshes container detection and scroll state on Angular `Router` `NavigationEnd` events.
6. **SSR Safety & Cleanup**: Guards all browser DOM/listener logic with `isPlatformBrowser(PLATFORM_ID)`, injects `DOCUMENT` and `WINDOW`, and cleans up listeners, animation frames, and managed CSS classes on `DestroyRef.onDestroy` or `setEnabled(false)`.

## 2. Architecture & File Layout

```text
src/app/core/services/scroll-spy/
├── scroll-spy.models.ts       # Types, defaults, SCROLL_SPY_CONFIG token, provideScrollSpyConfig(), isScrollSpyClassTarget()
├── scroll-spy.service.ts      # @Service() singleton implementation
└── scroll-spy.service.spec.ts # Self-contained Vitest unit tests
```

### Dependencies

| Token / Service     | Source                        | Purpose                                                                 |
| ------------------- | ----------------------------- | ----------------------------------------------------------------------- |
| `DOCUMENT`          | `@angular/core`               | Query containers, read `scrollingElement`, toggle `html`/`body` classes |
| `PLATFORM_ID`       | `@angular/core`               | Guard browser-only scroll listeners and rAF scheduling                  |
| `DestroyRef`        | `@angular/core`               | Unregister listeners, cancel pending rAF, and clear classes             |
| `WINDOW`            | `@core/tokens/browser-tokens` | Read `scrollY`, `getComputedStyle`, and schedule rAF                    |
| `SCROLL_SPY_CONFIG` | `./scroll-spy.models`         | Optional DI config token (`{ optional: true }`)                         |
| `Router`            | `@angular/router`             | Optional (`{ optional: true }`) `NavigationEnd` state refresh           |

## 3. Public API

### Models (`scroll-spy.models.ts`)

```ts
export type ScrollSpyClassTarget = 'documentElement' | 'body';

export type ScrollDirection = 'up' | 'down' | 'none';

export type ScrollSpyContainerOption = 'auto' | 'window' | (string & {}) | (() => HTMLElement | Window | null);

export const DEFAULT_SCROLL_SPY_CLASS = 'app-scrolled';
export const DEFAULT_SCROLL_SPY_THRESHOLD = 16;
export const DEFAULT_SCROLL_SPY_RESET_THRESHOLD = 0;
export const DEFAULT_SCROLL_SPY_DIRECTION_THRESHOLD = 4;
export const DEFAULT_SCROLL_SPY_CONTAINER_ATTR = 'data-scroll-spy-container';

export interface ScrollSpyConfig {
  readonly container?: ScrollSpyContainerOption;
  readonly classTarget?: ScrollSpyClassTarget;
  readonly scrolledClass?: string;
  readonly scrollingDownClass?: string;
  readonly scrollingUpClass?: string;
  readonly atBottomClass?: string;
  readonly threshold?: number;
  readonly resetThreshold?: number;
  readonly directionThreshold?: number;
  readonly enabled?: boolean;
}

export const SCROLL_SPY_CONFIG = new InjectionToken<ScrollSpyConfig>('SCROLL_SPY_CONFIG');
export function provideScrollSpyConfig(config: ScrollSpyConfig): EnvironmentProviders;
export function isScrollSpyClassTarget(value: unknown): value is ScrollSpyClassTarget;
```

### Service (`ScrollSpyService`)

- **Resolved Config Properties**:
  - `scrolledClass: string`
  - `scrollingDownClass: string | null`
  - `scrollingUpClass: string | null`
  - `atBottomClass: string | null`
  - `classTarget: ScrollSpyClassTarget`
  - `threshold: number`
  - `resetThreshold: number`
  - `directionThreshold: number`
- **Signals**:
  - `isScrolled: Signal<boolean>` — `true` while scrolled past `threshold` until returning to `<= resetThreshold`.
  - `isAtBottom: Signal<boolean>` — `true` when the container overflows and is scrolled to the bottom (within 1px tolerance).
  - `scrollY: Signal<number>` — current non-negative integer vertical scroll offset (px), ignoring negative/overscroll bounce frames.
  - `direction: Signal<ScrollDirection>` — `'down' | 'up' | 'none'`.
  - `enabled: Signal<boolean>` — whether scroll spying is currently active.
- **Methods**:
  - `setContainer(container: HTMLElement | Window | null): void` — explicitly bind to a specific main scroll container or pass `null` to restore configured/auto-detected resolution.
  - `refresh(): void` — re-resolve container and immediately synchronize scroll signals and document CSS classes.
  - `setEnabled(enabled: boolean): void` — enable or disable scroll spying (disabling detaches listeners, resets signals, and removes managed CSS classes).

## 4. Usage Example

### App Initialization (`app.config.ts`)

```ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideScrollSpyConfig({
      container: 'auto',
      classTarget: 'documentElement',
      scrolledClass: 'app-scrolled',
      threshold: 16,
      resetThreshold: 0
    }),
    provideAppInitializer(() => {
      inject(ScrollSpyService);
    })
  ]
};
```

### Layout Header Styling (`*.component.scss`)

```scss
:host-context(.app-scrolled) {
  .layout-header {
    box-shadow: var(--app-header-scrolled-shadow);
  }

  .topbar {
    background-color: var(--mat-sys-surface-container-high);

    @include m.respond-below(m.$breakpoint-tablet) {
      height: var(--app-topbar-height-compact);
    }
  }
}
```
