# RouteAnnouncerService

Reusable, SSR-safe Angular v22+ service that announces client-side SPA route transitions to screen readers using `@angular/cdk/a11y`'s `LiveAnnouncer`.

## 1. Requirements

1. **WCAG 2.2 AA SPA Accessibility**: Announces the updated document `<title>` after client-side `NavigationEnd` transitions so screen reader users receive immediate confirmation of page changes.
2. **Zero Double Announcement on Initial Load**: Skips announcing the initial SSR/page-load navigation by default (`skipInitialNavigation: true`) and ignores query-param/fragment-only updates on the same pathname (`announceQueryChanges: false`).
3. **Post-SEO Title Synchronization**: Defers announcement via a `0ms` macrotask timer after `NavigationEnd` so routed page components' `SeoService.updatePageMeta()` effects finish updating `Title` first.
4. **SSR Safety & Clean Teardown**: No-ops during SSR (`isPlatformBrowser(platformId)`), cleans up pending timers on `DestroyRef`, and uses `takeUntilDestroyed()`.
5. **Configurable**: Supports optional `ROUTE_ANNOUNCER_CONFIG` via `provideRouteAnnouncerConfig({ enabled, politeness, skipInitialNavigation, announceQueryChanges, formatMessage })`.

## 2. Architecture & File Layout

```text
src/app/core/services/route-announcer/
├── route-announcer.models.ts       # RouteAnnouncerConfig, ROUTE_ANNOUNCER_CONFIG, provideRouteAnnouncerConfig
├── route-announcer.service.ts      # @Service() singleton implementation
└── route-announcer.service.spec.ts # Self-contained Vitest unit tests
```

### Dependencies

| Token / Service          | Source                             | Purpose                                                        |
| ------------------------ | ---------------------------------- | -------------------------------------------------------------- |
| `DOCUMENT`               | `@angular/core`                    | Fallback `document.title` lookup                               |
| `PLATFORM_ID`            | `@angular/core`                    | Guard browser-only router listener and announcements           |
| `DestroyRef`             | `@angular/core`                    | Unsubscribe router stream and clear pending announcement timer |
| `Title`                  | `@angular/platform-browser`        | Read the updated page `<title>`                                |
| `LiveAnnouncer`          | `@angular/cdk/a11y`                | Announce route titles to assistive technology via ARIA live    |
| `Router`                 | `@angular/router` _(optional)_     | Observe `NavigationEnd` events                                 |
| `ROUTE_ANNOUNCER_CONFIG` | `./route-announcer.models` _(opt)_ | Optional behavior & formatting overrides                       |

## 3. Public API

### Models (`route-announcer.models.ts`)

- `RouteAnnouncerConfig`: `{ enabled?, politeness?, skipInitialNavigation?, announceQueryChanges?, formatMessage? }`
- `ROUTE_ANNOUNCER_CONFIG`: `InjectionToken<RouteAnnouncerConfig>`
- `provideRouteAnnouncerConfig(config: RouteAnnouncerConfig): EnvironmentProviders`

### Service (`RouteAnnouncerService`)

- `readonly enabled: Signal<boolean>` — reactive toggle state
- `readonly lastAnnouncement: Signal<string | null>` — last non-empty announced string
- `setEnabled(enabled: boolean): void` — enable/disable announcements at runtime
- `announce(message: string, politeness?: AriaLivePoliteness): void` — announce an arbitrary polite/assertive message
- `announceCurrentRoute(path?: string): string | null` — read current title, format via `formatMessage`, and announce
